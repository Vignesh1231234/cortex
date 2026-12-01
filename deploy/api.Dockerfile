FROM rust:1.100-bookworm AS build
FROM python:3.12-bookworm AS wheel
COPY --from=build /usr/local/cargo /usr/local/cargo
COPY --from=build /usr/local/rustup /usr/local/rustup
ENV PATH="/usr/local/cargo/bin:$PATH" RUSTUP_HOME=/usr/local/rustup CARGO_HOME=/usr/local/cargo
WORKDIR /build
COPY core ./core
RUN pip install --no-cache-dir "maturin>=1.9,<2" && maturin build --release --locked --manifest-path core/crates/cortex-py/Cargo.toml --out /wheels
FROM python:3.12-slim-bookworm
RUN groupadd --system cortex && useradd --system --gid cortex --create-home cortex
WORKDIR /app
COPY --from=wheel /wheels /wheels
COPY api /app
ARG INSTALL_DEV=false
RUN if [ "$INSTALL_DEV" = "true" ]; then spec='.[dev]'; else spec='.'; fi; pip install --no-cache-dir /wheels/*.whl "$spec" && rm -rf /wheels
USER cortex
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["uvicorn", "cortex.main:app", "--host", "0.0.0.0", "--port", "8000"]

