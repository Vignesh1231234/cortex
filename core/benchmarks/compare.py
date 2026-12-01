"""Compare the Python-facing Rust BM25 index with a Python implementation."""
import argparse
import ctypes
import math
import os
import re
import statistics
import time
from collections import Counter, defaultdict


class PythonIndex:
    def __init__(self):
        self.postings = defaultdict(dict)
        self.lengths = {}

    def add_document(self, identifier, text):
        counts = Counter(re.findall(r"\w+", text.lower()))
        self.lengths[identifier] = sum(counts.values())
        for term, count in counts.items():
            self.postings[term][identifier] = count

    def search(self, text, limit):
        scores = defaultdict(float)
        size = len(self.lengths)
        average = sum(self.lengths.values()) / size
        for term in dict.fromkeys(re.findall(r"\w+", text.lower())):
            posting = self.postings.get(term, {})
            inverse = math.log1p((size - len(posting) + 0.5) / (len(posting) + 0.5))
            for identifier, count in posting.items():
                normalize = 1.2 * (0.25 + 0.75 * self.lengths[identifier] / average)
                scores[identifier] += inverse * count * 2.2 / (count + normalize)
        return sorted(scores.items(), key=lambda item: (-item[1], item[0]))[:limit]


def peak_memory_mb():
    if os.name == "nt":
        class Counters(ctypes.Structure):
            _fields_ = [("size", ctypes.c_ulong), ("faults", ctypes.c_ulong)] + [
                (field, ctypes.c_size_t) for field in
                ("peak", "working", "pool_peak", "pool", "nonpaged_peak", "nonpaged", "page", "page_peak")
            ]

        counters = Counters()
        counters.size = ctypes.sizeof(counters)
        kernel = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel.GetCurrentProcess.restype = ctypes.c_void_p
        library = ctypes.WinDLL("psapi", use_last_error=True)
        library.GetProcessMemoryInfo.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_ulong]
        if library.GetProcessMemoryInfo(kernel.GetCurrentProcess(), ctypes.byref(counters), counters.size):
            return counters.peak / (1024 ** 2)
        return float("nan")
    import resource
    import sys
    maximum = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    return maximum / (1024 ** (2 if sys.platform == "darwin" else 1))


def measure(implementation, count, samples):
    if implementation == "rust":
        from cortex_native import Index
        index = Index()
    else:
        index = PythonIndex()
    start = time.perf_counter()
    for i in range(count):
        index.add_document(str(i), f"atlas discovery knowledge reference {i} topic{i % 100}")
    indexing = time.perf_counter() - start
    queries = [f"atlas topic{i % 100}" for i in range(samples)]
    for query in queries[:10]:
        index.search(query, 10)
    durations = []
    for query in queries:
        start = time.perf_counter()
        index.search(query, 10)
        durations.append(time.perf_counter() - start)
    p95 = sorted(durations)[math.ceil(.95 * len(durations)) - 1]
    return (indexing, statistics.median(durations) * 1000, p95 * 1000,
            samples / sum(durations), peak_memory_mb())


if __name__ == "__main__":
    import subprocess
    import sys

    parser = argparse.ArgumentParser()
    parser.add_argument("--engine", choices=["rust", "python"])
    parser.add_argument("--documents", type=int, default=10_000)
    parser.add_argument("--samples", type=int, default=150)
    args = parser.parse_args()
    if args.documents < 1 or args.samples < 1:
        parser.error("documents and samples must be positive")
    if args.engine:
        values = measure(args.engine, args.documents, args.samples)
        print(f"| {args.engine} | " + " | ".join(f"{value:.3f}" for value in values) + " |")
    else:
        print("| Engine | Build seconds | p50 ms | p95 ms | Queries/sec | Peak RSS MB |", flush=True)
        print("|---|---:|---:|---:|---:|---:|", flush=True)
        for engine in ("rust", "python"):
            subprocess.run([sys.executable, __file__, "--engine", engine, "--documents",
                            str(args.documents), "--samples", str(args.samples)], check=True)

