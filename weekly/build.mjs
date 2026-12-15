/* Build one week's competition pack into printable pages.
 *
 *   node weekly/build.mjs <week>        e.g. 2026-12-16
 *
 * Reads   weekly/<week>/pack.json   (written by the Wednesday routine, see WEEKLY.md)
 * Writes  weekly/<week>/problems.html   problems + trick sheet, for the girls
 *         weekly/<week>/solutions.html  answers and step-by-step working, for Dad
 *         weekly/current.json           this week's problems (no answers) for the kids' app
 *         weekly/index.json             every week, newest first, for the parent page
 * The GitHub Action then prints both .html files to PDF with headless Chrome.
 */
import { readFile, writeFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const week = process.argv[2];
if (!/^\d{4}-\d{2}-\d{2}$/.test(week || "")) { console.error("usage: node weekly/build.mjs YYYY-MM-DD"); process.exit(1); }
const dir = path.join("weekly", week);
const pack = JSON.parse(await readFile(path.join(dir, "pack.json"), "utf8"));

/* ---- checks: a wrong pack is worse than a late one ---- */
const errs = [];
if (!Array.isArray(pack.problems) || pack.problems.length !== 15) errs.push("needs exactly 15 problems");
(pack.problems || []).forEach((p, i) => {
  if (p.n !== i + 1) errs.push(`problem ${i + 1}: n should be ${i + 1}`);
  if (!p.q || !String(p.answer ?? "").trim()) errs.push(`problem ${i + 1}: needs q and answer`);
  if (!Array.isArray(p.steps) || p.steps.length < 2) errs.push(`problem ${i + 1}: needs at least 2 solution steps`);
  if (p.choices && !p.choices.some((c) => c.startsWith(String(p.answer).trim() + ")") || c === p.answer))
    errs.push(`problem ${i + 1}: answer "${p.answer}" is not one of its choices`);
});
const t = pack.trick || {};
if (!t.name || !t.idea || !Array.isArray(t.examples) || !Array.isArray(t.practice) || t.practice.length < 8)
  errs.push("trick needs name, idea, examples and at least 8 practice questions");
if (errs.length) { console.error("pack.json problems:\n - " + errs.join("\n - ")); process.exit(1); }

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
/* allow a little markup the routine may use: **bold** and line breaks */
const fmt = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
const nice = new Date(week + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

const CSS = `
@page { size: Letter; margin: 14mm 14mm 16mm; }
* { box-sizing: border-box; }
body { font-family: "Helvetica Neue", Arial, sans-serif; color: #1B2A4A; font-size: 12.5pt; line-height: 1.45; margin: 0; }
h1 { font-size: 20pt; margin: 0; color: #1F3A68; }
h2 { font-size: 14pt; margin: 18px 0 8px; color: #1F3A68; border-bottom: 2px solid #9FE2C6; padding-bottom: 3px; }
.top { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #1F3A68; padding-bottom: 8px; margin-bottom: 10px; }
.sub { color: #5C6782; font-size: 10.5pt; }
.name { font-size: 11pt; white-space: nowrap; }
.how { background: #DDF5EA; border-radius: 8px; padding: 8px 12px; font-size: 10.5pt; margin-bottom: 8px; }
.tier { display: inline-block; font-size: 9pt; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: #0F5C43; background: #DDF5EA; border-radius: 99px; padding: 1px 9px; margin: 10px 0 2px; }
.p { break-inside: avoid; padding: 9px 0 0; border-top: 1px solid #E4DED0; margin-top: 6px; }
.p .n { font-weight: 700; color: #1F3A68; margin-right: 6px; }
.p .topic { float: right; font-size: 9pt; color: #5C6782; margin-left: 12px; }
.ch { display: grid; grid-template-columns: repeat(5, auto); gap: 2px 18px; margin: 5px 0 0 22px; justify-content: start; }
.fig { margin: 6px 0 0 22px; }
.work { height: 62px; border: 1px dashed #C9C2B0; border-radius: 6px; margin: 7px 0 0 22px; position: relative; }
.work span { position: absolute; right: 8px; bottom: 5px; font-size: 9pt; color: #8A8F9E; }
.trick { break-before: page; }
.idea { font-size: 13pt; background: #E5EBF4; border-radius: 8px; padding: 10px 14px; }
.ex { break-inside: avoid; border-left: 4px solid #9FE2C6; padding: 4px 12px; margin: 8px 0; }
.prac { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px 24px; margin-top: 8px; }
.prac div { border-bottom: 1px solid #C9C2B0; padding: 6px 0; }
.sol { break-inside: avoid; border-top: 1px solid #E4DED0; padding: 8px 0; }
.sol ol { margin: 4px 0 0 0; padding-left: 22px; }
.ans { font-weight: 700; color: #0F5C43; }
.foot { margin-top: 14px; font-size: 9pt; color: #8A8F9E; text-align: center; }
`;
const head = (title) => `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>`;

/* ---- problems + trick sheet ---- */
let html = head(`Weekly challenge - ${nice}`) +
  `<div class="top"><div><h1>🏆 Weekly Math Challenge</h1><div class="sub">${esc(pack.level || "Grade 4")} · week of ${nice} · ${esc(pack.focus || "")}</div></div>` +
  `<div class="name">Name ______________ &nbsp; Date ________</div></div>` +
  `<div class="how">Aim for about <b>${pack.minutes || 60} minutes</b>. Show your working in the box under each problem. ` +
  `Draw a picture, try small numbers, look for a pattern. If you are stuck, write what you tried and move on. ` +
  `When you finish, photograph every page and send it from <b>🏆 Weekly challenge</b> in your app.</div>`;
let lastTier = "";
for (const p of pack.problems) {
  if (p.tier && p.tier !== lastTier) { html += `<div class="tier">${esc(p.tier)}</div>`; lastTier = p.tier; }
  html += `<div class="p"><span class="topic">${esc(p.topic || "")}</span><span class="n">${p.n}.</span>${fmt(p.q)}` +
    (p.figure ? `<div class="fig">${p.figure}</div>` : "") +
    (p.choices ? `<div class="ch">${p.choices.map((c) => `<span>${esc(c)}</span>`).join("")}</div>` : "") +
    `<div class="work"><span>answer: ________</span></div></div>`;
}
html += `<div class="trick"><div class="top"><div><h1>⚡ Trick of the week</h1><div class="sub">${esc(t.name)}</div></div>` +
  `<div class="name">Name ______________</div></div>` +
  `<div class="idea">${fmt(t.idea)}</div>` +
  (t.why ? `<h2>Why it works</h2><p>${fmt(t.why)}</p>` : "") +
  `<h2>Watch it work</h2>` + t.examples.map((e) =>
    `<div class="ex"><b>${fmt(e.q)}</b><ol>${(e.steps || []).map((s) => `<li>${fmt(s)}</li>`).join("")}</ol>` +
    (e.answer ? `<div class="ans">= ${esc(e.answer)}</div>` : "") + `</div>`).join("") +
  `<h2>Your turn - in your head, then write the answer</h2><div class="prac">` +
  t.practice.map((q, i) => `<div><b>${i + 1}.</b> ${fmt(q.q)} = </div>`).join("") + `</div>` +
  `<div class="foot">Daily Drills · weekly challenge ${esc(week)}</div></div></body></html>`;
await writeFile(path.join(dir, "problems.html"), html);

/* ---- solutions for Dad ---- */
let sol = head(`Solutions - ${nice}`) +
  `<div class="top"><div><h1>Solutions · Weekly Math Challenge</h1><div class="sub">week of ${nice} · for Dad</div></div></div>` +
  (pack.notes ? `<div class="how">${fmt(pack.notes)}</div>` : "");
for (const p of pack.problems) {
  sol += `<div class="sol"><span class="n"><b>${p.n}.</b></span> ${fmt(p.q)}` +
    (p.choices ? `<div class="ch">${p.choices.map((c) => `<span>${esc(c)}</span>`).join("")}</div>` : "") +
    `<div>Answer: <span class="ans">${esc(p.answer)}</span> <span class="sub">· ${esc(p.topic || "")} · ${esc(p.tier || "")}</span></div>` +
    `<ol>${p.steps.map((s) => `<li>${fmt(s)}</li>`).join("")}</ol>` +
    (p.hint ? `<div class="sub">If she is stuck, ask: ${fmt(p.hint)}</div>` : "") + `</div>`;
}
sol += `<h2>Trick of the week: ${esc(t.name)} - answers</h2><div class="prac">` +
  t.practice.map((q, i) => `<div><b>${i + 1}.</b> ${fmt(q.q)} = <span class="ans">${esc(q.answer)}</span></div>`).join("") +
  `</div><div class="foot">Daily Drills · weekly challenge ${esc(week)}</div></body></html>`;
await writeFile(path.join(dir, "solutions.html"), sol);

/* ---- what the apps read ---- */
const base = "weekly/" + week + "/";
await writeFile("weekly/current.json", JSON.stringify({
  week, title: "Week of " + nice, focus: pack.focus || "", minutes: pack.minutes || 60,
  problems: pack.problems.map((p) => ({ n: p.n, topic: p.topic || "", q: p.q, choices: p.choices || null })),
  trick: t.name, pdf: base + "problems.pdf", solutions: base + "solutions.pdf"
}, null, 1));
const weeks = (await readdir("weekly", { withFileTypes: true }))
  .filter((d) => d.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(d.name) && existsSync(path.join("weekly", d.name, "pack.json")))
  .map((d) => d.name).sort().reverse();
const index = [];
for (const w of weeks) {
  const pk = JSON.parse(await readFile(path.join("weekly", w, "pack.json"), "utf8"));
  index.push({ week: w, focus: pk.focus || "", trick: (pk.trick || {}).name || "",
    topics: [...new Set((pk.problems || []).map((p) => p.topic))],
    pdf: "weekly/" + w + "/problems.pdf", solutions: "weekly/" + w + "/solutions.pdf" });
}
await writeFile("weekly/index.json", JSON.stringify(index, null, 1));
console.log(`built ${dir}: problems.html, solutions.html; current.json -> ${week}`);
