.PHONY: dev test lint bench migrate seed build openapi wasm

dev:
	docker compose up

test:
	cargo test --manifest-path core/Cargo.toml --workspace --locked
	cd api && python -m pytest
	cd web && npm test

lint:
	cargo fmt --manifest-path core/Cargo.toml --all -- --check
	cargo clippy --manifest-path core/Cargo.toml --workspace --all-targets --locked -- -D warnings
	cd api && ruff check . && ruff format --check .
	cd web && npm run lint && npm run typecheck

bench:
	cargo bench --manifest-path core/Cargo.toml --locked -p cortex-core
	python core/benchmarks/compare.py

migrate:
	docker compose run --rm migrate

seed:
	docker compose exec worker python -m scripts.seed

build:
	docker compose build

openapi:
	cd api && python -m scripts.export_openapi
	cd web && npm run generate:api

wasm:
	wasm-pack build core/crates/cortex-wasm --target web --release --out-dir ../../../web/public/wasm

