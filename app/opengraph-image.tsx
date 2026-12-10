import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/site";

// The picture shown when the link is shared (LinkedIn, WhatsApp, X, Slack…).
export const alt = "ResEdit AI: AI editor for resumes";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#000",
          color: "#fff",
          padding: "72px 80px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 14,
              background: "#93f1f7",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* lucide FileText, as in the favicon */}
            <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
              <path d="M14 2v4a2 2 0 0 0 2 2h4" />
              <path d="M10 9H8" />
              <path d="M16 13H8" />
              <path d="M16 17H8" />
            </svg>
          </div>
          <div style={{ fontSize: 40, fontWeight: 600 }}>{SITE_NAME}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 96, fontWeight: 700, letterSpacing: -3, lineHeight: 1 }}>AI editor for resumes</div>
          <div style={{ fontSize: 40, color: "#93f1f7" }}>Tailor your resume before you apply.</div>
        </div>

        <div style={{ display: "flex", gap: 16, fontSize: 28, color: "#a3a3a3" }}>
          <span>Upload a .docx</span>
          <span>·</span>
          <span>Ask in plain English</span>
          <span>·</span>
          <span>Accept each edit</span>
        </div>
      </div>
    ),
    size
  );
}
