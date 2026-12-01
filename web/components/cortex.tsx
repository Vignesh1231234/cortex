"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  Activity,
  AudioLines,
  BookOpen,
  ChevronDown,
  CircleHelp,
  Command,
  Database,
  KeyRound,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  MessageSquare,
  MoonStar,
  Plus,
  Search,
  ShieldCheck,
  Sun,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  api,
  type Document,
  type PreviewItem,
  type SearchHit,
  type Usage,
  type Workspace,
} from "@/lib/api";
import { demoDocuments, demoSearch, demoUsage } from "@/lib/demo";
import {
  AddSource,
  ChatPage,
  Empty,
  KeysPage,
  Library,
  Overview,
  SearchResults,
  UsagePage,
  errorText,
  type Toast,
} from "./panels";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";

const navigation = [
  ["Overview", LayoutDashboard],
  ["Library", BookOpen],
  ["Ask CORTEX", MessageSquare],
  ["API keys", KeyRound],
  ["Usage", Activity],
] as const;
type Page = (typeof navigation)[number][0];
const descriptions: Record<Page, string> = {
  Overview: "Your knowledge workspace",
  Library: "Organize and index the sources in this workspace.",
  "Ask CORTEX":
    "Ask questions and trace answers back to the original passages.",
  "API keys": "Manage scoped access for your scripts and integrations.",
  Usage: "Monitor requests, latency, and model activity.",
};

