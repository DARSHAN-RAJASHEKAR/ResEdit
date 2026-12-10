// Public facts about the site, used by the page metadata, robots.txt, sitemap.xml and share image.
// Set NEXT_PUBLIC_SITE_URL if the site moves to its own domain.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://res-edit.vercel.app").replace(/\/$/, "");
export const SITE_NAME = "ResEdit AI";
export const SITE_TITLE = "ResEdit AI - For resume edits";
export const SITE_DESCRIPTION =
  "ResEdit AI is an AI editor for resumes. Upload your Word resume, ask for changes in plain English and accept each edit before it's applied. Files are deleted after 2 hours.";
