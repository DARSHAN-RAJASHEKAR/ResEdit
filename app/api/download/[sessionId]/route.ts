import { NextRequest, NextResponse } from "next/server";
import { getSession, isSessionId, b64ToBuffer } from "@/lib/store";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { sessionId } = await params;
  const session = isSessionId(sessionId) ? await getSession(sessionId) : null;

  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const buffer = b64ToBuffer(session.currentBufferB64);

  return new NextResponse(buffer as unknown as BodyInit, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": 'attachment; filename="resume-edited.docx"',
      // A personal document: never keep a copy in a browser or CDN cache.
      "Cache-Control": "private, no-store, max-age=0",
    },
  });
}
