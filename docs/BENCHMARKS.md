# Search benchmarks

Run `cargo bench --locked -p cortex-core` from `core/` for a Criterion timing distribution over 10,000 indexed documents. Each iteration runs BM25 and returns the top ten hits. Criterion prints the estimate and confidence interval, for example `bm25/10000/top10 time: [low estimate high]`.

Run `python core/benchmarks/compare.py` with a release build of `cortex_native` installed to compare Rust through Python bindings against a pure-Python BM25 implementation. The synthetic inputs avoid terms whose stem would differ. The script times the same corpus and query mix in separate processes and measures each process's peak resident memory, including interpreter overhead. It reports single-threaded performance.

| Engine | Build seconds | p50 ms | p95 ms | Queries/sec | Peak RSS MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Rust via PyO3 | 0.069 | 5.359 | 10.628 | 163.421 | 27.562 |
| Pure Python | 0.060 | 8.025 | 13.209 | 113.191 | 23.066 |

This run used Windows x86-64, Rust 1.100.1, Python 3.12.10, 10,000 documents, and 150 queries per implementation. The Rust wheel was built in release mode.

Changing corpus size, query selectivity, or build profile can change the comparison materially. The benchmark excludes HTTP, database, and model latency.

