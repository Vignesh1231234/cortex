<div align="center">

# 🦀 `core` — CORTEX Rust search core

**Shared tokenization · BM25 · cosine · reciprocal-rank fusion · chunking**, compiled once and shared across Python (PyO3) and the browser (WASM).

[![Rust](https://img.shields.io/badge/Rust-1.100-000?logo=rust)](#)
[![PyO3](https://img.shields.io/badge/PyO3-0.27-000?logo=rust)](#)
[![WASM](https://img.shields.io/badge/wasm--bindgen-0.2.130-654FF0?logo=webassembly)](#)

</div>

## Crates

| Crate | Type | Exposes |
| --- | --- | --- |
| `cortex-core` | library | `tokenize`, `chunk`, `Index` (BM25 k1=1.2 b=0.75, exact cosine, `hybrid_search`, snapshot/restore), `fuse` (k=60 RRF) |
| `cortex-py` | `cdylib` → `cortex_native` | PyO3 `Index`, `chunk_text`, `fuse`; atomic snapshot save/load |
| `cortex-wasm` | `cdylib`+`rlib` | `PreviewIndex` (add_document, search → JSON) for authorized browser preview |

## Verify

```sh
cd core
cargo fmt --all -- --check
cargo clippy --workspace --all-targets --locked -- -D warnings
cargo test --workspace --locked
cargo bench --locked -p cortex-core          # Criterion bm25/10000/top10
python benchmarks/compare.py                 # Rust vs pure-Python (needs cortex_native)
```

## Build artifacts

```sh
# native Python wheel
maturin build --release --locked --manifest-path crates/cortex-py/Cargo.toml --out dist

# browser module -> web/public/wasm
wasm-pack build crates/cortex-wasm --target web --release --out-dir ../../../web/public/wasm
```

On Windows, use Visual Studio Build Tools or the Rust GNU toolchain with MinGW. `make wasm` / `make bench` from the repo root wrap these.
