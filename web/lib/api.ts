import createClient from "openapi-fetch";
import type { components, paths } from "./generated";

export type Workspace = components["schemas"]["WorkspaceView"];
export type Document = components["schemas"]["DocumentView"];
export type SearchHit = components["schemas"]["SearchHit"];
export type Citation = components["schemas"]["Citation"];
export type Message = components["schemas"]["MessageView"];
export type Session = components["schemas"]["SessionView"];
export type Key = components["schemas"]["KeyView"];
export type KeyInput = components["schemas"]["KeyCreate"];
export type Usage = components["schemas"]["UsageView"];
export type PreviewItem = components["schemas"]["PreviewItem"];

type Result<T> = { data?: T; error?: unknown; response: Response };
const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "";

function detail(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "detail" in error) {
    if (typeof error.detail === "string") return error.detail;
    if (Array.isArray(error.detail))
      return error.detail.map((e) => e.msg).join("; ");
  }
}

async function unwrap<T>(request: Promise<Result<T>>): Promise<T> {
  const { data, error, response } = await request;
  if (!response.ok)
    throw Error(detail(error) ?? `Request failed (${response.status})`);
  return data as T;
}

export function api(key: string) {
  const client = createClient<paths>({
    baseUrl,
    headers: { "X-API-Key": key },
  });
  const workspace = (workspace_id: string) => ({
    params: { path: { workspace_id } },
  });
  return {
    workspaces: () => unwrap(client.GET("/v1/workspaces")),
    createWorkspace: (name: string) =>
      unwrap(client.POST("/v1/workspaces", { body: { name } })),
    documents: (id: string) =>
      unwrap(
        client.GET("/v1/workspaces/{workspace_id}/documents", workspace(id)),
      ),
    url: (id: string, url: string) =>
      unwrap(
        client.POST("/v1/workspaces/{workspace_id}/documents/url", {
          ...workspace(id),
          body: { url },
        }),
      ),
    remove: (workspace_id: string, document_id: string) =>
      unwrap(
        client.DELETE("/v1/workspaces/{workspace_id}/documents/{document_id}", {
          params: { path: { workspace_id, document_id } },
        }),
      ),
    retry: (workspace_id: string, document_id: string) =>
      unwrap(
        client.POST(
          "/v1/workspaces/{workspace_id}/documents/{document_id}/retry",
          { params: { path: { workspace_id, document_id } } },
        ),
      ),
    search: (id: string, query: string, signal: AbortSignal) =>
      unwrap(
        client.POST("/v1/workspaces/{workspace_id}/search", {
          ...workspace(id),
          body: { query, limit: 12 },
          signal,
        }),
      ),
    preview: (id: string) =>
      unwrap(
        client.GET("/v1/workspaces/{workspace_id}/preview", workspace(id)),
      ),
    sessions: (id: string) =>
      unwrap(
        client.GET(
          "/v1/workspaces/{workspace_id}/chat/sessions",
          workspace(id),
        ),
      ),
    messages: (workspace_id: string, session_id: string) =>
      unwrap(
        client.GET("/v1/workspaces/{workspace_id}/chat/sessions/{session_id}", {
          params: { path: { workspace_id, session_id } },
        }),
      ),
    keys: (id: string) =>
      unwrap(client.GET("/v1/workspaces/{workspace_id}/keys", workspace(id))),
    createKey: (id: string, body: KeyInput) =>
      unwrap(
        client.POST("/v1/workspaces/{workspace_id}/keys", {
          ...workspace(id),
          body,
        }),
      ),
    revokeKey: (workspace_id: string, key_id: string) =>
      unwrap(
        client.DELETE("/v1/workspaces/{workspace_id}/keys/{key_id}", {
          params: { path: { workspace_id, key_id } },
        }),
      ),
    rotateKey: (workspace_id: string, key_id: string) =>
      unwrap(
        client.POST("/v1/workspaces/{workspace_id}/keys/{key_id}/rotate", {
          params: { path: { workspace_id, key_id } },
        }),
      ),
    usage: (id: string) =>
      unwrap(client.GET("/v1/workspaces/{workspace_id}/usage", workspace(id))),
  };
}

export function upload(
  key: string,
  workspace: string,
  file: File,
  onProgress: (percent: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const form = new FormData();
    form.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open(
      "POST",
      `${baseUrl}/v1/workspaces/${encodeURIComponent(workspace)}/documents/upload`,
    );
    xhr.setRequestHeader("X-API-Key", key);
    xhr.timeout = 90_000;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable)
        onProgress(Math.floor((event.loaded * 100) / event.total));
    };
    xhr.onerror = () => reject(Error("Upload connection failed"));
    xhr.ontimeout = () => reject(Error("Upload timed out"));
    xhr.onload = () => {
      if (xhr.status === 202) return resolve();
      let message: string | undefined;
      try {
        message = detail(JSON.parse(xhr.responseText));
      } catch {
        /* non-JSON proxy error */
      }
      reject(Error(message ?? `Upload failed (${xhr.status})`));
    };
    xhr.send(form);
  });
}

type ChatHandlers = {
  session: (id: string) => void;
  token: (text: string) => void;
  citations: (items: Citation[]) => void;
};

export async function streamChat(
  key: string,
  workspace: string,
  question: string,
  sessionId: string | undefined,
  handlers: ChatHandlers,
  signal: AbortSignal,
) {
  const response = await fetch(
    `${baseUrl}/v1/workspaces/${encodeURIComponent(workspace)}/chat`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": key },
      body: JSON.stringify({ question, session_id: sessionId }),
      signal,
    },
  );
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => null);
    throw Error(detail(data) ?? `Chat request failed (${response.status})`);
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done)
        throw Error("Chat connection ended before the answer was complete");
      buffer += value;
      let boundary: number;
      while ((boundary = buffer.indexOf("\n\n")) >= 0) {
        const frame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const lines = frame.split("\n");
        const event = lines
          .find((line) => line.startsWith("event: "))
          ?.slice(7);
        const data = lines.find((line) => line.startsWith("data: "))?.slice(6);
        if (!data) continue;
        const payload = JSON.parse(data);
        if (event === "session") handlers.session(payload.id);
        if (event === "token") handlers.token(payload.text);
        if (event === "citations") handlers.citations(payload.items);
        if (event === "done") return;
        if (event === "error") throw Error(payload.message);
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
