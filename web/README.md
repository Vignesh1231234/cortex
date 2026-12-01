<div align="center">

# ⚛️ `web` — CORTEX Next.js workspace

**Next.js 16 · React 19 · TypeScript · Tailwind v4 · shadcn-style · Recharts · Playwright.**
Demo mode works offline; connect a workspace for real ingestion, hybrid retrieval, streamed cited chat, and key management.

[![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)](#)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](#)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](#)
[![Tailwind](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)](#)

</div>

## Run

```sh
npm ci
npm run dev          # http://localhost:3000
# live API: NEXT_PUBLIC_API_URL=http://127.0.0.1:8000 in .env.local
```

## Verify

```sh
npm run lint
npm run typecheck
npm run build
npx playwright install chromium
npm test             # 4 Chromium smoke tests
npm run generate:api # regenerate lib/generated.ts from ../docs/openapi.json
```

Routes: `/` (workspace), `/about`. WASM preview loads `/wasm/cortex_wasm.js` (built to `public/wasm`, not committed; `make wasm`).
