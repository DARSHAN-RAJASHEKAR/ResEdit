import { NextRequest, NextResponse } from "next/server";
import { getSession, isSessionId, updateSession } from "@/lib/store";
import { processCommand } from "@/lib/ai";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const sessionId: unknown = body?.sessionId;
  const command: unknown = body?.command;

  if (typeof command !== "string" || !command.trim()) {
    return NextResponse.json({ error: "Type what you'd like to change." }, { status: 400 });
  }
  if (!isSessionId(sessionId)) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const session = await getSession(sessionId);
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  let response;
  try {
    const documentText = session.annotatedParagraphs.join("\n");
    response = await processCommand(documentText, command, session.history);
  } catch (e) {
    console.error("propose: AI request failed", e);
    return NextResponse.json({ error: "ResEdit AI couldn't answer that. Try again." }, { status: 502 });
  }

  // Summarise the AI response for history storage
  const assistantSummary =
    response.type === "answer"
      ? response.text
      : `Proposed ${response.edits.length} edit(s): ${response.edits.map((e) => e.reason).join("; ")}`;

  // Awaited: on Vercel the function can stop as soon as the response is sent.
  try {
    await updateSession(sessionId, {
      history: [
        ...session.history,
        { role: "user", content: command },
        { role: "assistant", content: assistantSummary },
      ],
    });
  } catch (e) {
    // The answer is still useful; the next request just won't remember this turn.
    console.error("propose: couldn't save history", e);
  }

  return NextResponse.json(response);
}
