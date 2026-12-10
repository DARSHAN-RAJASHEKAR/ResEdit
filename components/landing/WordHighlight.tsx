"use client";

import { useEffect, useRef, useState } from "react";

type Part = { text: string; strong?: boolean };

/**
 * The page's one moment (taste skill: word-highlight). The statement rests at half ink and turns
 * to ink word by word as it crosses the middle of the screen; strong words turn to the accent.
 * It runs back on the way up. Reduced motion shows it in full ink.
 */
export default function WordHighlight({ parts }: { parts: Part[] }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const words = parts.flatMap((p) =>
    p.text
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => ({ w, strong: !!p.strong }))
  );
  const [lit, setLit] = useState(words.length);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLit(words.length);
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const start = vh * 0.85;
      const end = vh * 0.45;
      const t = Math.min(1, Math.max(0, (start - r.top) / Math.max(1, start - end + r.height)));
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      setLit(atEnd ? words.length : Math.round(t * words.length));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [words.length]);

  return (
    <p ref={ref} className="rl-wh">
      {words.map(({ w, strong }, i) => (
        <span key={i} className={`rl-wh__w${strong ? " rl-wh__w--strong" : ""}${i < lit ? " is-on" : ""}`}>
          {w}{" "}
        </span>
      ))}
    </p>
  );
}
