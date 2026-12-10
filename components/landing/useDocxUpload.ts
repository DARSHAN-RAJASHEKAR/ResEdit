"use client";

import { useCallback, useState } from "react";
import { readJson } from "@/lib/http";

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // Vercel rejects request bodies over 4.5 MB

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

type Status = "idle" | "uploading" | "error";

/** Checks the file in the browser before it is sent, so the common mistakes get a plain answer. */
function validate(file: File): string | null {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf")) {
    return "PDF files aren't supported. Save your resume as a .docx in Word or Google Docs, then upload it.";
  }
  if (name.endsWith(".doc")) {
    return "Older .doc files aren't supported. Open it in Word and save it as .docx, then upload it.";
  }
  if (!name.endsWith(".docx") && file.type !== DOCX_MIME) {
    return "Choose a Word file that ends in .docx.";
  }
  if (file.size === 0) return "This file is empty. Choose another .docx.";
  if (file.size > MAX_UPLOAD_BYTES) {
    return "This file is over 4 MB. Remove large images from it and try again.";
  }
  return null;
}

function messageFor(status: number, serverError?: string): string {
  if (serverError) return serverError;
  if (status === 413) return "This file is over the upload limit. Remove large images from it and try again.";
  if (status >= 500) return "The server couldn't open your resume right now. Try again in a minute.";
  return "The upload didn't finish. Try again.";
}

export function useDocxUpload(onUploaded: (sessionId: string, htmlPreview: string) => void) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");

  const upload = useCallback(
    async (file: File) => {
      const problem = validate(file);
      setFileName(file.name);
      if (problem) {
        setError(problem);
        setStatus("error");
        return;
      }
      setError("");
      setStatus("uploading");
      try {
        const form = new FormData();
        form.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: form });
        const data = await readJson<{ sessionId: string; htmlPreview: string }>(res);
        if (!res.ok || !data.sessionId) {
          throw new Error(messageFor(res.status, data.error));
        }
        onUploaded(data.sessionId, data.htmlPreview ?? "");
      } catch (e) {
        const offline = e instanceof TypeError;
        setError(
          offline
            ? "Couldn't reach ResEdit AI. Check your connection and try again."
            : e instanceof Error
              ? e.message
              : "The upload didn't finish. Try again."
        );
        setStatus("error");
      }
    },
    [onUploaded]
  );

  return { status, error, fileName, upload };
}