const loginKey = "cortex.access";
const motionPreference = "(prefers-reduced-motion: reduce)";
function observeMotion(callback: () => void) {
  const media = matchMedia(motionPreference);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
function observeLogin(callback: () => void) {
  addEventListener("cortex-auth", callback);
  return () => removeEventListener("cortex-auth", callback);
}
function saveLogin(value: string) {
  if (value) sessionStorage.setItem(loginKey, value);
  else sessionStorage.removeItem(loginKey);
  dispatchEvent(new Event("cortex-auth"));
}

export function Cortex() {
  const secret = useSyncExternalStore(
    observeLogin,
    () => sessionStorage.getItem(loginKey) ?? "",
    () => "",
  );
  return <WorkspaceShell key={secret ? "connected" : "demo"} secret={secret} />;
}

function WorkspaceShell({ secret }: { secret: string }) {
  const [page, setPage] = useState<Page>("Overview");
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selected, setSelected] = useState("");
  const [documents, setDocuments] = useState<Document[]>([]);
  const [usage, setUsage] = useState<Usage>();
  const [failure, setFailure] = useState("");
  const [loading, setLoading] = useState(!!secret);
  const [dialog, setDialog] = useState<
    "connect" | "search" | "upload" | "workspace"
  >();
  const [question, setQuestion] = useState({ text: "", sequence: 0 });
  const [light, setLight] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [notification, setNotification] = useState<{
    text: string;
    error: boolean;
  }>();
  const timeout = useRef<ReturnType<typeof setTimeout>>(null);
  const prefersReducedMotion = useSyncExternalStore(
    observeMotion,
    () => matchMedia(motionPreference).matches,
    () => true,
  );

  const workspace = selected || workspaces[0]?.id || "";
  const workspaceName =
    workspaces.find((item) => item.id === workspace)?.name ??
    (secret ? "Private workspace" : "Personal workspace");
  const toast: Toast = useCallback((text, error = false) => {
    if (timeout.current) clearTimeout(timeout.current);
    setNotification({ text, error });
    timeout.current = setTimeout(() => setNotification(undefined), 5100);
  }, []);

  useEffect(() => {
    if (!secret) return;
    let cancelled = false;
    void api(secret)
      .workspaces()
      .then((items) => {
        if (!cancelled) setWorkspaces(items);
      })
      .catch((error) => {
        if (!cancelled) setFailure(errorText(error));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [secret]);

  const dataGeneration = useRef(0);
  const refresh = useCallback(async () => {
    if (!secret || !workspace) return;
    const generation = ++dataGeneration.current;
    const client = api(secret);
    const [docs, metrics] = await Promise.allSettled([
      client.documents(workspace),
      client.usage(workspace),
    ]);
    if (generation !== dataGeneration.current) return;
    if (docs.status === "fulfilled") {
      setDocuments(docs.value);
      setFailure("");
    } else setFailure(errorText(docs.reason));
    setUsage(metrics.status === "fulfilled" ? metrics.value : undefined);
  }, [secret, workspace]);

  useEffect(() => {
    const initial = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(initial);
  }, [refresh]);

  const active = documents.some(
    (row) => row.status === "queued" || row.status === "indexing",
  );
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => void refresh(), 3500);
    return () => clearInterval(timer);
  }, [active, refresh]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setDialog((current) => (current === "search" ? undefined : "search"));
      }
    }
    addEventListener("keydown", shortcut);
    return () => {
      removeEventListener("keydown", shortcut);
      if (timeout.current) clearTimeout(timeout.current);
    };
  }, []);

  function navigate(next: Page) {
    setPage(next);
    setNavOpen(false);
  }
  function ask(text: string) {
    setQuestion((previous) => ({ text, sequence: previous.sequence + 1 }));
    setDialog(undefined);
    navigate("Ask CORTEX");
  }
  function changeWorkspace(id: string) {
    ++dataGeneration.current;
    setDocuments([]);
    setUsage(undefined);
    setFailure("");
    setSelected(id);
  }
  const docs = secret ? documents : demoDocuments;
  const metrics = secret ? usage : demoUsage;
  const connected = { secret, workspace, toast };

  return (
    <div className={`cortex ${light ? "light" : ""}`}>
      {navOpen && (
        <button
          className="nav-shade"
          aria-label="Close navigation"
          onClick={() => setNavOpen(false)}
        />
      )}
      <aside className={`sidebar ${navOpen ? "nav-open" : ""}`}>
        <button className="brand" onClick={() => navigate("Overview")}>
          <span className="brand-icon">
            <AudioLines size={22} strokeWidth={2.3} />
          </span>
          <span>
            CORTEX<small>KNOWLEDGE ENGINE</small>
          </span>
        </button>
        <div className="workspace-context">
          <span className="workspace-icon">
            <Database size={17} />
          </span>
          {secret && workspaces.length ? (
            <label>
              <span className="sr-only">Select workspace</span>
              <select
                value={workspace}
                onChange={(event) => changeWorkspace(event.target.value)}
              >
                {workspaces.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <button
              type="button"
              className="workspace-name"
              onClick={() => setDialog(secret ? "workspace" : "connect")}
            >
              <strong>{workspaceName}</strong>
              <ChevronDown size={14} />
            </button>
          )}
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Workspace navigation">
          {navigation.map(([name, Icon]) => (
            <button
              key={name}
              aria-current={page === name ? "page" : undefined}
              onClick={() => navigate(name)}
            >
              <Icon size={18} />
              <span>{name}</span>
              {page === name && <i />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {secret && (
            <button
              className="sidebar-action"
              onClick={() => setDialog("workspace")}
            >
              <Plus size={16} /> New workspace
            </button>
          )}
          <Link className="sidebar-action" href="/about">
            <CircleHelp size={16} /> About CORTEX
          </Link>
          <div className="account">
            <span className="account-icon">
              <ShieldCheck size={18} />
            </span>
            <div>
              <strong>
                {secret ? "Connected workspace" : "Demo workspace"}
              </strong>
              <small>{secret ? "Private access" : "Sample data only"}</small>
            </div>
            {secret && (
              <Button
                variant="ghost"
                aria-label="Disconnect workspace"
                onClick={() => saveLogin("")}
              >
                <LogOut size={17} />
              </Button>
            )}
          </div>
        </div>
      </aside>
      <div className="work-area">
        <header className="topbar">
          <div className="crumbs">
            <Button
              variant="ghost"
              className="mobile-menu"
              onClick={() => setNavOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </Button>
            <span>Workspace</span>
            <i>/</i>
            <strong>{page}</strong>
          </div>
          <div className="top-actions">
            <button
              type="button"
              className="quick-search"
              aria-label="Search sources"
              onClick={() => setDialog("search")}
            >
              <Search size={16} />
              <span>Search sources</span>
              <kbd>
                <Command size={11} /> K
              </kbd>
            </button>
            <Button
              variant="ghost"
              className="theme"
              aria-label={
                light ? "Switch to dark theme" : "Switch to light theme"
              }
              onClick={() => setLight(!light)}
            >
              {light ? <MoonStar size={18} /> : <Sun size={18} />}
            </Button>
            {!secret && (
              <Button
                variant="neutral"
                className="connect-button"
                onClick={() => setDialog("connect")}
              >
                Connect workspace
              </Button>
            )}
          </div>
        </header>
        <main className="content" id="main">
          <motion.div
            key={page}
            initial={
              page === "Overview" || prefersReducedMotion
                ? false
                : { opacity: 0, y: 6 }
            }
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
          >
            {page !== "Overview" && (
              <header className="page-title">
                <h1>{page}</h1>
                <p>{descriptions[page]}</p>
              </header>
            )}
            {failure && (
              <p className="standalone-error" role="alert">
                <TriangleAlert size={18} />
                {failure}
              </p>
            )}
            {loading ? (
              <Empty
                title="Loading workspace"
                text="Connecting to the private library…"
                icon={LoaderCircle}
              />
            ) : secret && !workspace ? (
              <section className="panel onboarding">
                <Empty
                  title="Create your first workspace"
                  text="A workspace keeps its documents, API keys, and chat history together."
                  icon={Database}
                />
                <Button onClick={() => setDialog("workspace")}>
                  Create workspace
                </Button>
              </section>
            ) : page === "Overview" ? (
              <Overview
                documents={docs}
                usage={metrics}
                load={() => setDialog("upload")}
                go={() => navigate("Library")}
                query={ask}
              />
            ) : page === "Library" ? (
              <Library
                key={workspace}
                {...connected}
                documents={docs}
                add={() => setDialog("upload")}
                refresh={refresh}
              />
            ) : page === "Ask CORTEX" ? (
              <ChatPage
                key={`${workspace}:${question.sequence}`}
                {...connected}
                initial={question.text}
              />
            ) : page === "API keys" ? (
              <KeysPage
                key={workspace}
                {...connected}
                usage={metrics}
                connect={() => setDialog("connect")}
              />
            ) : (
              <UsagePage usage={metrics} />
            )}
          </motion.div>
        </main>
      </div>
      {dialog === "connect" && <Connect close={() => setDialog(undefined)} />}
      {dialog === "upload" && (
        <AddSource
          {...connected}
          close={() => setDialog(undefined)}
          connect={() => setDialog("connect")}
          refresh={refresh}
        />
      )}
      {dialog === "search" && (
        <CommandSearch
          secret={secret}
          workspace={workspace}
          close={() => setDialog(undefined)}
          choose={ask}
        />
      )}
      {dialog === "workspace" && (
        <NewWorkspace
          secret={secret}
          close={() => setDialog(undefined)}
          added={(item) => {
            setWorkspaces((current) => [...current, item]);
            changeWorkspace(item.id);
            setDialog(undefined);
            toast("Workspace created");
          }}
        />
      )}
      {notification && (
        <div
          className={`toast ${notification.error ? "toast-error" : ""}`}
          role={notification.error ? "alert" : "status"}
        >
          {notification.error ? (
            <TriangleAlert size={18} />
          ) : (
            <ShieldCheck size={18} />
          )}
          <span>{notification.text}</span>
          <Button
            variant="ghost"
            aria-label="Dismiss notification"
            onClick={() => setNotification(undefined)}
          >
            <X size={16} />
          </Button>
        </div>
      )}
    </div>
  );
}

function Connect({ close }: { close: () => void }) {
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const key = secret.trim();
      await api(key).workspaces();
      saveLogin(key);
    } catch (error) {
      setError(errorText(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title="Connect your workspace" close={close}>
      <p className="muted">
        Enter your CORTEX owner key or a scoped workspace API key. This browser
        tab keeps it until you disconnect.
      </p>
      <form className="stack" onSubmit={submit}>
        <label className="field">
          Access key
          <input
            type="password"
            required
            autoComplete="off"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="failure">
            {error}
          </p>
        )}
        <Button disabled={busy || !secret.trim()} type="submit">
          {busy ? "Connecting…" : "Connect"}
        </Button>
      </form>
    </Dialog>
  );
}

function NewWorkspace({
  secret,
  close,
  added,
}: {
  secret: string;
  close: () => void;
  added: (item: Workspace) => void;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Dialog
      title="New workspace"
      close={() => {
        if (!busy) close();
      }}
    >
      <form
        className="stack"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError("");
          try {
            added(await api(secret).createWorkspace(name.trim()));
          } catch (error) {
            setError(errorText(error));
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="field">
          Workspace name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            required
          />
        </label>
        {error && (
          <p role="alert" className="failure">
            {error}
          </p>
        )}
        <Button disabled={busy || !name.trim()} type="submit">
          Create workspace
        </Button>
      </form>
    </Dialog>
  );
}

type WasmIndex = {
  add_document: (id: string, text: string) => void;
  search: (query: string, limit: number) => string;
  free: () => void;
};
type WasmModule = {
  default: () => Promise<unknown>;
  PreviewIndex: new () => WasmIndex;
};
const wasmUrl = "/wasm/cortex_wasm.js";

function CommandSearch({
  secret,
  workspace,
  close,
  choose,
}: {
  secret: string;
  workspace: string;
  close: () => void;
  choose: (query: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [remote, setRemote] = useState<{
    query: string;
    results: SearchHit[];
  }>();
  const [failure, setFailure] = useState<{ query: string; message: string }>();
  const [preview, setPreview] = useState<{
    index: WasmIndex;
    rows: PreviewItem[];
  }>();
  useEffect(() => {
    if (!secret || !workspace) return;
    let cancelled = false;
    let local: WasmIndex | undefined;
    const wasm = import(
      /* turbopackIgnore: true */ /* webpackIgnore: true */ wasmUrl
    ) as Promise<WasmModule>;
    void Promise.all([wasm, api(secret).preview(workspace)])
      .then(async ([module, rows]) => {
        await module.default();
        if (cancelled) return;
        local = new module.PreviewIndex();
        for (const row of rows)
          local.add_document(row.id, `${row.title} ${row.text}`);
        setPreview({ index: local, rows });
      })
      .catch(() => {
        /* Hybrid API results remain available when WASM cannot load. */
      });
    return () => {
      cancelled = true;
      local?.free();
    };
  }, [secret, workspace]);
  useEffect(() => {
    const trimmed = query.trim();
    if (!secret || !workspace || !trimmed) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void api(secret)
        .search(workspace, trimmed, controller.signal)
        .then((results) => {
          if (!controller.signal.aborted)
            setRemote({ query: trimmed, results });
        })
        .catch((error) => {
          if (!controller.signal.aborted)
            setFailure({ query: trimmed, message: errorText(error) });
        });
    }, 210);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, secret, workspace]);
  const trimmed = query.trim();
  const results = useMemo(() => {
    if (!trimmed) return [];
    if (!secret) return demoSearch(trimmed);
    if (remote?.query === trimmed) return remote.results;
    if (!preview) return [];
    const byId = new Map(preview.rows.map((row) => [row.id, row]));
    const matches = JSON.parse(preview.index.search(trimmed, 6)) as [
      string,
      number,
    ][];
    return matches.flatMap(([id, score]) => {
      const item = byId.get(id);
      return item
        ? [
            {
              id,
              title: item.title,
              document_id: id,
              content: item.text,
              score,
              source_url: null,
              position: 0,
            },
          ]
        : [];
    });
  }, [trimmed, secret, remote, preview]);
  const waiting = !!(
    secret &&
    workspace &&
    trimmed &&
    remote?.query !== trimmed &&
    failure?.query !== trimmed
  );
  return (
    <Dialog title="Search sources" close={close} className="command-dialog">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (trimmed) choose(trimmed);
        }}
        className="stack"
      >
        <label className="field inline">
          <Search size={20} />
          <input
            placeholder="Search your knowledge…"
            aria-label="Search query"
            maxLength={2000}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {waiting && (
          <p className="muted" role="status">
            {results.length
              ? "Showing instant keyword matches…"
              : "Searching library…"}
          </p>
        )}
        {failure?.query === trimmed && remote?.query !== trimmed && (
          <p role="alert" className="failure">
            {failure.message}
          </p>
        )}
        {results.length ? (
          <SearchResults
            results={results}
            choose={(title) =>
              choose(trimmed ? `${trimmed} — source: ${title}` : title)
            }
          />
        ) : (
          <p className="muted">
            {!trimmed
              ? "Enter a keyword or question to find passages."
              : waiting
                ? "Hybrid search is loading."
                : "No matching sources."}
          </p>
        )}
        <Button type="submit" variant="neutral" disabled={!trimmed}>
          <MessageSquare size={16} /> Ask about this query
        </Button>
      </form>
    </Dialog>
  );
}
