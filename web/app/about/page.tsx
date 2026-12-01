import Link from "next/link";
import { AudioLines, FileText, Search, Sparkles } from "lucide-react";

const features = [
  [
    FileText,
    "Bring your own sources",
    "Keep PDFs, Markdown, text notes, and useful links in one private library.",
  ],
  [
    Search,
    "Search by words and meaning",
    "Find exact terms with BM25 and related passages with vector search.",
  ],
  [
    Sparkles,
    "Follow the evidence",
    "Open the original passage behind a citation in a streamed answer.",
  ],
] as const;

export default function About() {
  return (
    <div className="landing">
      <header>
        <Link href="/about" className="brand">
          <span className="brand-icon">
            <AudioLines size={20} />
          </span>
          CORTEX
        </Link>
        <Link href="/" className="button button-neutral">
          Open workspace
        </Link>
      </header>
      <main>
        <section className="landing-hero">
          <div className="eyebrow">PERSONAL KNOWLEDGE ENGINE</div>
          <h1>
            Your research.
            <br />
            <span>Within reach.</span>
          </h1>
          <p>
            Search what you’ve collected and ask questions with the original
            sources one click away.
          </p>
          <Link href="/" className="button button-primary">
            Explore the demo
          </Link>
        </section>
        <section className="landing-features" aria-label="Features">
          {features.map(([Icon, title, description]) => (
            <article key={title}>
              <Icon size={22} />
              <h2>{title}</h2>
              <p>{description}</p>
            </article>
          ))}
        </section>
        <section className="landing-demo">
          <h2>Try it with a sample research library</h2>
          <p>Open the demo and ask what the Atlas research sprint found.</p>
          <Link href="/" className="button button-neutral">
            Open demo workspace
          </Link>
        </section>
      </main>
    </div>
  );
}
