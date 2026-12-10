import { NextRequest, NextResponse } from "next/server";
import { getSession, isSessionId, updateSession, bufferToB64, b64ToBuffer } from "@/lib/store";
import { applyEdit, docxToHtml, extractDocxParagraphs } from "@/lib/docx";
import type { ProposedEdit } from "@/lib/ai";

/** Accepts only edits shaped like the ones /api/propose returns. */
function readEdits(value: unknown): ProposedEdit[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const edits: ProposedEdit[] = [];
  for (const e of value) {
    if (
      !e || typeof e !== "object" ||
      typeof e.id !== "string" ||
      typeof e.original !== "string" ||
      typeof e.replacement !== "string" ||
      (e.operation !== undefined && e.operation !== "replace" && e.operation !== "insert_after")
    ) {
      return null;
    }
    edits.push({
      id: e.id,
      section: typeof e.section === "string" ? e.section : "",
      operation: e.operation ?? "replace",
      original: e.original,
      replacement: e.replacement,
      reason: typeof e.reason === "string" ? e.reason : "",
    });
  }
  return edits;
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const sessionId: unknown = body?.sessionId;
  const edits = readEdits(body?.edits);

  if (!edits) {
    return NextResponse.json({ error: "These edits couldn't be read. Ask again." }, { status: 400 });
  }
  if (!isSessionId(sessionId)) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const session = await getSession(sessionId);
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  try {
    let currentBuffer = b64ToBuffer(session.currentBufferB64);
    const results: { id: string; applied: boolean }[] = [];

    for (const edit of edits) {
      const { buffer, applied } = applyEdit(currentBuffer, edit.original, edit.replacement, edit.operation);
      if (applied) currentBuffer = buffer;
      results.push({ id: edit.id, applied });
    }

    const { plain, annotated } = extractDocxParagraphs(currentBuffer);
    const htmlPreview = await docxToHtml(currentBuffer);

    const appliedEdits = edits.filter((e) => results.find((r) => r.id === e.id && r.applied));

    const historyEntry =
      appliedEdits.length > 0
        ? `User accepted ${appliedEdits.length} change(s): ${appliedEdits
          .map((e) => `In "${e.section}": changed "${e.original.replace(/\*\*/g, "")}" to "${e.replacement.replace(/\*\*/g, "")}"`)
          .join("; ")}`
        : "User accepted changes but none could be matched in the document.";

    await updateSession(sessionId, {
      currentBufferB64: bufferToB64(currentBuffer),
      htmlPreview,
      paragraphs: plain,
      annotatedParagraphs: annotated,
      history: [...session.history, { role: "assistant", content: historyEntry }],
    });

    return NextResponse.json({ htmlPreview, results });
  } catch (e) {
    console.error("apply: failed", e);
    return NextResponse.json({ error: "The edit couldn't be applied. Try again." }, { status: 500 });
  }
}
