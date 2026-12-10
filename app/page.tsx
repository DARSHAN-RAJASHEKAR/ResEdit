"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Highlight } from "@/components/WordPreview";
import dynamic from "next/dynamic";
import { Sparkles } from "lucide-react";
import { SESSION_MS, chatStoreKey } from "@/lib/http";
import FileUpload from "@/components/FileUpload";

// The landing page is rendered on the server so search engines and link previews can read it.
// The editor needs the browser (sessionStorage, the Word renderer), so it loads there only.
const DocumentPreview = dynamic(() => import("@/components/DocumentPreview"), { ssr: false });
const ChatPanel = dynamic(() => import("@/components/ChatPanel"), { ssr: false });

// Kept in sessionStorage: it survives a refresh and is cleared when the tab closes.
const STORE_KEY = "resedit:session";

interface Saved {
  sessionId: string;
  htmlPreview: string;
  lastActive: number;
  hasChanges: boolean;
}

function readSaved(): Saved | null {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Saved;
    if (!saved.sessionId || Date.now() - saved.lastActive > SESSION_MS) {
      sessionStorage.removeItem(STORE_KEY);
      return null;
    }
    return saved;
  } catch {
    return null;
  }
}

export default function Home() {
  const [ready, setReady] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [htmlPreview, setHtmlPreview] = useState<string>("");
  const [lastActive, setLastActive] = useState(0);
  const [hasChanges, setHasChanges] = useState(false);
  const [expired, setExpired] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [mobileExpanded, setMobileExpanded] = useState(true);
  // Goes up after each accepted edit, so the preview draws the file again and points at the change.
  const versionRef = useRef(0);
  const [docVersion, setDocVersion] = useState(0);
  const [highlight, setHighlight] = useState<Highlight | null>(null);

  // A refresh brings back the open session instead of the upload page.
  useEffect(() => {
    const saved = readSaved();
    if (saved) {
      setSessionId(saved.sessionId);
      setHtmlPreview(saved.htmlPreview);
      setLastActive(saved.lastActive);
      setHasChanges(saved.hasChanges);
    }
    setReady(true);
  }, []);

  // The script in layout.tsx hides the page while a saved session is restored; show it again
  // once the editor is on screen, so a refresh doesn't flash the landing page.
  useEffect(() => {
    if (ready) document.documentElement.removeAttribute("data-restoring");
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    try {
      if (sessionId) {
        const saved: Saved = { sessionId, htmlPreview, lastActive, hasChanges };
        sessionStorage.setItem(STORE_KEY, JSON.stringify(saved));
      } else {
        sessionStorage.removeItem(STORE_KEY);
      }
    } catch {
      // Storage full or blocked: the editor still works, it just won't survive a refresh.
    }
  }, [ready, sessionId, htmlPreview, lastActive, hasChanges]);

  // A clock for the expiry warning.
  useEffect(() => {
    if (!sessionId || expired) return;
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, [sessionId, expired]);

  const expiresAt = lastActive + SESSION_MS;
  useEffect(() => {
    if (sessionId && lastActive && now >= expiresAt) setExpired(true);
  }, [sessionId, lastActive, now, expiresAt]);

  function handleUploaded(id: string, html: string) {
    const t = Date.now();
    setSessionId(id);
    setHtmlPreview(html);
    setLastActive(t);
    setNow(t);
    setHasChanges(false);
    setExpired(false);
    setHighlight(null);
    setMobileExpanded(true);
  }

  const handleActivity = useCallback(() => {
    const t = Date.now();
    setLastActive(t);
    setNow(t);
  }, []);

  const handlePreviewUpdate = useCallback((html: string, changedTexts: string[] = []) => {
    setHtmlPreview(html);
    setHasChanges(true);
    versionRef.current += 1;
    setDocVersion(versionRef.current);
    setHighlight({ texts: changedTexts, version: versionRef.current });
  }, []);

  const handleExpired = useCallback(() => setExpired(true), []);

  function goHome() {
    if (sessionId) {
      try {
        sessionStorage.removeItem(chatStoreKey(sessionId));
      } catch {}
    }
    setSessionId(null);
    setHtmlPreview("");
    setHasChanges(false);
    setExpired(false);
  }

  if (!sessionId) {
    return <FileUpload onUploaded={handleUploaded} />;
  }

  return (
    // data-clarity-mask: the resume and chat hold personal details, so Clarity never records their text.
    <div className="flex h-screen overflow-hidden bg-rs-bg text-rs-ink" data-clarity-mask="true">
      {/* Document Preview — always behind on mobile, flex-1 on desktop */}
      <div className="flex-1 min-w-0 overflow-hidden">
        <DocumentPreview
          html={htmlPreview}
          sessionId={sessionId}
          docVersion={docVersion}
          highlight={highlight}
          onHome={goHome}
          hasChanges={hasChanges}
          expired={expired}
          minutesLeft={Math.max(0, Math.ceil((expiresAt - now) / 60_000))}
          onExpired={handleExpired}
          isMobileExpanded={mobileExpanded}
          onMinimizeChat={() => setMobileExpanded(false)}
        />
      </div>

      {/* Chat Panel — bottom sheet on mobile, sidebar on desktop */}
      <div
        className={`
          fixed bottom-0 left-0 right-0 z-50 overflow-hidden transition-[height] duration-300 ease-in-out
          rounded-t-2xl shadow-[0_-16px_40px_rgba(0,0,0,0.7)]
          md:relative md:w-[420px] md:shrink-0 md:h-full md:transition-none
          md:rounded-none md:shadow-none md:border-t-0
          ${mobileExpanded ? "h-[75vh] border-t border-rs-line" : "h-0"}
        `}
      >
        <ChatPanel
          sessionId={sessionId}
          expired={expired}
          onPreviewUpdate={handlePreviewUpdate}
          onActivity={handleActivity}
          onExpired={handleExpired}
          onToggleMobile={() => setMobileExpanded(false)}
        />
      </div>

      {/* Floating minimized box — mobile only, shown when chat is collapsed */}
      {!mobileExpanded && (
        <div
          className="md:hidden fixed bottom-5 right-5 z-50 flex items-center gap-2 bg-rs-surface2 border border-rs-line rounded-2xl pl-3 pr-4 py-2.5 shadow-2xl shadow-black cursor-pointer active:scale-95 transition-transform"
          onClick={() => setMobileExpanded(true)}
          role="button"
          tabIndex={0}
          aria-label="Open ResEdit AI chat"
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setMobileExpanded(true)}
        >
          <div className="w-7 h-7 rounded-lg bg-rs-accent text-rs-accent-ink flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <span className="text-sm font-medium text-rs-ink">ResEdit AI</span>
        </div>
      )}
    </div>
  );
}
