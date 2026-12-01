import { writeFile } from "node:fs/promises";
import openapiTS, { astToString } from "openapi-typescript";

const schema = new URL(
  process.argv[2] ?? "../../docs/openapi.json",
  import.meta.url,
);
await writeFile(
  new URL("../lib/generated.ts", import.meta.url),
  astToString(await openapiTS(schema)),
);
