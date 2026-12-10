"use client";

import { AlertTriangle, Clock, Download, FileText, Info, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import WordPreview, { type Highlight, type PreviewMode } from "@/components/WordPreview";

interface Props {
  html: string;
  sessionId: string;
  docVersion?: number;
  highlight?: Highlight | null;
  onHome: () => void;
  hasChanges?: boolean;
  expired?: boolean;
  minutesLeft?: number;
  onExpired?: () => void;
  isMobileExpanded?: boolean;
  onMinimizeChat?: () => void;
}

const WARN_MINUTES = 10;

/** A file name that every system accepts: no path or reserved characters, no doubled .docx. */
function cleanFileName(name: string): string {
  const cleaned = name
    .replace(/\.docx$/i, "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  return cleaned || "resume-edited";
}

export default function DocumentPreview({
  html,
  sessionId,
  docVersion = 0,
  highlight = null,
  onHome,
  hasChanges = false,
  expired = false,
  minutesLeft = 120,
  onExpired,
  isMobileExpanded = false,
  onMinimizeChat,
}: Props) {
  const [showBanner, setShowBanner] = useState(true);
  const [fileName, setFileName] = useState("resume-edited");
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [showHomeModal, setShowHomeModal] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [previewMode, setPreviewMode] = useState<PreviewMode>("loading");

  const expiringSoon = !expired && minutesLeft <= WARN_MINUTES;

  // Esc closes whichever dialog is open.
  useEffect(() => {
    if (!showDownloadModal && !showHomeModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowDownloadModal(false);
        setShowHomeModal(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showDownloadModal, showHomeModal]);

  function openDownload() {
    onMinimizeChat?.();
    setDownloadError("");
    setShowHomeModal(false);
    setShowDownloadModal(true);
  }

  function requestHome() {
    // Nothing to lose: no accepted edits, or the session is already gone.
    if (!hasChanges || expired) {
      onHome();
      return;
    }
    setShowHomeModal(true);
  }

  /*
    The file is fetched and saved under the name the user typed. A plain link would be saved as
    "resume-edited.docx": the server's Content-Disposition name wins over the link's download name.
  */
  async function saveFile() {
    setDownloading(true);
    setDownloadError("");
    try {
      const res = await fetch(`/api/download/${sessionId}`);
      if (res.status === 404) {
        setShowDownloadModal(false);
        onExpired?.();
        return;
      }
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${cleanFileName(fileName)}.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      setShowDownloadModal(false);
    } catch {
      setDownloadError("The download didn't start. Check your connection and try again.");
    } finally {
      setDownloading(false);
    }
  }

  const btnPrimary =
    "inline-flex items-center justify-center gap-2 rounded-[10px] bg-rs-accent text-rs-accent-ink font-medium transition hover:-translate-y-px hover:brightness-105 active:translate-y-0 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none";
  const btnQuiet =
    "inline-flex items-center justify-center gap-2 rounded-[10px] bg-white/[0.08] text-rs-ink font-medium transition hover:bg-white/[0.14] active:scale-[0.98]";

  return (
    <div className="flex flex-col h-full bg-rs-bg text-rs-ink relative">
      {/* Top Bar */}
      <div className="flex items-center justify-between h-14 md:h-[72px] px-3 md:px-6 border-b border-rs-line z-10">
        <div className="flex items-center gap-3 md:gap-4 min-w-0">
          <button
            onClick={requestHome}
            className="flex items-center gap-2.5 rounded-lg -ml-1 px-1 py-1 hover:bg-white/[0.06] transition-colors"
            title="Upload another resume"
            aria-label="ResEdit AI home: upload another resume"
          >
            <span className="w-[30px] h-[30px] rounded-lg bg-rs-accent text-rs-accent-ink flex items-center justify-center">
              <FileText className="w-[17px] h-[17px]" />
            </span>
            <span className="text-[17px] font-medium tracking-tight">ResEdit AI</span>
          </button>
          <div className="hidden md:block w-px h-5 bg-rs-line" />
          <span className="hidden md:inline text-sm text-rs-muted">Preview</span>
        </div>
        <button
          onClick={openDownload}
          disabled={expired}
          className={`${btnPrimary} h-9 md:h-11 px-3 md:px-5 text-sm`}
          aria-label="Download"
        >
          <Download className="w-4 h-4" />
          <span className="hidden sm:inline">Download</span>
        </button>
      </div>

      {/* Session ended */}
      {expired && (
        <div className="bg-[rgb(255_96_80/0.1)] border-b border-rs-old/25 px-4 md:px-6 py-3 flex flex-wrap items-center gap-3 relative z-10" role="alert">
          <AlertTriangle className="w-5 h-5 text-rs-old shrink-0" />
          <div className="flex-1 min-w-[200px]">
            <p className="text-sm text-rs-ink font-medium">Your session has ended</p>
            <p className="text-xs text-rs-muted mt-0.5">
              Files are deleted after 2 hours without changes, so these edits can no longer be downloaded. Upload your
              resume again to keep editing.
            </p>
          </div>
          <button onClick={onHome} className={`${btnPrimary} h-9 px-4 text-sm`}>
            Upload again
          </button>
        </div>
      )}

      {/* Session ending soon */}
      {expiringSoon && (
        <div className="bg-amber-400/10 border-b border-amber-400/25 px-4 md:px-6 py-3 flex flex-wrap items-center gap-3 relative z-10" role="status">
          <Clock className="w-5 h-5 text-amber-300 shrink-0" />
          <p className="flex-1 min-w-[200px] text-sm text-amber-100">
            Your session ends in {minutesLeft} minute{minutesLeft === 1 ? "" : "s"} without changes. Download your resume
            to keep your edits.
          </p>
          <button onClick={openDownload} className={`${btnPrimary} h-9 px-4 text-sm`}>
            Download now
          </button>
        </div>
      )}

      {/* What the preview shows — hidden on mobile when chat is open */}
      {showBanner && !expired && !expiringSoon && previewMode !== "loading" && (
        <div className={`bg-rs-surface border-b border-rs-line px-4 md:px-6 py-3 items-start gap-3 relative z-10 ${isMobileExpanded ? "hidden md:flex" : "flex"}`}>
          <Info className="w-[18px] h-[18px] text-rs-accent shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-medium">
              {previewMode === "word" ? "Word layout preview" : "Simplified preview"}
            </p>
            <p className="text-xs text-rs-muted mt-0.5">
              {previewMode === "word"
                ? "This is your file as Word lays it out. Fonts that aren't installed on this device may look slightly different."
                : "This preview shows the text only. Your downloaded file keeps its original layout and fonts."}
            </p>
          </div>
          <button
            onClick={() => setShowBanner(false)}
            className="text-rs-muted hover:text-rs-ink p-1"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Canvas Area: the white page on the dark ground */}
      <div className="flex-1 overflow-y-auto py-6 md:py-10 px-2 md:px-6 bg-[#0a0a0a]">
        <WordPreview
          sessionId={sessionId}
          version={docVersion}
          fallbackHtml={html}
          highlight={highlight}
          onExpired={onExpired}
          onModeChange={setPreviewMode}
        />
      </div>

      {/* Download Modal */}
      {showDownloadModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={(e) => e.target === e.currentTarget && setShowDownloadModal(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="download-title"
            className="bg-rs-surface2 border border-rs-line rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
            onSubmit={(e) => {
              e.preventDefault();
              saveFile();
            }}
          >
            <div className="px-6 pt-6">
              <h3 id="download-title" className="text-lg font-medium tracking-tight">Download your resume</h3>
              <p className="text-sm text-rs-muted mt-1">Choose a name for the Word file.</p>
            </div>
            <div className="px-6 py-5">
              <label htmlFor="download-name" className="sr-only">File name</label>
              <div className="flex items-center bg-rs-bg border border-rs-line rounded-xl px-3 focus-within:border-rs-accent/60 transition-colors">
                <input
                  id="download-name"
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  placeholder="resume-edited"
                  autoFocus
                  className="w-full bg-transparent py-3 text-sm text-rs-ink placeholder:text-rs-muted/70 focus:outline-none"
                />
                <span className="text-sm text-rs-muted select-none whitespace-nowrap ml-2">.docx</span>
              </div>
              {downloadError && (
                <p className="mt-3 text-sm text-rs-old" role="alert">{downloadError}</p>
              )}
            </div>
            <div className="px-6 pb-6 flex items-center justify-end gap-2">
              <button type="button" onClick={() => setShowDownloadModal(false)} className={`${btnQuiet} h-10 px-4 text-sm`}>
                Cancel
              </button>
              <button type="submit" disabled={downloading} className={`${btnPrimary} h-10 px-5 text-sm`}>
                {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                Download
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Start over confirmation */}
      {showHomeModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={(e) => e.target === e.currentTarget && setShowHomeModal(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="home-title"
            aria-describedby="home-desc"
            className="bg-rs-surface2 border border-rs-line rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
          >
            <div className="px-6 pt-6">
              <h3 id="home-title" className="text-lg font-medium tracking-tight">Start over with another resume?</h3>
              <p id="home-desc" className="text-sm text-rs-muted mt-2">
                Your accepted edits are only in this session. Download your resume first if you want to keep them.
              </p>
            </div>
            <div className="px-6 py-6 flex flex-wrap items-center justify-end gap-2">
              <button onClick={() => setShowHomeModal(false)} className={`${btnQuiet} h-10 px-4 text-sm`}>
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowHomeModal(false);
                  onHome();
                }}
                className="inline-flex items-center h-10 px-4 text-sm font-medium text-rs-old rounded-[10px] hover:bg-[rgb(255_96_80/0.12)] transition-colors"
              >
                Start over
              </button>
              <button autoFocus onClick={openDownload} className={`${btnPrimary} h-10 px-5 text-sm`}>
                <Download className="w-4 h-4" /> Download first
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
