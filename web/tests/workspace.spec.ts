import { expect, test } from "@playwright/test";
import { existsSync } from "node:fs";

test("demo workspace search, answer and citation", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Clarity from/ }),
  ).toBeVisible();
  await page.keyboard.press("Control+k");
  const search = page.getByRole("dialog", { name: "Search sources" });
  await search
    .getByRole("textbox", { name: "Search query" })
    .fill("hybrid search");
  await expect(
    search.getByText("Hybrid search field guide", { exact: true }),
  ).toBeVisible();
  await search.getByRole("button", { name: "Ask about this query" }).click();
  await page.getByRole("button", { name: "Send question" }).click();
  await page.getByRole("button", { name: "Open citation 1" }).click();
  await expect(page.locator(".citations li.highlighted")).toContainText(
    "Hybrid search field guide",
  );
});

test("demo onboarding and mobile library", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await page.getByRole("combobox", { name: "Source type" }).selectOption("pdf");
  await expect(page.getByRole("row", { name: /Project Atlas/ })).toBeVisible();
  await expect(
    page.getByRole("row", { name: /November decision/ }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Add source" }).click();
  const upload = page.getByRole("dialog", { name: "Add source" });
  await upload.getByRole("button", { name: "Connect workspace" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Connect your workspace" })
      .getByLabel("Access key"),
  ).toBeVisible();
});

test("reduced motion preserves server-rendered attributes", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator(".cortex")).toHaveClass(/light/);
  expect(errors.filter((error) => /hydration|hydrated/i.test(error))).toEqual(
    [],
  );
});

test("connected workspace uses the WASM preview and reads chat events", async ({
  page,
}) => {
  test.skip(
    !existsSync("public/wasm/cortex_wasm.js"),
    "Build the WASM module with make wasm.",
  );
  const sample = {
    id: "sample-chunk",
    document_id: "sample-doc",
    title: "Atlas report",
    position: 0,
    content: "Atlas documented centralized notes.",
    source_url: null,
    score: 1,
  };
  await page.route("**/v1/workspaces", (route) =>
    route.fulfill({ json: [{ id: "sample", name: "Test workspace" }] }),
  );
  await page.route("**/v1/workspaces/sample/documents", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route("**/v1/workspaces/sample/usage", (route) =>
    route.fulfill({
      json: {
        requests: 0,
        tokens: 0,
        p50_ms: 0,
        p95_ms: 0,
        storage_bytes: 0,
        days: [],
        top_queries: [],
        keys: [],
      },
    }),
  );
  await page.route("**/v1/workspaces/sample/preview", (route) =>
    route.fulfill({
      json: [
        { id: sample.document_id, title: sample.title, text: sample.content },
      ],
    }),
  );
  await page.route("**/v1/workspaces/sample/search", (route) =>
    route.fulfill({
      status: 503,
      json: { detail: "Search unavailable in this fixture." },
    }),
  );
  await page.route("**/v1/workspaces/sample/chat/sessions", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route("**/v1/workspaces/sample/chat", (route) =>
    route.fulfill({
      contentType: "text/event-stream",
      body: [
        ["session", { id: "sample-session" }],
        ["token", { text: "Atlas documented centralized notes [1]." }],
        ["citations", { items: [{ ...sample, number: 1 }] }],
        ["done", {}],
      ]
        .map(
          ([event, payload]) =>
            `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`,
        )
        .join(""),
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Connect workspace" }).click();
  const auth = page.getByRole("dialog", { name: "Connect your workspace" });
  await auth.getByLabel("Access key").fill("local-test-fixture-key");
  await auth.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "Select workspace" }),
  ).toHaveValue("sample");
  const wasmRequest = page.waitForResponse((response) =>
    /cortex_wasm_bg\.wasm$/.test(response.url()),
  );
  await page.getByRole("button", { name: "Search sources" }).click();
  expect((await wasmRequest).ok()).toBeTruthy();
  const search = page.getByRole("dialog", { name: "Search sources" });
  await search.getByRole("textbox", { name: "Search query" }).fill("Atlas");
  await expect(search.getByText("Atlas report", { exact: true })).toBeVisible();
  await search.getByRole("button", { name: "Ask about this query" }).click();
  await page.getByRole("button", { name: "Send question" }).click();
  await page.getByRole("button", { name: "Open citation 1" }).click();
  await expect(page.locator(".citations li.highlighted")).toContainText(
    "Atlas report",
  );
});
