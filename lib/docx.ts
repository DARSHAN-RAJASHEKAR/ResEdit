import PizZip from "pizzip";
import mammoth from "mammoth";
import { DOMParser, XMLSerializer, Node, Element, Document } from "@xmldom/xmldom";

function normalize(text: string): string {
  return text.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
}

function stripXml(text: string): string {
  return text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

/* ---------------------------------------------------------------- Checking an upload */

// A .docx is a zip file. These limits stop a small upload that unzips to gigabytes (a "zip bomb")
// from exhausting the server's memory. Real resumes, images included, are far below them.
const MAX_UNZIPPED_BYTES = 60 * 1024 * 1024;
const MAX_DOCUMENT_XML_BYTES = 15 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 2000;

type ZipEntry = { dir?: boolean; _data?: { uncompressedSize?: number } };

/** Returns a message for the user if the file isn't a Word document we can safely open, else null. */
export function checkDocx(buffer: Buffer): string | null {
  const unreadable = "This file couldn't be opened as a Word document. Open it in Word, save it as .docx and try again.";
  let zip: PizZip;
  try {
    zip = new PizZip(buffer);
  } catch {
    return unreadable;
  }
  const entries = Object.entries(zip.files as Record<string, ZipEntry>);
  if (entries.length > MAX_ZIP_ENTRIES) return unreadable;

  let total = 0;
  for (const [, entry] of entries) {
    const size = entry._data?.uncompressedSize;
    // Sizes come from the zip headers, before anything is unzipped.
    if (!entry.dir && typeof size !== "number") return unreadable;
    total += size ?? 0;
  }
  const doc = zip.files["word/document.xml"] as ZipEntry | undefined;
  if (!doc) return unreadable;
  if (total > MAX_UNZIPPED_BYTES || (doc._data?.uncompressedSize ?? 0) > MAX_DOCUMENT_XML_BYTES) {
    return "This document is too large to edit. Remove large images or extra pages and try again.";
  }
  return null;
}

/* ---------------------------------------------------------------- Reading text */

interface LinkInfo {
  shell: Element; // the w:hyperlink element without its runs (keeps r:id / w:anchor)
  rPr: Node | null; // the link's own run style (usually blue and underlined)
  text: string;
}

interface TextSegment {
  text: string;
  bold: boolean;
  link?: LinkInfo;
}

/** Splits "**bold** plain" into segments. A single * is kept as text. */
function parseSegments(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  const regex = /\*\*([\s\S]*?)\*\*|([\s\S]+?)(?=\*\*|$)/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    if (match[1]) segments.push({ text: match[1], bold: true });
    else if (match[2]) segments.push({ text: match[2], bold: false });
    if (match[0] === "") regex.lastIndex++;
  }
  return segments;
}

/**
 * The visible text of a paragraph or run. Tabs and line breaks become \t and \n, so a line like
 * "Analyst, Northgate⇥2021" doesn't read as "Northgate2021". Field codes (w:instrText) and deleted
 * tracked changes (w:delText) are hidden in Word, so they're skipped.
 */
function extractTextFromNode(node: Node): string {
  if (node.nodeType !== 1) return ""; // text outside w:t is only XML whitespace
  const el = node as Element;
  switch (el.tagName) {
    case "w:t":
      return el.textContent || "";
    case "w:tab":
    case "w:ptab":
      return "\t";
    case "w:br":
    case "w:cr":
      return "\n";
    case "w:instrText":
    case "w:delText":
    case "w:rPr":
    case "w:pPr":
      return "";
  }
  let text = "";
  for (let i = 0; i < el.childNodes.length; i++) text += extractTextFromNode(el.childNodes[i]);
  return text;
}

function insideHyperlink(el: Element): boolean {
  for (let p = el.parentNode; p; p = p.parentNode) {
    if ((p as Element).tagName === "w:hyperlink") return true;
    if ((p as Element).tagName === "w:p") return false;
  }
  return false;
}

/** The style for new text: the first ordinary run with text, so a leading link doesn't style the whole line. */
function baseRunProps(pNode: Element): Node | null {
  const runs = pNode.getElementsByTagName("w:r");
  let fallback: Element | null = null;
  for (let i = 0; i < runs.length; i++) {
    const run = runs[i];
    if (!fallback) fallback = run;
    if (!insideHyperlink(run) && extractTextFromNode(run).trim()) {
      const rPr = run.getElementsByTagName("w:rPr")[0];
      return rPr ? rPr.cloneNode(true) : null;
    }
  }
  const rPr = fallback?.getElementsByTagName("w:rPr")[0];
  return rPr ? rPr.cloneNode(true) : null;
}

