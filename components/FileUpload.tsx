"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Clock,
  Download,
  FileCheck,
  FileText,
  Loader2,
  SendHorizontal,
  UploadCloud,
  UserX,
  X,
} from "lucide-react";
import HeroCollage from "@/components/landing/HeroCollage";
import WordHighlight from "@/components/landing/WordHighlight";
import { useDocxUpload } from "@/components/landing/useDocxUpload";
import "@/components/landing/landing.css";

interface Props {
  onUploaded: (sessionId: string, htmlPreview: string) => void;
}

const ACTION = "Upload your resume";
const ACCEPT = ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const FAQ = [
  {
    q: "Which files can I upload?",
    a: "Word .docx files up to 4 MB. PDF and older .doc files aren't supported yet: open them in Word or Google Docs and save them as .docx first.",
  },
  {
    q: "Where does my resume go?",
    a: "It's kept in a temporary session while you edit and deleted automatically 2 hours after your last change. Its text is sent to Claude Sonnet 4.6 through OpenRouter to write the edits. We use Google Analytics and Microsoft Clarity to see how the site is used; the text of your resume and chat is hidden from them.",
  },
  {
    q: "Will my formatting change?",
    a: "Only the lines you accept change. An edited line keeps the font and style of the paragraph it replaces, and the rest of the document stays as it was.",
  },
  {
    q: "Can I undo an edit?",
    a: "Not yet. Every edit waits for you to accept or reject it, so read the new line before you accept. Your original file on your computer is never changed.",
  },
  {
    q: "Do I need an account?",
    a: "No. Upload your file and start editing. When you're done, download the .docx and give it any file name you like.",
  },
];

function UploadButton({
  busy,
  onClick,
  size = "md",
  className = "",
}: {
  busy: boolean;
  onClick: () => void;
  size?: "md" | "lg";
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`rl-btn rl-btn--primary${size === "lg" ? " rl-btn--lg" : ""} ${className}`}
      onClick={onClick}
      disabled={busy}
      aria-busy={busy}
    >
      {busy ? (
        <>
          <Loader2 className="rl-spin" aria-hidden="true" /> Reading your resume…
        </>
      ) : (
        ACTION
      )}
    </button>
  );
}

