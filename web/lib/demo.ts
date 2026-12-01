import type { Document, SearchHit, Usage } from "./api";

const sources = [
  [
    "atlas",
    "Project Atlas — research brief.pdf",
    "pdf",
    "The Atlas research sprint found that interview participants struggled to locate decisions across scattered documents. The next milestone is to centralize project notes and link each decision to its source. The initial rollout will focus on the research and design teams.",
    468_400,
    "2026-11-28",
  ],
  [
    "notes",
    "Product discovery notes.md",
    "md",
    "Discovery interviews showed that precise citations improve trust. Users want search results to surface the relevant passage and its document title. Teams requested a fast command palette as a shortcut to source material.",
    18_420,
    "2026-11-26",
  ],
  [
    "guide",
    "Hybrid search field guide",
    "url",
    "Hybrid search combines keyword retrieval and semantic vector similarity. BM25 rewards term frequency and rarity, while vector similarity captures related concepts. Reciprocal rank fusion merges both ranked lists without comparing raw scores.",
    26_100,
    "2026-11-24",
  ],
  [
    "decisions",
    "November decision log.txt",
    "txt",
    "November decisions: make document upload asynchronous, run embeddings locally by default, and show a citation alongside every factual answer. The team chose PostgreSQL and pgvector for persisted semantic retrieval.",
    11_030,
    "2026-11-21",
  ],
] as const;

export const demoDocuments: Document[] = sources.map(
  ([id, title, kind, , byte_size, created_at]) => ({
    id,
    title,
    kind,
    byte_size,
    created_at,
    status: "ready",
    error: null,
    progress: 100,
    source_url: null,
  }),
);

export function demoSearch(query: string): SearchHit[] {
  const ignore = new Set([
    "what",
    "does",
    "the",
    "and",
    "how",
    "are",
    "for",
    "with",
    "about",
    "can",
  ]);
  const terms = [
    ...new Set(query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []),
  ].filter((word) => !ignore.has(word));
  return sources
    .map(([id, title, , content]) => {
      const words = `${title} ${content}`.toLowerCase();
      const score = terms.filter((term) => words.includes(term)).length;
      return {
        id,
        document_id: id,
        title,
        content,
        score,
        position: 0,
        source_url: null,
      };
    })
    .filter((hit) => hit.score > 0)
    .sort((left, right) => right.score - left.score);
}

export const demoUsage: Usage = {
  requests: 624,
  tokens: 18_240,
  p50_ms: 74,
  p95_ms: 118,
  storage_bytes: 523_950,
  days: [14, 26, 21, 35, 31, 52, 41, 57, 39, 62, 51, 64, 54, 77].map(
    (requests, i) => ({
      date: `2026-11-${17 + i}`,
      requests,
      tokens: requests * 29,
      p95_ms: 75 + ((requests * 13) % 49),
      source_bytes: demoDocuments
        .filter((document) => document.created_at === `2026-11-${17 + i}`)
        .reduce((total, document) => total + document.byte_size, 0),
    }),
  ),
  top_queries: [
    { query: "How does hybrid search work?", count: 21 },
    { query: "Project Atlas findings", count: 16 },
    { query: "November decisions", count: 11 },
  ],
  keys: [],
};
