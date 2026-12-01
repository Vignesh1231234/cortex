FROM rust:1.100-bookworm AS wasm
WORKDIR /project
COPY core ./core
RUN rustup target add wasm32-unknown-unknown && cargo install --locked wasm-bindgen-cli --version 0.2.130
RUN cargo build --manifest-path core/Cargo.toml --locked -p cortex-wasm --release --target wasm32-unknown-unknown && wasm-bindgen --target web --out-dir /wasm core/target/wasm32-unknown-unknown/release/cortex_wasm.wasm

FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web ./
COPY --from=wasm /wasm ./public/wasm
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
USER node
EXPOSE 3000
CMD ["node", "server.js"]

