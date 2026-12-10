import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { checkDocx, docxToHtml, extractDocxParagraphs } from "@/lib/docx";
import { setSession, bufferToB64 } from "@/lib/store";

const DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
// Vercel rejects bodies over 4.5 MB before this runs; this covers other hosts and local runs.
const MAX_UPLOAD_BYTES = 4.5 * 1024 * 1024;

function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

export async function POST(req: NextRequest) {
  let file: FormDataEntryValue | null;
  try {
    file = (await req.formData()).get("file");
  } catch {
    return fail("The upload didn't arrive. Choose your .docx and try again.");
  }

  if (!(file instanceof File)) return fail("Choose a .docx file to upload.");
  if (!file.name.toLowerCase().endsWith(".docx") && file.type !== DOCX_TYPE) {
    return fail("Please upload a .docx file");
  }
  if (file.size === 0) return fail("This file is empty. Choose another .docx.");
  if (file.size > MAX_UPLOAD_BYTES) {
    return fail("This file is over the upload limit. Remove large images from it and try again.", 413);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const problem = checkDocx(buffer);
  if (problem) return fail(problem);

  let parsed: { plain: string[]; annotated: string[] };
  let htmlPreview: string;
  try {
    parsed = extractDocxParagraphs(buffer);
    htmlPreview = await docxToHtml(buffer);
  } catch {
    return fail("This file couldn't be read. Open it in Word, save it as .docx and try again.");
  }

  const sessionId = randomUUID();
  try {
    await setSession(sessionId, {
      currentBufferB64: bufferToB64(buffer),
      htmlPreview,
      paragraphs: parsed.plain,
      annotatedParagraphs: parsed.annotated,
      history: [],
    });
  } catch (e) {
    console.error("upload: couldn't save session", e);
    return fail("The server couldn't open your resume right now. Try again in a minute.", 503);
  }

  return NextResponse.json({ sessionId, htmlPreview });
}
