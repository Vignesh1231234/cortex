"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Activity,
  ArrowUp,
  BookOpen,
  Database,
  FileText,
  Clock3,
  ExternalLink,
  Globe,
  KeyRound,
  Link2,
  LoaderCircle,
  MessageSquare,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  api,
  streamChat,
  upload,
  type Citation,
  type Document,
  type Key,
  type KeyInput,
  type SearchHit,
  type Usage,
} from "@/lib/api";
import { demoSearch } from "@/lib/demo";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong";
export const humanDate = (date: string) =>
  new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
export const size = (value: number) =>
  value >= 1024 ** 2
    ? `${(value / 1024 ** 2).toFixed(1)} MB`
    : value >= 1024
      ? `${(value / 1024).toFixed(1)} KB`
      : `${value} B`;
export type Toast = (text: string, error?: boolean) => void;
type Connected = { secret: string; workspace: string; toast: Toast };

export function Empty({
  title,
  text,
  icon: Icon = FileText,
}: {
  title: string;
  text: string;
  icon?: typeof FileText;
}) {
  return (
    <div className="empty">
      <span>
        <Icon size={22} />
      </span>
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}

function SectionTitle({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof FileText;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="panel-head">
      <div>
        <Icon size={17} />
        <h2>{title}</h2>
      </div>
      {children}
    </div>
  );
}

export function DocumentIcon({ kind }: { kind: string }) {
  return (
    <span className={`doc-icon doc-${kind}`}>
      {kind === "url" ? <Globe size={17} /> : <FileText size={17} />}
    </span>
  );
}

export function Status({ document }: { document: Document }) {
  return (
    <span className={`status status-${document.status}`}>
      <i />
      {document.status === "indexing"
        ? `Indexing ${document.progress}%`
        : document.status === "ready"
          ? "Indexed"
          : document.status === "failed"
            ? "Failed"
            : "Queued"}
    </span>
  );
}

export function Overview({
  documents,
  usage,
  load,
  go,
  query,
}: {
  documents: Document[];
  usage?: Usage;
  load: () => void;
  go: () => void;
  query: (text: string) => void;
}) {
  return (
    <>
      <section className="hero">
        <div className="hero-art" aria-hidden="true">
          <div />
          <div />
          <div />
          <div />
          <span />
          <span />
          <span />
        </div>
        <div className="hero-main">
          <div className="eyebrow">
            <span /> YOUR KNOWLEDGE WORKSPACE
          </div>
          <h1>
            Clarity from
            <br />
            <em>everything you know.</em>
          </h1>
          <p>
            Organize your sources, find the right passage, and ask questions
            grounded in your own material.
          </p>
          <div className="actions">
            <Button onClick={load}>
              <Plus size={17} /> Add source
            </Button>
            <Button variant="neutral" onClick={() => query("")}>
              <Sparkles size={16} /> Ask CORTEX
            </Button>
          </div>
        </div>
      </section>
      <div className="section-heading">
        <div>
          <h2>Workspace overview</h2>
          <p>Library and activity at a glance.</p>
        </div>
        <span className="section-note">
          <Clock3 size={15} /> Last 14 days
        </span>
      </div>
      <div className="stat-grid">
        <Stat
          icon={FileText}
          label="Sources"
          value={documents.length.toLocaleString()}
          note={`${documents.filter((d) => d.status === "ready").length} indexed`}
        />
        <Stat
          icon={Activity}
          label="API requests"
          value={usage?.requests.toLocaleString() ?? "—"}
          note="Last 14 days"
        />
        <Stat
          icon={Database}
          label="Library storage"
          value={usage ? size(usage.storage_bytes) : "—"}
          note="Original source size"
        />
      </div>
      <div className="dashboard-grid">
        <ActivityChart usage={usage} />
        <section className="panel recent">
          <SectionTitle icon={BookOpen} title="Recent sources">
            <Button variant="ghost" onClick={go}>
              View library
            </Button>
          </SectionTitle>
          {documents.length ? (
            <ul>
              {documents.slice(0, 4).map((document) => (
                <li key={document.id}>
                  <DocumentIcon kind={document.kind} />
                  <div>
                    <strong title={document.title}>{document.title}</strong>
                    <small>
                      {humanDate(document.created_at)} ·{" "}
                      {size(document.byte_size)}
                    </small>
                  </div>
                  <Status document={document} />
                </li>
              ))}
            </ul>
          ) : (
            <Empty
              title="No sources yet"
              text="Add a file or link to start building your library."
            />
          )}
        </section>
      </div>
    </>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  note,
}: {
  icon: typeof FileText;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <section className="stat">
      <span className="stat-icon">
        <Icon size={17} />
      </span>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        <small>{note}</small>
      </div>
    </section>
  );
}

function ActivityChart({
  usage,
  metric = "requests",
}: {
  usage?: Usage;
  metric?: "requests" | "tokens" | "p95_ms" | "source_bytes";
}) {
  const chart = {
    requests: {
      title: "Request activity",
      label: "Requests",
      format: (n: number) => n.toLocaleString(),
    },
    tokens: {
      title: "Token activity",
      label: "Output tokens",
      format: (n: number) => n.toLocaleString(),
    },
    p95_ms: {
      title: "Latency",
      label: "p95 latency",
      format: (n: number) => `${n} ms`,
    },
    source_bytes: {
      title: "Library storage",
      label: "Bytes by source date",
      format: size,
    },
  }[metric];
  const { title, label, format } = chart;
  return (
    <section className="panel activity">
      <SectionTitle icon={Activity} title={title}>
        <span className="chart-legend">
          <i />
          {label}
        </span>
      </SectionTitle>
      {usage ? (
        <figure
          className="chart"
          aria-label={`${label} by day over the last 14 days`}
        >
          <ResponsiveContainer
            width="100%"
            height={195}
            initialDimension={{ width: 500, height: 195 }}
          >
            <AreaChart
              data={usage.days}
              margin={{ top: 10, right: 16, bottom: 2, left: -14 }}
            >
              <defs>
                <linearGradient
                  id={`fill-${metric}`}
                  x1="0"
                  x2="0"
                  y1="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#9d8bff" stopOpacity={0.39} />
                  <stop offset="100%" stopColor="#9d8bff" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="var(--line)"
                strokeDasharray="4 4"
              />
              <XAxis
                dataKey="date"
                tickFormatter={humanDate}
                minTickGap={36}
                tickLine={false}
                axisLine={false}
                tick={{ fill: "var(--muted)", fontSize: 11 }}
              />
              <YAxis
                allowDecimals={false}
                tickFormatter={format}
                tickLine={false}
                axisLine={false}
                tick={{ fill: "var(--muted)", fontSize: 11 }}
              />
              <Tooltip
                labelFormatter={(label) => humanDate(String(label))}
                formatter={(value) => format(Number(value))}
                contentStyle={{
                  background: "var(--panel)",
                  border: "1px solid var(--line)",
                  color: "var(--text)",
                  borderRadius: 10,
                }}
              />
              <Area
                name={label}
                dataKey={metric}
                stroke="#a897ff"
                strokeWidth={2}
                fill={`url(#fill-${metric})`}
                type="monotone"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </figure>
      ) : (
        <Empty
          title="Activity unavailable"
          text="Connect a workspace to see request activity."
          icon={Activity}
        />
      )}
    </section>
  );
}

export function UsagePage({ usage }: { usage?: Usage }) {
  if (!usage)
    return (
      <Empty
        title="Usage unavailable"
        text="Connect a workspace with usage access."
        icon={Activity}
      />
    );
  return (
    <>
      <div className="stat-grid">
        <Stat
          icon={Activity}
          label="Requests"
          value={usage.requests.toLocaleString()}
          note="Last 14 days"
        />
        <Stat
          icon={Clock3}
          label="p95 latency"
          value={`${usage.p95_ms} ms`}
          note={`Median ${usage.p50_ms} ms`}
        />
        <Stat
          icon={Database}
          label="Output tokens"
          value={usage.tokens.toLocaleString()}
          note="Estimated from streamed output"
        />
      </div>
      <div className="dashboard-grid">
        <ActivityChart usage={usage} />
        <ActivityChart usage={usage} metric="tokens" />
        <ActivityChart usage={usage} metric="p95_ms" />
        <ActivityChart usage={usage} metric="source_bytes" />
      </div>
      <section className="panel recent top-queries">
        <SectionTitle icon={Search} title="Top queries" />
        {usage.top_queries.length > 0 && (
          <figure
            className="chart"
            aria-label="Most frequent workspace search queries"
          >
            <ResponsiveContainer
              width="100%"
              height={Math.max(120, usage.top_queries.length * 31)}
              initialDimension={{ width: 500, height: 120 }}
            >
              <BarChart
                data={usage.top_queries}
                layout="vertical"
                margin={{ right: 16 }}
              >
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: "var(--muted)", fontSize: 11 }}
                />
                <YAxis
                  type="category"
                  dataKey="query"
                  width={155}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "var(--muted)", fontSize: 11 }}
                  tickFormatter={(query: string) =>
                    query.length > 23 ? `${query.slice(0, 22)}…` : query
                  }
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--panel)",
                    border: "1px solid var(--line)",
                    color: "var(--text)",
                  }}
                />
                <Bar
                  dataKey="count"
                  name="Searches"
                  fill="#a897ff"
                  radius={[0, 4, 4, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </figure>
        )}
        <ul className="sr-only">
          {usage.top_queries.map((row) => (
            <li key={row.query}>
              <div>
                <strong>{row.query}</strong>
              </div>
              <span>{row.count}</span>
            </li>
          ))}
        </ul>
        {!usage.top_queries.length && (
          <Empty
            title="No queries yet"
            text="Search the library to start tracking activity."
            icon={Search}
          />
        )}
      </section>
    </>
  );
}