/** Scrolls to a section on the page without putting #section in the address. */
function goToSection(e: React.MouseEvent<HTMLAnchorElement>, id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  e.preventDefault();
  if (window.location.hash) {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  // Keyboard and screen-reader users continue from the section they jumped to.
  target.focus({ preventScroll: true });
}

export default function FileUpload({ onUploaded }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const heroCtaRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [showBar, setShowBar] = useState(false);
  // Where the upload started, so its progress and errors show beside that button.
  const [origin, setOrigin] = useState<"hero" | "close">("hero");
  const { status, error, fileName, upload } = useDocxUpload(onUploaded);
  const busy = status === "uploading";

  // The landing page sits on a dark ground; the editor keeps its light one.
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.backgroundColor;
    root.style.backgroundColor = "#000";
    return () => {
      root.style.backgroundColor = prev;
    };
  }, []);

  // An old link or bookmark to /#top: show the plain address.
  useEffect(() => {
    if (window.location.hash === "#top") {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, []);

  // Drop a .docx anywhere on the page.
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const file = e.dataTransfer?.files[0];
      if (file) {
        setOrigin("hero");
        upload(file);
      }
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, [upload]);

  // The phone's action bar appears once the hero's button has scrolled away.
  useEffect(() => {
    const el = heroCtaRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setShowBar(!entry.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  function pick(where: "hero" | "close" = "hero") {
    if (busy) return;
    setOrigin(where);
    inputRef.current?.click();
  }

  // An upload started from the nav, the phone bar or a drop reports in the hero: bring it into view.
  useEffect(() => {
    if (origin === "hero" && (status === "error" || status === "uploading")) {
      heroCtaRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [status, origin]);

  const statusBlock = (
    <div className="rl-status" aria-live="polite">
      {busy && <p className="rl-status__busy">Uploading {fileName}</p>}
      {status === "error" && (
        <p className="rl-status__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );

  return (
    <div className="rl" data-dragging={dragging || undefined}>
      <a href="#main" onClick={(e) => goToSection(e, "main")} className="rl-skip">
        Skip to content
      </a>

      <header className="rl-nav">
        <div className="rl-wrap rl-nav__row">
          <a
            href="/"
            className="rl-logo"
            aria-label="ResEdit AI, back to top"
            onClick={(e) => {
              // Scroll to the top and clear any #section from the address.
              e.preventDefault();
              if (window.location.hash) {
                window.history.replaceState(null, "", window.location.pathname + window.location.search);
              }
              const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
              window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
            }}
          >
            <span className="rl-logo__mark" aria-hidden="true">
              <FileText />
            </span>
            ResEdit AI
          </a>
          <nav className="rl-nav__links" aria-label="Page">
            <a href="#how" onClick={(e) => goToSection(e, "how")}>How it works</a>
            <a href="#faq" onClick={(e) => goToSection(e, "faq")}>Questions</a>
          </nav>
          <UploadButton busy={busy} onClick={() => pick()} className="rl-nav__cta" />
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        {/* 1. Hero: the upload */}
        <section className="rl-hero" aria-labelledby="hero-h">
          <div className="rl-wrap rl-hero__grid">
            <div className="rl-hero__text rl-enter">
              <h1 id="hero-h">AI editor for resumes</h1>
              <p className="rl-hero__tagline">Tailor your resume before you apply.</p>
              <p className="rl-hero__lead">
                Upload your .docx, ask for changes in plain English and accept each edit before it&apos;s applied.
                Files are deleted after 2 hours.
              </p>
            </div>

            <div className="rl-hero__visual rl-enter rl-enter--2">
              <HeroCollage />
            </div>

            <div ref={heroCtaRef} className="rl-hero__cta rl-enter rl-enter--3">
              <UploadButton busy={busy} onClick={() => pick()} size="lg" />
              <p className="rl-hero__note">
                <UploadCloud aria-hidden="true" />
                <span>
                  <span className="rl-note--drop">Or drop a .docx anywhere on this page.</span>
                  <span className="rl-note--touch">Word .docx files only.</span>
                </span>
              </p>
              {origin === "hero" && statusBlock}
            </div>
          </div>
        </section>

        {/* 2. How it works */}
        <section id="how" tabIndex={-1} className="rl-section" aria-labelledby="how-h">
          <div className="rl-wrap">
            <h2 id="how-h">Three steps from upload to download</h2>
            <p className="rl-section__lead">
              You work on the resume you already have. ResEdit AI never rewrites the whole file at once.
            </p>
            <ol className="rl-steps">
              <li className="rl-card">
                <div className="rl-card__ui" data-visual aria-hidden="true">
                  <div className="rl-ui-file">
                    <FileText />
                    <span>
                      <b>resume.docx</b>
                      <small>182 KB</small>
                    </span>
                    <Check className="rl-ui-ok" />
                  </div>
                </div>
                <span className="rl-card__n">1</span>
                <h3>Upload your .docx</h3>
                <p>Drop in your current resume. ResEdit AI reads every section and shows it as a page preview.</p>
              </li>
              <li className="rl-card">
                <div className="rl-card__ui" data-visual aria-hidden="true">
                  <div className="rl-ui-input">
                    <span>Make my summary two lines</span>
                    <SendHorizontal />
                  </div>
                </div>
                <span className="rl-card__n">2</span>
                <h3>Ask for a change</h3>
                <p>Type what you want in plain English, or ask for a review. Each edit comes with its reason.</p>
              </li>
              <li className="rl-card">
                <div className="rl-card__ui" data-visual aria-hidden="true">
                  <div className="rl-ui-actions">
                    <span className="rl-edit__btn rl-edit__btn--yes">
                      <Check /> Accept
                    </span>
                    <span className="rl-edit__btn">
                      <X /> Reject
                    </span>
                    <span className="rl-edit__btn rl-edit__btn--dl">
                      <Download /> Download
                    </span>
                  </div>
                </div>
                <span className="rl-card__n">3</span>
                <h3>Accept edits and download</h3>
                <p>Accept or reject each edit, then download a Word file with the changes in place.</p>
              </li>
            </ol>
          </div>
        </section>

        {/* 3. The statement (the page's moment) */}
        <section className="rl-section rl-statement" data-moment="word-highlight" aria-label="How edits are applied">
          <div className="rl-wrap rl-statement__grid">
            <WordHighlight
              parts={[
                { text: "Every edit shows the old line, the new line and the reason for the change." },
                { text: "Nothing in your file changes until you accept it.", strong: true },
              ]}
            />
            <div className="rl-states" data-visual aria-hidden="true">
              <div className="rl-state rl-state--done">
                <span className="rl-state__head">
                  Summary <em><Check /> Applied</em>
                </span>
                <p className="rl-edit__new">Data analyst with 8 years of reporting work for retail and finance teams.</p>
              </div>
              <div className="rl-state rl-state--off">
                <span className="rl-state__head">
                  Skills <em><X /> Discarded</em>
                </span>
                <p className="rl-edit__new">Expert in all Microsoft Office applications.</p>
              </div>
              <div className="rl-state">
                <span className="rl-state__head">
                  Experience <em>Waiting for you</em>
                </span>
                <p className="rl-edit__old">Helped with month-end reports.</p>
                <p className="rl-edit__new">Prepared month-end reports for 12 regional finance leads.</p>
                <div className="rl-edit__actions">
                  <span className="rl-edit__btn rl-edit__btn--yes"><Check /> Accept</span>
                  <span className="rl-edit__btn"><X /> Reject</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Questions */}
        <section id="faq" tabIndex={-1} className="rl-section rl-section--surface" aria-labelledby="faq-h">
          <div className="rl-wrap rl-faq">
            <div>
              <h2 id="faq-h">Questions about files and privacy</h2>
              <ul className="rl-facts">
                <li><Clock aria-hidden="true" /> Sessions are deleted after 2 hours</li>
                <li><FileCheck aria-hidden="true" /> The file on your computer is never changed</li>
                <li><UserX aria-hidden="true" /> No account or email needed</li>
              </ul>
            </div>
            <div className="rl-faq__list">
              {FAQ.map((item, i) => (
                <details key={item.q} className="rl-faq__item" open={i < 2}>
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* 5. The close and the footer */}
      <footer className="rl-closing">
        <div className="rl-wrap rl-closing__wrap">
          <div className="rl-closing__close">
            <h2>Start with the .docx you already have</h2>
            <p className="rl-section__lead">Edits in minutes, deleted after 2 hours.</p>
            <UploadButton busy={busy} onClick={() => pick("close")} size="lg" />
            {origin === "close" && statusBlock}
          </div>
          <div className="rl-closing__foot">
            <nav className="rl-closing__links" aria-label="Footer">
              <a href="#how" onClick={(e) => goToSection(e, "how")}>How it works</a>
              <a href="#faq" onClick={(e) => goToSection(e, "faq")}>Questions</a>
            </nav>
            <p className="rl-closing__legal">
              © {new Date().getFullYear()} ResEdit AI · Built using{" "}
              <a href="https://claude.com/product/claude-code" target="_blank" rel="noopener noreferrer">
                Claude Code
              </a>
              {" "}· Sessions stored with{" "}
              <a href="https://upstash.com" target="_blank" rel="noopener noreferrer">
                Upstash
              </a>
              {" "}· Hosted on{" "}
              <a href="https://vercel.com" target="_blank" rel="noopener noreferrer">
                Vercel
              </a>
            </p>
          </div>
        </div>
      </footer>

      {/* Phone action bar */}
      <div className={`rl-actionbar${showBar ? " is-on" : ""}`} inert={!showBar}>
        <UploadButton busy={busy} onClick={() => pick()} className="rl-actionbar__btn" />
      </div>

      {/* Drop overlay */}
      <div className="rl-drop" aria-hidden="true">
        <div className="rl-drop__box">
          <UploadCloud />
          <p>Drop your .docx to upload it</p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="rl-sr"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) upload(file);
          e.target.value = "";
        }}
      />
    </div>
  );
}
