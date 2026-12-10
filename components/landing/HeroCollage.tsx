"use client";

import { useEffect, useState } from "react";
import { Check, CornerDownRight, Download, FileText, SendHorizontal, X } from "lucide-react";

const SET_MS = 2800;

/** A short run of grey bars standing in for resume lines that are not part of the example. */
function Bars({ widths }: { widths: number[] }) {
  return (
    <div className="rl-paper__bars" aria-hidden="true">
      {widths.map((w, i) => (
        <i key={i} style={{ width: `${w}%` }} />
      ))}
    </div>
  );
}

function PaperHead() {
  return (
    <div className="rl-paper__head" aria-hidden="true">
      <i style={{ width: "54%" }} />
      <i style={{ width: "38%" }} />
    </div>
  );
}

/* The chat box under every set. */
function ChatInput() {
  return (
    <div className="rl-piece rl-input" style={{ left: "52%", width: "44%", bottom: "4%" }}>
      <span>Ask for another change</span>
      <SendHorizontal aria-hidden="true" />
    </div>
  );
}

function EditActions() {
  return (
    <div className="rl-edit__actions">
      <span className="rl-edit__btn rl-edit__btn--yes">
        <Check aria-hidden="true" /> Accept
      </span>
      <span className="rl-edit__btn">
        <X aria-hidden="true" /> Reject
      </span>
    </div>
  );
}

/* Set one: a rewrite of the summary, shown as the editor shows it. */
function SetRewrite() {
  return (
    <>
      <div className="rl-piece rl-paper" style={{ left: "4%", top: "4%", width: "44%", height: "92%" }}>
        <PaperHead />
        <p className="rl-paper__h">Summary</p>
        <p className="rl-paper__p rl-mark">
          Results-driven professional with over eight years of experience in a wide range of data and reporting roles.
        </p>
        <p className="rl-paper__h">Experience</p>
        <p className="rl-paper__p">Analytics lead, 2021 to now</p>
        <Bars widths={[92, 84, 88, 60]} />
        <p className="rl-paper__p">Reporting analyst, 2017 to 2021</p>
        <Bars widths={[90, 78, 64]} />
        <p className="rl-paper__h">Education</p>
        <Bars widths={[74, 50]} />
        <p className="rl-paper__h">Skills</p>
        <Bars widths={[80, 66]} />
      </div>
      <div className="rl-piece rl-bubble" style={{ left: "52%", top: "6%", width: "44%" }}>
        Make my summary shorter and lead with analytics
      </div>
      <div className="rl-piece rl-edit" style={{ left: "52%", top: "20%", width: "44%" }}>
        <span className="rl-edit__label">Summary</span>
        <p className="rl-edit__old">
          Results-driven professional with over eight years of experience in a wide range of data and reporting roles.
        </p>
        <p className="rl-edit__new">Data analyst with 8 years of reporting work for retail and finance teams.</p>
        <p className="rl-edit__why">
          <CornerDownRight aria-hidden="true" /> Shorter, and it opens with the role.
        </p>
        <EditActions />
      </div>
      <ChatInput />
    </>
  );
}

