import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  ...next,
  ...ts,
  globalIgnores([
    ".next/**",
    "public/wasm/**",
    "next-env.d.ts",
    "lib/generated.ts",
    "playwright-report/**",
  ]),
]);