function collectLinks(pNode: Element): LinkInfo[] {
  const links: LinkInfo[] = [];
  const nodes = pNode.getElementsByTagName("w:hyperlink");
  for (let i = 0; i < nodes.length; i++) {
    const h = nodes[i];
    const text = extractTextFromNode(h);
    if (!text.trim()) continue;
    const rPr = h.getElementsByTagName("w:r")[0]?.getElementsByTagName("w:rPr")[0];
    links.push({ shell: h.cloneNode(false) as Element, rPr: rPr ? rPr.cloneNode(true) : null, text });
  }
  return links;
}

/** Puts each link back around its text, if that text is still in the new line. */
function attachLinks(segments: TextSegment[], links: LinkInfo[]): TextSegment[] {
  let out = segments;
  for (const link of links) {
    const next: TextSegment[] = [];
    let placed = false;
    for (const seg of out) {
      const at = placed || seg.link ? -1 : seg.text.indexOf(link.text);
      if (at < 0) {
        next.push(seg);
        continue;
      }
      placed = true;
      if (at > 0) next.push({ ...seg, text: seg.text.slice(0, at) });
      next.push({ ...seg, text: link.text, link });
      const rest = seg.text.slice(at + link.text.length);
      if (rest) next.push({ ...seg, text: rest });
    }
    out = next;
  }
  return out;
}

/** One w:r for a segment, with tabs and line breaks as Word elements. */
function makeRun(doc: Document, segment: TextSegment, baseRPr: Node | null): Element {
  const rNode = doc.createElement("w:r");
  const style = segment.link?.rPr ?? baseRPr;
  const rPrNode = style ? (style.cloneNode(true) as Element) : segment.bold ? doc.createElement("w:rPr") : null;

  if (rPrNode) {
    const toRemove: Element[] = [];
    for (let i = 0; i < rPrNode.childNodes.length; i++) {
      const child = rPrNode.childNodes[i] as Element;
      if (child.tagName === "w:b" || child.tagName === "w:bCs") toRemove.push(child);
    }
    toRemove.forEach((c) => rPrNode.removeChild(c));
    if (segment.bold) {
      rPrNode.appendChild(doc.createElement("w:b"));
      rPrNode.appendChild(doc.createElement("w:bCs"));
    }
    rNode.appendChild(rPrNode);
  }

  for (const part of segment.text.split(/(\t|\n)/)) {
    if (part === "\t") rNode.appendChild(doc.createElement("w:tab"));
    else if (part === "\n") rNode.appendChild(doc.createElement("w:br"));
    else if (part) {
      const tNode = doc.createElement("w:t");
      if (/^\s|\s$/.test(part)) tNode.setAttribute("xml:space", "preserve");
      tNode.appendChild(doc.createTextNode(part));
      rNode.appendChild(tNode);
    }
  }
  return rNode;
}

function appendSegments(doc: Document, parent: Element, segments: TextSegment[], baseRPr: Node | null) {
  for (const segment of segments) {
    const run = makeRun(doc, segment, baseRPr);
    if (segment.link) {
      const h = segment.link.shell.cloneNode(false) as Element;
      h.appendChild(run);
      parent.appendChild(h);
    } else {
      parent.appendChild(run);
    }
  }
}

function isRunBold(runEl: Element): boolean {
  const rPrs = runEl.getElementsByTagName("w:rPr");
  if (rPrs.length === 0) return false;
  const rPr = rPrs[0];

  let hasBoldTag = false;
  let isExplicitlyOff = false;

  for (let i = 0; i < rPr.childNodes.length; i++) {
    const child = rPr.childNodes[i] as Element;
    if (child.tagName === "w:b") {
      hasBoldTag = true;
      const val = child.getAttribute("w:val");
      if (val === "false" || val === "0") {
        isExplicitlyOff = true;
      }
    }
  }
  return hasBoldTag && !isExplicitlyOff;
}