/* Set two: a new bullet inserted after an existing one. */
function SetInsert() {
  return (
    <>
      <div className="rl-piece rl-paper" style={{ left: "4%", top: "4%", width: "44%", height: "92%" }}>
        <PaperHead />
        <p className="rl-paper__h">Experience</p>
        <p className="rl-paper__p">Analytics lead, 2021 to now</p>
        <p className="rl-paper__p rl-paper__li">Built weekly sales dashboards for 40 store managers.</p>
        <p className="rl-paper__p rl-paper__li rl-mark rl-mark--new">
          Moved 120 scheduled reports to BigQuery, cutting refresh time from 6 hours to 40 minutes.
        </p>
        <Bars widths={[90, 72]} />
        <p className="rl-paper__p">Reporting analyst, 2017 to 2021</p>
        <Bars widths={[90, 78, 84, 64]} />
        <p className="rl-paper__h">Education</p>
        <Bars widths={[76, 52]} />
        <p className="rl-paper__h">Skills</p>
        <Bars widths={[80, 62]} />
      </div>
      <div className="rl-piece rl-bubble" style={{ left: "52%", top: "6%", width: "44%" }}>
        Add a bullet about moving our reports to BigQuery
      </div>
      <div className="rl-piece rl-edit" style={{ left: "52%", top: "20%", width: "44%" }}>
        <span className="rl-edit__label">Experience</span>
        <p className="rl-edit__after">Insert after: Built weekly sales dashboards for 40 store managers.</p>
        <p className="rl-edit__new">
          Moved 120 scheduled reports to BigQuery, cutting refresh time from 6 hours to 40 minutes.
        </p>
        <p className="rl-edit__why">
          <CornerDownRight aria-hidden="true" /> Adds a measurable result to your current role.
        </p>
        <EditActions />
      </div>
      <ChatInput />
    </>
  );
}

/* Set three: a review answer and the edited file ready to download. */
function SetReview() {
  return (
    <>
      <div className="rl-piece rl-paper" style={{ left: "4%", top: "4%", width: "44%", height: "70%" }}>
        <PaperHead />
        <p className="rl-paper__h">Summary</p>
        <p className="rl-paper__p">Data analyst with 8 years of reporting work for retail and finance teams.</p>
        <p className="rl-paper__h">Experience</p>
        <p className="rl-paper__p">Analytics lead, 2021 to now</p>
        <Bars widths={[92, 84, 88, 70]} />
        <p className="rl-paper__p">Reporting analyst, 2017 to 2021</p>
        <Bars widths={[88, 74]} />
      </div>
      <div className="rl-piece rl-file" style={{ left: "4%", top: "78%", width: "44%" }}>
        <FileText aria-hidden="true" />
        <span>resume.docx</span>
        <span className="rl-file__dl">
          <Download aria-hidden="true" /> Download
        </span>
      </div>
      <div className="rl-piece rl-bubble" style={{ left: "52%", top: "6%", width: "44%" }}>
        Review my resume for a product analyst role
      </div>
      <div className="rl-piece rl-edit rl-answer" style={{ left: "52%", top: "20%", width: "44%" }}>
        <span className="rl-edit__label">Review</span>
        <p>Three changes would help for a product analyst role:</p>
        <ol>
          <li>Name the products your dashboards supported.</li>
          <li>Add one A/B test you ran and what it changed.</li>
          <li>Move SQL and Python to the top of your skills.</li>
        </ol>
      </div>
      <ChatInput />
    </>
  );
}

const SETS = [SetRewrite, SetInsert, SetReview];

export default function HeroCollage() {
  const [on, setOn] = useState(0);
  const [paused, setPaused] = useState(false);
  const [canLoop, setCanLoop] = useState(false);

  useEffect(() => {
    // A phone and reduced motion hold set one.
    const still = window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 639px)");
    const update = () => setCanLoop(!still.matches);
    update();
    still.addEventListener("change", update);
    return () => still.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!canLoop || paused) return;
    const t = window.setInterval(() => setOn((i) => (i + 1) % SETS.length), SET_MS);
    return () => window.clearInterval(t);
  }, [canLoop, paused]);

  useEffect(() => {
    if (!canLoop) setOn(0);
  }, [canLoop]);

  return (
    <div
      className="rl-collage"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className="rl-collage__stage"
        role="img"
        aria-label="ResEdit AI examples: a shorter summary, a new bullet point and a review, each shown as an edit with Accept and Reject"
      >
        {SETS.map((Set, i) => (
          <div key={i} className={`rl-collage__set${i === on ? " is-on" : ""}`} aria-hidden="true">
            <Set />
          </div>
        ))}
      </div>
    </div>
  );
}