export function Library({
  documents,
  secret,
  workspace,
  toast,
  add,
  refresh,
}: Connected & {
  documents: Document[];
  add: () => void;
  refresh: () => Promise<void>;
}) {
  const [filter, setFilter] = useState("all");
  const [text, setText] = useState("");
  const [pending, setPending] = useState("");
  const [target, setTarget] = useState<Document>();
  const visible = documents.filter(
    (document) =>
      (filter === "all" || document.kind === filter) &&
      document.title.toLowerCase().includes(text.toLowerCase()),
  );
  async function action(document: Document, retry: boolean) {
    setPending(document.id);
    try {
      await (retry
        ? api(secret).retry(workspace, document.id)
        : api(secret).remove(workspace, document.id));
      setTarget(undefined);
      await refresh();
      toast(retry ? "Source queued for indexing" : "Source deleted");
    } catch (error) {
      toast(errorText(error), true);
    } finally {
      setPending("");
    }
  }
  return (
    <section className="panel library">
      <div className="library-toolbar">
        <label className="field inline">
          <Search size={17} />
          <input
            placeholder="Filter sources…"
            aria-label="Filter sources"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <select
          aria-label="Source type"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">All types</option>
          <option value="pdf">PDF</option>
          <option value="md">Markdown</option>
          <option value="txt">Text</option>
          <option value="url">URL</option>
        </select>
        <Button onClick={add}>
          <Plus size={16} /> Add source
        </Button>
      </div>
      {visible.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Source</th>
                <th>Status</th>
                <th>Size</th>
                <th>Added</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((document) => (
                <tr key={document.id}>
                  <td>
                    <div className="table-document">
                      <DocumentIcon kind={document.kind} />
                      <div>
                        <strong>{document.title}</strong>
                        {document.error && (
                          <small className="failure">{document.error}</small>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>
                    <Status document={document} />
                  </td>
                  <td>{size(document.byte_size)}</td>
                  <td>{humanDate(document.created_at)}</td>
                  <td>
                    <div className="row-actions">
                      {!!secret && document.status === "failed" && (
                        <Button
                          variant="ghost"
                          disabled={pending === document.id}
                          aria-label={`Retry ${document.title}`}
                          onClick={() => void action(document, true)}
                        >
                          <RotateCw size={15} />
                        </Button>
                      )}
                      {!!secret && (
                        <Button
                          variant="ghost"
                          aria-label={`Delete ${document.title}`}
                          onClick={() => setTarget(document)}
                        >
                          <Trash2 size={15} />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          title={
            documents.length ? "No matching sources" : "Your library is empty"
          }
          text={
            documents.length
              ? "Try a different filter."
              : "Add a PDF, text file, Markdown note, or link."
          }
        />
      )}
      {target && (
        <Dialog
          title="Delete source"
          close={() => {
            if (!pending) setTarget(undefined);
          }}
        >
          <p className="muted">
            Delete {target.title} and its indexed passages from this workspace?
          </p>
          <div className="actions">
            <Button
              variant="neutral"
              disabled={!!pending}
              onClick={() => setTarget(undefined)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={!!pending}
              onClick={() => void action(target, false)}
            >
              Delete source
            </Button>
          </div>
        </Dialog>
      )}
    </section>
  );
}

export function AddSource({
  secret,
  workspace,
  toast,
  close,
  connect,
  refresh,
}: Connected & {
  close: () => void;
  connect: () => void;
  refresh: () => Promise<void>;
}) {
  const [url, setUrl] = useState("");
  const [percent, setPercent] = useState<number>();
  const [sending, setSending] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [failure, setFailure] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  async function submit(file?: File) {
    if (!secret || !workspace) return connect();
    setSending(true);
    setFailure("");
    setPercent(file ? 0 : undefined);
    try {
      if (file) await upload(secret, workspace, file, setPercent);
      else await api(secret).url(workspace, url.trim());
      toast("Source added to the indexing queue");
      await refresh();
      close();
    } catch (error) {
      setFailure(errorText(error));
    } finally {
      setSending(false);
    }
  }
  return (
    <Dialog
      title="Add source"
      close={() => {
        if (!sending) close();
      }}
    >
      <p className="muted">
        {secret
          ? "Upload a file or add a public link to your library."
          : "Connect your private workspace to upload and index your own sources."}
      </p>
      {secret ? (
        <>
          <button
            type="button"
            className={`dropzone ${dragging ? "dragging" : ""}`}
            disabled={sending}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files[0];
              if (file && !sending) void submit(file);
            }}
          >
            <UploadCloud size={25} />
            <strong>Drop a file here or browse</strong>
            <small>PDF, Markdown, or text · up to 20 MB by default</small>
          </button>
          <input
            className="sr-only"
            ref={fileRef}
            aria-label="Upload source file"
            type="file"
            accept=".pdf,.md,.txt"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void submit(file);
              e.target.value = "";
            }}
          />
          <form
            className="url-field"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <label className="field inline">
              <Link2 size={16} />
              <input
                type="url"
                required
                placeholder="https://example.com/article"
                aria-label="Source URL"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </label>
            <Button type="submit" disabled={sending}>
              Add URL
            </Button>
          </form>
          {sending && (
            <p role="status" className="muted">
              {percent === undefined
                ? "Submitting URL…"
                : `Uploading · ${percent}%`}
            </p>
          )}
          {failure && (
            <p role="alert" className="failure">
              {failure}
            </p>
          )}
        </>
      ) : (
        <Button onClick={connect}>Connect workspace</Button>
      )}
    </Dialog>
  );
}

type ChatMessage = { role: string; content: string; citations: Citation[] };
const questions = [
  "What did the Atlas research sprint find?",
  "How does hybrid search work?",
  "What were the November decisions?",
];

export function ChatPage({
  secret,
  workspace,
  toast,
  initial,
}: Connected & { initial: string }) {
  const [question, setQuestion] = useState(initial);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionId, setSession] = useState<string>();
  const [sessions, setSessions] = useState<{ id: string; title: string }[]>([]);
  const [focused, setFocused] = useState<string>();
  const [pending, setPending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const abort = useRef<AbortController>(null);
  const historyVersion = useRef(0);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!secret || !workspace) return;
    let cancelled = false;
    void api(secret)
      .sessions(workspace)
      .then((items) => {
        if (!cancelled) setSessions(items);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      abort.current?.abort();
    };
  }, [secret, workspace]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);

  const citations = useMemo(
    () =>
      messages
        .flatMap((message, index) =>
          message.citations.map((citation) => ({
            citation,
            key: `${index}:${citation.number}`,
          })),
        )
        .reverse(),
    [messages],
  );

  async function ask(text: string) {
    text = text.trim();
    if (!text || pending || loadingHistory) return;
    historyVersion.current++;
    const controller = new AbortController();
    abort.current = controller;
    setMessages((current) => [
      ...current,
      { role: "user", content: text, citations: [] },
      { role: "assistant", content: "", citations: [] },
    ]);
    setQuestion("");
    setPending(true);
    function update(patch: (msg: ChatMessage) => ChatMessage) {
      setMessages((current) => [
        ...current.slice(0, -1),
        patch(current[current.length - 1]),
      ]);
    }
    try {
      if (secret) {
        await streamChat(
          secret,
          workspace,
          text,
          sessionId,
          {
            session: setSession,
            token: (token) =>
              update((message) => ({
                ...message,
                content: message.content + token,
              })),
            citations: (sources) => {
              update((message) => ({ ...message, citations: sources }));
            },
          },
          controller.signal,
        );
        setSessions(
          await api(secret)
            .sessions(workspace)
            .catch(() => sessions),
        );
      } else {
        const sources = demoSearch(text)
          .slice(0, 3)
          .map((hit, index) => ({ ...hit, number: index + 1 }));
        update((message) => ({
          ...message,
          citations: sources,
          content: sources.length
            ? sources
                .map((hit) => `${hit.content} [${hit.number}]`)
                .join("\n\n")
            : "I couldn’t find a matching passage in the sample library. Try asking about Project Atlas or hybrid search.",
        }));
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        toast(errorText(error), true);
        update((message) => ({
          ...message,
          content: message.content || "The answer couldn’t be generated.",
        }));
      }
    } finally {
      setPending(false);
    }
  }

  async function selectSession(id: string) {
    const version = ++historyVersion.current;
    setFocused(undefined);
    if (!id) {
      setSession(undefined);
      setMessages([]);
      setLoadingHistory(false);
      return;
    }
    setLoadingHistory(true);
    try {
      const history = await api(secret).messages(workspace, id);
      if (version !== historyVersion.current) return;
      setMessages(history);
      setSession(id);
    } catch (error) {
      if (version === historyVersion.current) toast(errorText(error), true);
    } finally {
      if (version === historyVersion.current) setLoadingHistory(false);
    }
  }

  function focusCitation(id: string) {
    setFocused(id);
    document
      .getElementById(`citation-${id}`)
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  return (
    <div className="chat-grid">
      <section className="panel chat">
        <SectionTitle icon={MessageSquare} title="Conversation">
          {secret && (
            <select
              aria-label="Conversation history"
              disabled={pending}
              value={sessionId ?? ""}
              onChange={(e) => void selectSession(e.target.value)}
            >
              <option value="">New conversation</option>
              {sessionId &&
                !sessions.some((session) => session.id === sessionId) && (
                  <option value={sessionId}>Current conversation</option>
                )}
              {sessions.map((session) => (
                <option key={session.id} value={session.id}>
                  {session.title}
                </option>
              ))}
            </select>
          )}
        </SectionTitle>
        <div className="chat-stream" aria-busy={pending || loadingHistory}>
          {loadingHistory && (
            <Empty
              title="Loading conversation"
              text="Retrieving saved messages…"
              icon={LoaderCircle}
            />
          )}
          {!loadingHistory && !messages.length && (
            <div className="chat-start">
              <span className="start-icon">
                <Sparkles size={25} />
              </span>
              <h2>Ask your library</h2>
              <p>
                {secret
                  ? "Answers use indexed passages from this workspace."
                  : "Try an example question against the sample library."}
              </p>
              {!secret && (
                <div className="suggestions">
                  {questions.map((item) => (
                    <Button
                      key={item}
                      variant="neutral"
                      onClick={() => void ask(item)}
                    >
                      {item}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          )}
          {!loadingHistory &&
            messages.map((message, index) => (
              <article
                className={`message message-${message.role}`}
                key={index}
              >
                {message.role === "user" ? (
                  <p>{message.content}</p>
                ) : (
                  <>
                    <div className="assistant-label">
                      <Sparkles size={15} /> CORTEX
                    </div>
                    {message.content ? (
                      <ReactMarkdown
                        skipHtml
                        disallowedElements={["img"]}
                        remarkPlugins={[remarkGfm]}
                        components={{
                          a: ({ href, children }) => {
                            const number =
                              href?.match(/^#citation-(\d+)$/)?.[1];
                            if (number)
                              return (
                                <button
                                  type="button"
                                  className="citation-chip"
                                  onClick={() =>
                                    focusCitation(`${index}:${number}`)
                                  }
                                  aria-label={`Open citation ${number}`}
                                >
                                  {number}
                                </button>
                              );
                            return href && /^https?:\/\//i.test(href) ? (
                              <a href={href} target="_blank" rel="noreferrer">
                                {children}
                              </a>
                            ) : (
                              <span>{children}</span>
                            );
                          },
                        }}
                      >
                        {message.content.replace(
                          /\[(\d{1,3})\](?!\()/g,
                          (match, number) =>
                            message.citations.some(
                              (c) => String(c.number) === number,
                            )
                              ? `[${number}](#citation-${number})`
                              : match,
                        )}
                      </ReactMarkdown>
                    ) : (
                      <p className="muted">Finding relevant passages…</p>
                    )}
                  </>
                )}
              </article>
            ))}
          <div ref={bottom} />
        </div>
        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(question);
          }}
        >
          <label className="sr-only" htmlFor="chat-question">
            Ask a question
          </label>
          <textarea
            id="chat-question"
            rows={2}
            value={question}
            maxLength={4000}
            placeholder="Ask a question about your sources…"
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                void ask(question);
              }
            }}
          />
          {pending ? (
            <Button
              variant="neutral"
              aria-label="Stop response"
              onClick={() => abort.current?.abort()}
            >
              <X size={17} />
            </Button>
          ) : (
            <Button
              type="submit"
              aria-label="Send question"
              disabled={!question.trim() || loadingHistory}
            >
              <ArrowUp size={19} />
            </Button>
          )}
        </form>
      </section>
      <aside className="panel citations">
        <SectionTitle icon={BookOpen} title="Sources" />
        {citations.length ? (
          <ul>
            {citations.map(({ citation, key }) => (
              <li
                id={`citation-${key}`}
                className={focused === key ? "highlighted" : ""}
                key={key}
              >
                <div>
                  <span className="citation-chip">{citation.number}</span>
                  <strong>{citation.title}</strong>
                </div>
                <p>{citation.content}</p>
                {citation.source_url &&
                  /^https?:\/\//i.test(citation.source_url) && (
                    <a
                      href={citation.source_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open original <ExternalLink size={13} />
                    </a>
                  )}
              </li>
            ))}
          </ul>
        ) : (
          <Empty
            title="No citations yet"
            text="Cited passages will appear here alongside the answer."
            icon={BookOpen}
          />
        )}
      </aside>
    </div>
  );
}

const scopes: KeyInput["scopes"] = [
  "documents:read",
  "documents:write",
  "search",
  "chat",
  "usage",
];

export function KeysPage({
  secret,
  workspace,
  toast,
  usage,
  connect,
}: Connected & { usage?: Usage; connect: () => void }) {
  const [keys, setKeys] = useState<Key[]>();
  const [failure, setFailure] = useState("");
  const [dialog, setDialog] = useState<{
    action: "create" | "rotate" | "revoke";
    key?: Key;
  }>();
  const [name, setName] = useState("");
  const [limit, setLimit] = useState(60);
  const [chosen, setChosen] = useState<KeyInput["scopes"]>(["search", "chat"]);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState("");
  useEffect(() => {
    if (!secret || !workspace) return;
    let cancelled = false;
    void api(secret)
      .keys(workspace)
      .then((rows) => {
        if (!cancelled) setKeys(rows);
      })
      .catch((error) => {
        if (!cancelled) setFailure(errorText(error));
      });
    return () => {
      cancelled = true;
    };
  }, [secret, workspace]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!dialog || busy) return;
    setBusy(true);
    try {
      const client = api(secret);
      if (dialog.action === "create") {
        const result = await client.createKey(workspace, {
          name: name.trim(),
          scopes: chosen,
          rate_limit: limit,
        });
        setCreated(result.secret);
      } else if (dialog.action === "rotate" && dialog.key) {
        setCreated((await client.rotateKey(workspace, dialog.key.id)).secret);
      } else if (dialog.key) {
        await client.revokeKey(workspace, dialog.key.id);
        toast("API key revoked");
      }
      setDialog(undefined);
      setKeys(await client.keys(workspace));
    } catch (error) {
      toast(errorText(error), true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel keys">
      <SectionTitle icon={KeyRound} title="Workspace API keys">
        <Button
          onClick={() => (secret ? setDialog({ action: "create" }) : connect())}
        >
          <Plus size={16} /> Create key
        </Button>
      </SectionTitle>
      {failure ? (
        <p role="alert" className="failure block-message">
          {failure}
        </p>
      ) : !secret ? (
        <Empty
          title="Connect to manage keys"
          text="API keys belong to your private workspace."
          icon={KeyRound}
        />
      ) : !keys ? (
        <Empty
          title="Loading keys"
          text="Retrieving workspace credentials…"
          icon={LoaderCircle}
        />
      ) : !keys.length ? (
        <Empty
          title="No API keys yet"
          text="Create a scoped key for a script or integration."
          icon={KeyRound}
        />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Scopes</th>
                <th>Rate limit</th>
                <th>Requests</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {keys.map((key) => (
                <tr key={key.id}>
                  <td>
                    <strong>{key.name}</strong>
                    <small className="key-prefix">
                      {key.prefix}…{key.revoked_at ? " · Revoked" : ""}
                    </small>
                  </td>
                  <td>{key.scopes.join(", ")}</td>
                  <td>{key.rate_limit}/min</td>
                  <td>
                    {usage?.keys.find((row) => row.id === key.id)?.requests ??
                      0}
                  </td>
                  <td>
                    {!key.revoked_at && (
                      <div className="row-actions">
                        <Button
                          variant="ghost"
                          onClick={() => setDialog({ action: "rotate", key })}
                        >
                          Rotate
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => setDialog({ action: "revoke", key })}
                        >
                          Revoke
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {dialog && (
        <Dialog
          title={`${dialog.action[0].toUpperCase()}${dialog.action.slice(1)} API key`}
          close={() => {
            if (!busy) setDialog(undefined);
          }}
        >
          <form className="stack" onSubmit={submit}>
            {dialog.action === "create" ? (
              <>
                <label className="field">
                  Name
                  <input
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <fieldset>
                  <legend>Scopes</legend>
                  <div className="scope-grid">
                    {scopes.map((scope) => (
                      <label key={scope}>
                        <input
                          type="checkbox"
                          checked={chosen.includes(scope)}
                          onChange={(e) =>
                            setChosen(
                              e.target.checked
                                ? [...chosen, scope]
                                : chosen.filter((item) => item !== scope),
                            )
                          }
                        />
                        {scope}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="field">
                  Requests per minute
                  <input
                    type="number"
                    min={1}
                    max={600}
                    required
                    value={limit}
                    onChange={(e) => setLimit(e.target.valueAsNumber)}
                  />
                </label>
              </>
            ) : (
              <p className="muted">
                {dialog.action === "rotate"
                  ? "Rotation immediately revokes the old key and generates a replacement."
                  : "Requests that use this key will be rejected immediately."}
              </p>
            )}
            <Button
              type="submit"
              variant={dialog.action === "revoke" ? "danger" : "primary"}
              disabled={
                busy ||
                (dialog.action === "create" && (!chosen.length || !name.trim()))
              }
            >
              {dialog.action === "create"
                ? "Create key"
                : dialog.action === "rotate"
                  ? "Rotate key"
                  : "Revoke key"}
            </Button>
          </form>
        </Dialog>
      )}
      {created && (
        <Dialog title="Copy your new API key" close={() => setCreated("")}>
          <p className="muted">
            Store it securely. This is the only time CORTEX will display the
            full key.
          </p>
          <code className="secret">{created}</code>
          <Button
            onClick={() =>
              void navigator.clipboard
                .writeText(created)
                .then(() => toast("Key copied"))
                .catch(() =>
                  toast(
                    "Copy failed. Select the key and copy it manually.",
                    true,
                  ),
                )
            }
          >
            Copy key
          </Button>
        </Dialog>
      )}
    </section>
  );
}

export function SearchResults({
  results,
  choose,
}: {
  results: SearchHit[];
  choose: (query: string) => void;
}) {
  return (
    <ul className="results">
      {results.map((hit) => (
        <li key={hit.id}>
          <button onClick={() => choose(hit.title)}>
            <DocumentIcon kind={hit.source_url ? "url" : "md"} />
            <span>
              <strong>{hit.title}</strong>
              <small>{hit.content}</small>
            </span>
            <MessageSquare size={16} />
          </button>
        </li>
      ))}
    </ul>
  );
}