export function extractDocxParagraphs(buffer: Buffer): {
  plain: string[];
  annotated: string[];
} {
  const zip = new PizZip(buffer);
  const xml = zip.files["word/document.xml"].asText();

  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, "text/xml");

  const plain: string[] = [];
  const annotated: string[] = [];

  const paragraphs = doc.getElementsByTagName("w:p");
  for (let i = 0; i < paragraphs.length; i++) {
    const p = paragraphs[i];
    const plainText = extractTextFromNode(p);
    if (!plainText.trim()) continue;

    plain.push(plainText);

    let annotatedText = "";
    const runs = p.getElementsByTagName("w:r");
    for (let j = 0; j < runs.length; j++) {
      const run = runs[j];
      const bold = isRunBold(run);
      const runText = extractTextFromNode(run);
      annotatedText += bold && runText.trim() ? `**${runText}**` : runText;
    }
    annotated.push(annotatedText);
  }

  return { plain, annotated };
}

export async function docxToHtml(buffer: Buffer): Promise<string> {
  const result = await mammoth.convertToHtml({ buffer });
  return result.value;
}

/* ---------------------------------------------------------------- Editing */

/** Replaces a paragraph's text, keeping its paragraph style, its base run style and its links. */
function rebuildParagraphNode(doc: Document, pNode: Element, newText: string): Element {
  const pPr = pNode.getElementsByTagName("w:pPr")[0]?.cloneNode(true) ?? null;
  const baseRPr = baseRunProps(pNode);
  const links = collectLinks(pNode);

  while (pNode.firstChild) pNode.removeChild(pNode.firstChild);
  if (pPr) pNode.appendChild(pPr);

  appendSegments(doc, pNode, attachLinks(parseSegments(newText), links), baseRPr);
  return pNode;
}

/** A new paragraph styled like the one it follows (list style, spacing, indent, font). */
function createParagraphNode(doc: Document, anchorNode: Element, text: string): Element {
  const newP = doc.createElement("w:p");
  const pPr = anchorNode.getElementsByTagName("w:pPr")[0];
  if (pPr) newP.appendChild(pPr.cloneNode(true));
  appendSegments(doc, newP, parseSegments(text), baseRunProps(anchorNode));
  return newP;
}

// A partial match shorter than this ("Python", "Excel") could sit in many lines, so it isn't used.
const MIN_PARTIAL_MATCH = 12;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * The one paragraph an edit points at: a paragraph whose whole text matches, or else the only
 * paragraph that contains a long enough piece of it. Returns null when it's missing or ambiguous,
 * so an edit is never applied to the wrong line.
 */
function findParagraph(doc: Document, normOriginal: string): { node: Element; exact: boolean } | null {
  if (!normOriginal) return null;
  const paragraphs = doc.getElementsByTagName("w:p");
  const partial: Element[] = [];
  for (let i = 0; i < paragraphs.length; i++) {
    const node = paragraphs[i];
    const normText = normalize(extractTextFromNode(node));
    if (normText === normOriginal) return { node, exact: true };
    if (normOriginal.length >= MIN_PARTIAL_MATCH && normText.includes(normOriginal)) partial.push(node);
  }
  return partial.length === 1 ? { node: partial[0], exact: false } : null;
}

export function applyEdit(
  buffer: Buffer,
  original: string,
  replacement: string,
  operation: "replace" | "insert_after" = "replace"
): { buffer: Buffer; applied: boolean } {
  const zip = new PizZip(buffer);
  const xml = zip.files["word/document.xml"].asText();
  const doc = new DOMParser().parseFromString(xml, "text/xml");

  const cleanedOriginal = stripXml(original).replace(/\*\*/g, "");
  const match = findParagraph(doc, normalize(cleanedOriginal));
  if (!match) return { buffer, applied: false };

  const pNode = match.node;
  if (operation === "insert_after") {
    if (!replacement.trim()) return { buffer, applied: false };
    pNode.parentNode?.insertBefore(createParagraphNode(doc, pNode, replacement), pNode.nextSibling);
  } else {
    let newText = replacement;
    if (!match.exact) {
      // Replace only the matched piece; the gaps may be spaces, tabs or line breaks in the file.
      const text = extractTextFromNode(pNode);
      const pattern = new RegExp(cleanedOriginal.trim().split(/\s+/).map(escapeRegExp).join("\\s+"));
      newText = text.replace(pattern, () => replacement.replace(/\*\*/g, ""));
      if (newText === text) return { buffer, applied: false };
    }
    if (newText.replace(/\*\*/g, "").trim() === "") {
      pNode.parentNode?.removeChild(pNode);
    } else {
      rebuildParagraphNode(doc, pNode, newText);
    }
  }

  zip.file("word/document.xml", new XMLSerializer().serializeToString(doc));
  return { buffer: Buffer.from(zip.generate({ type: "nodebuffer" })), applied: true };
}
