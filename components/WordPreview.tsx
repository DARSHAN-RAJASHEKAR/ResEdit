"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { safeLinkTarget, sanitizeResumeHtml } from "@/lib/safeHtml";

export interface Highlight {
  texts: string[];
  version: number;
}

export type PreviewMode = "loading" | "word" | "simple";

interface Props {
  sessionId: string;
  /** Goes up after every accepted edit: the file is fetched and drawn again. */
  version: number;
  /** The text-only preview from the server: shown until the Word layout is ready, and if it fails. */
  fallbackHtml: string;
  highlight: Highlight | null;
  onExpired?: () => void;
  onModeChange?: (mode: PreviewMode) => void;
}

const HIGHLIGHT_MS = 3500;

function normalise(text: string): string {
  return text.replace(/\*\*/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}

/** Finds the paragraphs that now hold the accepted text, highlights them and scrolls to the first. */
function highlightChanges(root: HTMLElement, texts: string[]) {
  const targets = texts.map(normalise).filter((t) => t.length > 3);
  if (!targets.length) return;
  const paragraphs = Array.from(root.querySelectorAll<HTMLElement>("p, li"));
  const found: HTMLElement[] = [];
  for (const target of targets) {
    const probe = target.slice(0, 80);
    const match = paragraphs.find((p) => {
      const text = normalise(p.textContent ?? "");
      return text.length > 0 && (text.includes(probe) || target.includes(text.slice(0, 80)));
    });
    if (match && !found.includes(match)) found.push(match);
  }
  if (!found.length) return;
  found.forEach((el) => {
    el.classList.remove("rs-changed");
    void el.offsetWidth; // restart the fade if the same line changes twice
    el.classList.add("rs-changed");
    window.setTimeout(() => el.classList.remove("rs-changed"), HIGHLIGHT_MS);
  });
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  found[0].scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
}

/** Scales the Word pages down to the space available, so a phone shows the whole page width. */
function fitToWidth(host: HTMLElement) {
  const wrapper = host.querySelector<HTMLElement>(".docx-wrapper");
  const page = wrapper?.querySelector<HTMLElement>("section.docx");
  if (!wrapper || !page) return;
  const available = host.clientWidth - 16;
  if (available <= 0) return; // still hidden: the resize observer fits it once it shows
  wrapper.style.zoom = "1";
  const natural = page.offsetWidth;
  if (natural > 0) wrapper.style.zoom = String(Math.min(1, available / natural));
}

export default function WordPreview({ sessionId, version, fallbackHtml, highlight, onExpired, onModeChange }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const simpleRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<PreviewMode>("loading");
  const [renderedVersion, setRenderedVersion] = useState(-1);
  const safeFallbackHtml = useMemo(() => sanitizeResumeHtml(fallbackHtml), [fallbackHtml]);

  useEffect(() => {
    onModeChange?.(mode);
  }, [mode, onModeChange]);

  // Fetch the current file and draw it in Word's layout.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/download/${sessionId}`);
        if (res.status === 404) {
          onExpired?.();
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        const { renderAsync } = await import("docx-preview");
        const next = document.createElement("div");
        await renderAsync(blob, next, next, {
          className: "docx",
          inWrapper: true,
          breakPages: true,
          ignoreLastRenderedPageBreak: true,
          renderHeaders: true,
          renderFooters: true,
          renderChanges: false,
          renderComments: false,
        });
        if (cancelled || !hostRef.current) return;
        // Links come from the uploaded file: drop any that could run code.
        next.querySelectorAll("a").forEach(safeLinkTarget);
        hostRef.current.replaceChildren(next);
        fitToWidth(hostRef.current);
        setMode("word");
        setRenderedVersion(version);
      } catch {
        if (!cancelled) {
          setMode("simple");
          setRenderedVersion(version);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionId, version, onExpired]);

  // Keep the pages fitted when the window or the chat panel changes size.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || mode !== "word") return;
    const ro = new ResizeObserver(() => fitToWidth(host));
    ro.observe(host);
    return () => ro.disconnect();
  }, [mode]);

  // Once the version that holds the accepted edit is on screen, point at it.
  useEffect(() => {
    if (!highlight || renderedVersion < highlight.version) return;
    const root = mode === "word" ? hostRef.current : simpleRef.current;
    if (!root) return;
    const t = window.setTimeout(() => highlightChanges(root, highlight.texts), 60);
    return () => window.clearTimeout(t);
  }, [highlight, renderedVersion, mode]);

  return (
    <>
      <style>{`
        .word-preview .docx-wrapper { background: transparent; padding: 0; gap: 24px; }
        .word-preview .docx-wrapper > section.docx {
          margin-bottom: 0;
          box-shadow: 0 1px 2px rgb(0 0 0 / 0.4), 0 24px 60px -20px rgb(0 0 0 / 0.9);
        }
        .rs-changed {
          background-color: #fef08a !important;
          box-shadow: 0 0 0 4px #fef08a;
          border-radius: 2px;
        }
        .word-preview p, .word-preview li, .resume-content p, .resume-content li {
          transition: background-color 1.2s ease, box-shadow 1.2s ease;
        }
        @media (prefers-reduced-motion: reduce) {
          .word-preview p, .word-preview li, .resume-content p, .resume-content li { transition: none; }
        }
      `}</style>

      <div ref={hostRef} className="word-preview" hidden={mode !== "word"} aria-label="Resume preview" />

      {mode !== "word" && (
        <div
          className={`w-[794px] max-w-full mx-auto bg-white text-slate-800 shadow-[0_24px_60px_-20px_rgb(0,0,0,0.9)] min-h-[1123px] p-6 md:p-[96px] transition-opacity ${
            mode === "loading" ? "opacity-60" : ""
          }`}
          aria-busy={mode === "loading"}
        >
          <style>{`
            .resume-content { color: #1e293b; font-family: Calibri, 'Gill Sans', 'Trebuchet MS', sans-serif; }
            .resume-content h1 { font-size: 1.75rem; font-weight: 800; margin-bottom: 0.5rem; letter-spacing: -0.025em; }
            .resume-content h2 { font-size: 1.15rem; font-weight: 700; margin-top: 1.25rem; margin-bottom: 0.5rem; border-bottom: 2px solid #e2e8f0; padding-bottom: 0.25rem; color: #0f172a; text-transform: uppercase; letter-spacing: 0.05em; }
            .resume-content h3 { font-size: 1rem; font-weight: 600; margin-top: 0.75rem; color: #334155; }
            .resume-content p { margin-bottom: 0.35rem; font-size: 0.95rem; line-height: 1.6; color: #475569; }
            .resume-content ul { list-style-type: none; padding-left: 0; margin-bottom: 0.5rem; }
            .resume-content ul li { position: relative; padding-left: 1.25rem; font-size: 0.95rem; line-height: 1.6; margin-bottom: 0.25rem; color: #475569; }
            .resume-content ul li::before { content: "•"; position: absolute; left: 0; color: #94a3b8; font-weight: bold; font-size: 1.2em; line-height: 1; top: 0.1em; }
            .resume-content strong { font-weight: 600; color: #0f172a; }
            .resume-content em { font-style: italic; color: #64748b; }
            .resume-content table { width: 100%; border-collapse: collapse; margin-bottom: 0.75rem; }
            .resume-content td, .resume-content th { padding: 4px 6px; font-size: 0.95rem; text-align: left; }
          `}</style>
          <div ref={simpleRef} className="resume-content" dangerouslySetInnerHTML={{ __html: safeFallbackHtml }} />
        </div>
      )}
    </>
  );
}
