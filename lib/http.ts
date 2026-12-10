/**
 * Reads a fetch response as JSON without assuming it is JSON. An empty or non-JSON body (a crashed
 * route, a proxy error page) returns {} instead of throwing "Unexpected end of JSON input".
 */
export async function readJson<T extends object = Record<string, unknown>>(res: Response): Promise<Partial<T> & { error?: string }> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

/** The server deletes a session 2 hours after its last change (lib/store.ts SESSION_TTL). */
export const SESSION_MS = 2 * 60 * 60 * 1000;

/** A 404 from the session routes means the session is gone. */
export function isSessionGone(res: Response, data: { error?: string }): boolean {
  return res.status === 404 || data.error === "Session not found";
}

/** Where a session's chat is kept in sessionStorage, so it survives a refresh. */
export function chatStoreKey(sessionId: string) {
  return `resedit:chat:${sessionId}`;
}
