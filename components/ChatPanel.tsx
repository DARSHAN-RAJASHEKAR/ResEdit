"use client";

import { useState, useRef, useEffect } from "react";
import type { ProposedEdit } from "@/lib/ai";
import { Sparkles, Send, CheckCircle2, XCircle, CornerDownRight, Check, X, Loader2, Minus, AlertTriangle } from "lucide-react";
import { chatStoreKey, isSessionGone, readJson } from "@/lib/http";

function stripXml(text: string): string {
  if (!text.includes("<")) return text;
  const tMatches = [...text.matchAll(/<w:t(?:[^>]*)>([\s\S]*?)(?:<\/w:t>)/g)];
  if (tMatches.length > 0) return tMatches.map((m) => m[1]).join("").trim();
  return text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function renderBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[\s\S]*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

// "failed": accepted, but the text could not be found in the file, so nothing changed.
type EditStatus = "pending" | "accepted" | "rejected" | "failed";

interface Message {
  role: "user" | "ai";
  text?: string;
  edits?: ProposedEdit[];
  editStates?: Record<string, EditStatus>;
}

interface Props {
  sessionId: string;
  expired?: boolean;
  onPreviewUpdate: (html: string, changedTexts?: string[]) => void;
  onActivity?: () => void;
  onExpired?: () => void;
  onToggleMobile?: () => void;
}

const WELCOME: Message = {
  role: "ai",
  text: "Your resume is loaded. Tell me what to change, or ask me to review it.",
};

// Shown under the welcome message until the first request.
// `command` is what the AI receives; `label` is what the chip and the chat show.
const KEEP_FACTS = "Keep every fact, number, skill and date as it is, and don't add anything new.";
const STARTERS = [
  { label: "Review my resume", command: "Review my resume" },
  { label: "Shorten my summary", command: "Shorten my summary" },
  { label: "Fix grammar and spelling", command: "Fix grammar and spelling" },
  { label: "Make it sound more professional", command: `Make my resume sound more professional: replace casual or informal wording with a clear, formal workplace tone. ${KEEP_FACTS}` },
  { label: "Make my bullet points clearer", command: `Make my bullet points clearer and easier to scan. ${KEEP_FACTS}` },
];

const EXPIRED_TEXT =
  "Your session has ended: files are deleted after 2 hours without changes. Upload your resume again to keep editing.";

function loadMessages(sessionId: string): Message[] {
  try {
    const raw = sessionStorage.getItem(chatStoreKey(sessionId));
    if (raw) {
      const saved = JSON.parse(raw) as Message[];
      // The first message is always the welcome; show its current wording.
      if (Array.isArray(saved) && saved.length) return [WELCOME, ...saved.slice(1)];
    }
  } catch {}
  return [WELCOME];
}

export default function ChatPanel({
  sessionId,
  expired = false,
  onPreviewUpdate,
  onActivity,
  onExpired,
  onToggleMobile,
}: Props) {
  // The chat is kept for this tab, so a refresh doesn't lose it.
  const [messages, setMessages] = useState<Message[]>(() => loadMessages(sessionId));
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    try {
      sessionStorage.setItem(chatStoreKey(sessionId), JSON.stringify(messages));
    } catch {}
  }, [messages, sessionId]);

  function sessionEnded() {
    onExpired?.();
    setMessages((prev) =>
      prev[prev.length - 1]?.text === EXPIRED_TEXT ? prev : [...prev, { role: "ai", text: EXPIRED_TEXT }]
    );
  }

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [input]);

  function updateEditStates(msgIndex: number, updates: Record<string, EditStatus>) {
    setMessages((prev) =>
      prev.map((msg, i) =>
        i === msgIndex
          ? { ...msg, editStates: { ...msg.editStates, ...updates } }
          : msg
      )
    );
  }

  async function applyEdits(edits: ProposedEdit[], msgIndex: number) {
    setLoading(true);
    try {
      const res = await fetch("/api/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, edits }),
      });
      const data = await readJson<{ htmlPreview: string; results: { id: string; applied: boolean }[] }>(res);
      if (isSessionGone(res, data)) {
        sessionEnded();
        return;
      }
      if (!res.ok || !data.results) throw new Error(data.error || "The edit couldn't be applied. Try again.");
      onActivity?.();

      // Mark each edit by what the server really did, not by what was asked.
      const results = data.results;
      const states: Record<string, EditStatus> = {};
      edits.forEach((e) => {
        states[e.id] = results.find((r) => r.id === e.id)?.applied ? "accepted" : "failed";
      });
      updateEditStates(msgIndex, states);

      const appliedCount = results.filter((r) => r.applied).length;
      const skippedCount = results.length - appliedCount;
      if (appliedCount > 0 && data.htmlPreview !== undefined) {
        const changed = edits
          .filter((e) => states[e.id] === "accepted")
          .map((e) => stripXml(e.replacement).replace(/\*\*/g, ""));
        onPreviewUpdate(data.htmlPreview, changed);
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "ai",
          text: appliedCount > 0
            ? `Applied ${appliedCount} change${appliedCount > 1 ? "s" : ""}${skippedCount > 0 ? `. ${skippedCount} couldn't be applied because the text wasn't found in your file` : ""}. Preview updated.`
            : "Nothing changed: the text to replace wasn't found in your file. Try asking again in different words.",
        },
      ]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          role: "ai",
          text: `Error: ${e instanceof Error ? e.message : "Failed to apply edits"}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function acceptOne(edit: ProposedEdit, msgIndex: number) {
    await applyEdits([edit], msgIndex);
  }

  async function acceptAllPending(msg: Message, msgIndex: number) {
    const pending = (msg.edits ?? []).filter(
      (e) => (msg.editStates?.[e.id] ?? "pending") === "pending"
    );
    if (pending.length) await applyEdits(pending, msgIndex);
  }

  function rejectOne(editId: string, msgIndex: number) {
    updateEditStates(msgIndex, { [editId]: "rejected" });
  }

  function rejectAllPending(msg: Message, msgIndex: number) {
    const rejectedStates: Record<string, EditStatus> = {};
    (msg.edits ?? []).forEach((e) => {
      if ((msg.editStates?.[e.id] ?? "pending") === "pending") {
        rejectedStates[e.id] = "rejected";
      }
    });
    updateEditStates(msgIndex, rejectedStates);
    setMessages((prev) => [
      ...prev,
      { role: "ai", text: "Changes discarded. What else would you like to change?" },
    ]);
  }

  function sendCommand() {
    const command = input.trim();
    if (!command) return;
    setInput("");
    runCommand(command, { role: "user", text: command });
  }

  /** Sends a request to the AI. `shown` is how the request appears in the chat. */
  async function runCommand(command: string, shown: Message) {
    if (loading || expired) return;
    setMessages((prev) => [...prev, shown]);
    setLoading(true);

    try {
      const res = await fetch("/api/propose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, command }),
      });
      const data = await readJson<{ type: "answer" | "edits"; text: string; edits: ProposedEdit[] }>(res);
      if (isSessionGone(res, data)) {
        sessionEnded();
        return;
      }
      if (!res.ok || !data.type) throw new Error(data.error || "ResEdit AI couldn't answer that. Try again.");
      onActivity?.();

      if (data.type === "answer") {
        setMessages((prev) => [...prev, { role: "ai", text: data.text ?? "" }]);
      } else if (!data.edits || data.edits.length === 0) {
        setMessages((prev) => [...prev, { role: "ai", text: "No changes are needed for that request." }]);
      } else {
        const initialStates: Record<string, EditStatus> = {};
        const proposed = data.edits;
        proposed.forEach((e) => (initialStates[e.id] = "pending"));
        setMessages((prev) => [
          ...prev,
          {
            role: "ai",
            text: `I found ${proposed.length} change${proposed.length > 1 ? "s" : ""} to make. Review them below:`,
            edits: proposed,
            editStates: initialStates,
          },
        ]);
      }
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: `Error: ${e instanceof Error ? e.message : "Something went wrong"}` },
      ]);
    } finally {
      setLoading(false);
    }
  }

  const btnPrimary =
    "inline-flex items-center justify-center gap-2 rounded-[10px] bg-rs-accent text-rs-accent-ink font-medium transition hover:-translate-y-px hover:brightness-105 active:translate-y-0 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none";
  const btnQuiet =
    "inline-flex items-center justify-center gap-2 rounded-[10px] bg-white/[0.08] text-rs-ink font-medium transition hover:bg-white/[0.14] active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none";

  return (
    <div className="flex flex-col h-full bg-rs-surface text-rs-ink border-l border-rs-line relative">
      {/* Header */}
      <div className="px-5 py-4 border-b border-rs-line flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-rs-accent text-rs-accent-ink flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-medium tracking-tight">ResEdit AI</h2>
            <p className="text-xs text-rs-muted truncate">Ask for changes in plain English</p>
          </div>
        </div>
        {/* Minimize button — mobile only */}
        <button
          className="md:hidden w-8 h-8 shrink-0 flex items-center justify-center rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-rs-muted transition-colors"
          onClick={onToggleMobile}
          aria-label="Minimize chat"
        >
          <Minus className="w-4 h-4" />
        </button>
      </div>

      {/* Chat History */}
      <div className="flex-1 overflow-y-auto px-5 py-6 space-y-6">
        {messages.map((msg, i) => {
          const edits = msg.edits ?? [];
          const states = msg.editStates ?? {};
          const pendingEdits = edits.filter((e) => (states[e.id] ?? "pending") === "pending");
          const allResolved = edits.length > 0 && pendingEdits.length === 0;
          const isAI = msg.role === "ai";

          return (
            <div key={i} className={`flex flex-col ${isAI ? "items-start" : "items-end"}`}>
              {msg.text && (
                <div
                  className={`max-w-[88%] px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                    isAI
                      ? "bg-rs-surface2 border border-rs-line text-rs-ink rounded-2xl rounded-tl-md"
                      : "bg-rs-accent text-rs-accent-ink font-medium rounded-2xl rounded-br-md"
                  }`}
                >
                  {isAI ? renderBold(msg.text) : msg.text}
                </div>
              )}

              {/* Starter suggestions, until the first request */}
              {i === 0 && messages.length === 1 && !expired && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {STARTERS.map(({ label, command }) => (
                    <button
                      key={label}
                      onClick={() => runCommand(command, { role: "user", text: label })}
                      disabled={loading}
                      className="px-3.5 h-9 text-xs text-rs-ink border border-rs-line hover:border-rs-muted/60 hover:bg-white/[0.04] rounded-full transition-colors"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {/* Edits UI */}
              {edits.length > 0 && (
                <div className="mt-3 w-full space-y-3">
                  {edits.map((edit) => {
                    const status = states[edit.id] ?? "pending";
                    const isAccepted = status === "accepted";
                    const isRejected = status === "rejected";
                    const isFailed = status === "failed";
                    const isPending = status === "pending";

                    return (
                      <div
                        key={edit.id}
                        className={`rounded-2xl border bg-rs-surface2 p-4 space-y-3 transition-opacity duration-300 ${
                          isRejected ? "opacity-50" : ""
                        } ${isAccepted ? "border-rs-new/35" : isFailed ? "border-amber-400/40" : "border-rs-line"}`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-rs-muted font-medium">{edit.section}</span>
                          {isAccepted && <span className="flex items-center gap-1 text-rs-new font-medium"><CheckCircle2 className="w-3.5 h-3.5" /> Applied</span>}
                          {isRejected && <span className="flex items-center gap-1 text-rs-muted font-medium"><XCircle className="w-3.5 h-3.5" /> Discarded</span>}
                          {isFailed && <span className="flex items-center gap-1 text-amber-300 font-medium"><AlertTriangle className="w-3.5 h-3.5" /> Not applied</span>}
                        </div>

                        {edit.operation === "insert_after" ? (
                          <>
                            <p className="text-sm text-rs-muted bg-white/[0.05] px-3 py-2 rounded-lg">
                              <span className="block text-xs mb-0.5">Insert after</span>
                              {renderBold(stripXml(edit.original))}
                            </p>
                            <p className="text-sm text-rs-new bg-[rgb(120_230_120/0.13)] px-3 py-2 rounded-lg">
                              <span className="block text-xs mb-0.5 opacity-80">New line</span>
                              {renderBold(stripXml(edit.replacement))}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="text-sm text-rs-old bg-[rgb(255_96_80/0.12)] px-3 py-2 rounded-lg line-through decoration-rs-old/60">
                              {renderBold(stripXml(edit.original))}
                            </p>
                            <p className="text-sm text-rs-new bg-[rgb(120_230_120/0.13)] px-3 py-2 rounded-lg">
                              {renderBold(stripXml(edit.replacement))}
                            </p>
                          </>
                        )}
                        <div className="flex items-start gap-2 text-rs-muted">
                          <CornerDownRight className="w-4 h-4 shrink-0 mt-0.5" />
                          <p className="text-xs leading-snug">{edit.reason}</p>
                        </div>

                        {isFailed && (
                          <p className="text-xs text-amber-200 bg-amber-400/10 rounded-lg px-3 py-2">
                            This text wasn&apos;t found in your file, so nothing changed. Ask again in different words.
                          </p>
                        )}

                        {isPending && !expired && (
                          <div className="flex gap-2 pt-1">
                            <button
                              onClick={() => acceptOne(edit, i)}
                              disabled={loading}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 rounded-lg bg-white text-black text-xs font-medium transition hover:-translate-y-px active:translate-y-0 active:scale-[0.98] disabled:opacity-40"
                            >
                              <Check className="w-3.5 h-3.5" /> Accept
                            </button>
                            <button
                              onClick={() => rejectOne(edit.id, i)}
                              disabled={loading}
                              className={`${btnQuiet} flex-1 h-9 rounded-lg text-xs`}
                            >
                              <X className="w-3.5 h-3.5" /> Reject
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {!allResolved && pendingEdits.length > 1 && !expired && (
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => acceptAllPending(msg, i)}
                        disabled={loading}
                        className={`${btnPrimary} flex-1 h-10 text-sm`}
                      >
                        Accept all {pendingEdits.length}
                      </button>
                      <button
                        onClick={() => rejectAllPending(msg, i)}
                        disabled={loading}
                        className={`${btnQuiet} flex-1 h-10 text-sm`}
                      >
                        Reject all
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="flex">
            <div className="bg-rs-surface2 border border-rs-line px-4 py-3 rounded-2xl rounded-tl-md flex items-center gap-2" role="status">
              <Loader2 className="w-4 h-4 text-rs-accent animate-spin" />
              <span className="text-sm text-rs-muted">Reading your resume…</span>
            </div>
          </div>
        )}

        <div ref={bottomRef} className="h-2" />
      </div>

      {/* Input Area */}
      <div className="p-4 border-t border-rs-line">
        <div className="flex items-end gap-2 bg-rs-surface2 border border-rs-line rounded-2xl p-2 focus-within:border-rs-accent/60 transition-colors">
          <label htmlFor="chat-input" className="sr-only">Ask ResEdit AI for a change</label>
          <textarea
            id="chat-input"
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendCommand();
              }
            }}
            placeholder={expired ? "Session ended. Upload your resume again." : "Ask for a change, e.g. Shorten my summary"}
            rows={1}
            disabled={loading || expired}
            className="flex-1 resize-none bg-transparent px-3 py-2 text-sm text-rs-ink placeholder:text-rs-muted/70 focus:outline-none disabled:opacity-50 overflow-y-auto"
            style={{ minHeight: "40px", maxHeight: "192px" }}
          />
          <button
            onClick={sendCommand}
            disabled={loading || expired || !input.trim()}
            aria-label="Send"
            className={`${btnPrimary} w-10 h-10 shrink-0`}
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <p className="text-[11px] text-rs-muted/80 text-center mt-2.5">
          AI can make mistakes. Read each edit before you accept it.
        </p>
      </div>
    </div>
  );
}
