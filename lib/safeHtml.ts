// Cleans HTML made from an uploaded Word file before it's put on the page. Browser only.
//
// mammoth escapes the file's text, but it copies link targets from the file as they are, so a
// crafted .docx could carry a `javascript:` link. This keeps only the tags and attributes a resume
// preview needs, and only links and images that can't run code.

const ALLOWED_TAGS = new Set([
  "p", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "strong", "b", "em", "i", "u", "s",
  "sub", "sup", "br", "a", "img", "table", "thead", "tbody", "tr", "td", "th", "span", "div",
]);

// Removed along with everything inside them.
const DROP_TAGS = new Set(["script", "style", "iframe", "object", "embed", "svg", "math", "template", "noscript", "link", "meta", "form"]);

const SAFE_LINK = /^(https?:|mailto:|tel:|#)/i;
const SAFE_IMAGE = /^data:image\/(png|jpe?g|gif|webp|bmp);base64,/i;

/** Removes a link target that could run code (javascript:, data:, vbscript: …). */
export function safeLinkTarget(a: HTMLAnchorElement): void {
  const href = (a.getAttribute("href") ?? "").trim();
  if (!href || !SAFE_LINK.test(href)) {
    a.removeAttribute("href");
    return;
  }
  if (!href.startsWith("#")) {
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener noreferrer nofollow");
  }
}

function clean(node: Element): void {
  for (const child of Array.from(node.children)) {
    const tag = child.tagName.toLowerCase();
    if (DROP_TAGS.has(tag)) {
      child.remove();
      continue;
    }
    if (!ALLOWED_TAGS.has(tag)) {
      // Keep the text, lose the element.
      clean(child);
      child.replaceWith(...Array.from(child.childNodes));
      continue;
    }
    for (const attr of Array.from(child.attributes)) {
      const name = attr.name.toLowerCase();
      const keep =
        (tag === "a" && (name === "href" || name === "id")) ||
        (tag === "img" && (name === "src" || name === "alt")) ||
        ((tag === "td" || tag === "th") && (name === "colspan" || name === "rowspan"));
      if (!keep) child.removeAttribute(attr.name);
    }
    if (tag === "a") safeLinkTarget(child as HTMLAnchorElement);
    if (tag === "img" && !SAFE_IMAGE.test(child.getAttribute("src") ?? "")) {
      child.remove();
      continue;
    }
    clean(child);
  }
}

export function sanitizeResumeHtml(html: string): string {
  if (typeof window === "undefined" || !html) return "";
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  clean(doc.body);
  return doc.body.innerHTML;
}
