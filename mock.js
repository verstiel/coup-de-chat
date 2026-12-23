/* Full mock: the three writing tasks on one 60-minute clock, or the three speaking tasks in order (12 minutes).
   Loaded before app.js and uses its helpers. Nothing is corrected until the end; leaving early keeps the answers. */
"use strict";

const MOCK_TASKS = { write: ["writing1", "writing2", "writing3"], speak: ["speaking1", "speaking2", "speaking3"] };
const mockLength = mode => MOCK_TASKS[mode].reduce((s, t) => s + window.TCF.tasks[t].seconds, 0);
let mock = null; // the mock on screen: { mode, parts: [{ task, q, ta, used }], i, left }

function mockIntro() {
  const mode = tcfMode, writing = mode === "write";
  stopTcf(); clearSpeak(); $$("#tcfTasks .chip").forEach(c => c.classList.remove("on"));
  const rules = writing
    ? ["Three tasks on one 60-minute clock. You decide how long each one gets.", "You can move between the tasks until you finish.", "It ends by itself when the time is up."]
    : ["Three tasks in order, 12 minutes in all. Task 2 includes 2 minutes to prepare.", "Press Speak for each task, and Stop when you've finished.", "You press Next task when you're ready. You can't go back."];
  $("#tcfArea").replaceChildren(h("div", { class: "card" }, h("h2", { class: "paw" }, "Full mock"), h("ul", {}, ...[...rules, "Nothing is corrected until the end. If you leave early, what you have so far is kept in Your Answers."].map(r => h("li", {}, r))),
    h("div", { class: "actions" }, h("button", { class: "primary", onclick: () => startMock(mode) }, "Start"))));
}
function startMock(mode) {
  stopTcf(); tcfDraft = null; renderTcfHistory();
  mock = { mode, i: 0, left: mockLength(mode), parts: MOCK_TASKS[mode].map(task => {
    const q = freshPrompt(task), ta = h("textarea", { spellcheck: "false" });
    wireAccentInput(ta); tcfShown.add(q.q); tcfLast[task] = q;
    return { task, q, ta, used: 0 };
  }) };
  mode === "write" ? mockWriting() : mockSpeaking();
}
const mockWords = p => countWords(p.ta.value);
// a second click confirms, so a slip doesn't end a long mock
function sureBtn(label, ask, act, cls = "") {
  const b = h("button", { class: cls, onclick: () => { const q = typeof ask === "function" ? ask() : ask; if (!q || b.dataset.sure) return act(); b.dataset.sure = 1; b.textContent = q; },
    onblur: () => { delete b.dataset.sure; b.textContent = label; } }, label);
  return b;
}
const mockQuestion = p => [h("p", { class: "muted small" }, window.TCF.tasks[p.task].note), h("div", { class: "question" }, p.q.q)];

function mockWriting() {
  const me = mock, clock = h("span", { class: "timer" }, fmt(me.left)), body = h("div");
  const tabs = me.parts.map((p, i) => h("button", { class: "chip", onclick: () => show(i) }));
  const label = () => me.parts.forEach((p, i) => { const n = mockWords(p); tabs[i].textContent = `Task ${i + 1} · ${n} word${n === 1 ? "" : "s"}`; tabs[i].classList.toggle("on", i === me.i); });
  me.parts.forEach(p => { p.ta.placeholder = "Write your answer here…"; p.ta.addEventListener("input", () => { label(); count(); }); });
  const wc = h("p", { class: "muted small" });
  const count = () => { const p = me.parts[me.i], [lo, hi] = window.TCF.tasks[p.task].words, n = mockWords(p); wc.textContent = `${n} words (target ${lo}–${hi})`; wc.style.color = n < lo || n > hi ? "var(--warn)" : ""; };
  function show(i) {
    me.i = i; const p = me.parts[i], last = i === me.parts.length - 1;
    const empty = () => { const n = me.parts.filter(x => !x.ta.value.trim()).length; return n ? `${n} task${n > 1 ? "s" : ""} empty. Finish anyway?` : "Finish the mock?"; };
    body.replaceChildren(...mockQuestion(p), p.ta, wc, h("div", { class: "actions" },
      last ? sureBtn("Finish", empty, finishMock, "primary") : h("button", { class: "primary", onclick: () => show(i + 1) }, "Next task →"),
      last ? "" : sureBtn("End mock", "End now?", finishMock)));
    label(); count(); p.ta.focus();
  }
  $("#tcfArea").replaceChildren(h("div", { class: "ex" }, h("div", { class: "exhead" }, h("span", {}, "Full mock · Expression écrite"), clock), h("div", { class: "chips" }, ...tabs), body));
  show(0);
  const end = Date.now() + me.left * 1000; let at = Date.now();
  tcfTimer = setInterval(() => { // read from the real clock: browsers slow timers down in a hidden window
    const now = Date.now(); me.parts[me.i].used += (now - at) / 1000; at = now;
    me.left = Math.max(0, Math.round((end - now) / 1000)); clock.textContent = fmt(me.left); clock.classList.toggle("low", me.left <= 300);
    if (!me.left) { toast("Time's up."); finishMock(); }
  }, 1000);
}

function mockSpeaking() {
  const me = mock, p = me.parts[me.i], T = window.TCF.tasks[p.task], last = me.i === me.parts.length - 1;
  const clock = h("span", { class: "timer" }), mic = micControl(p.ta);
  p.ta.readOnly = !!SR; p.ta.placeholder = SR ? "Press 🎙 Speak and answer out loud. What you said appears here." : "Type your answer: this browser can't listen.";
  const go = async () => { if (mock !== me || next.disabled) return; next.disabled = true; await mic.finish(); if (mock !== me) return; clearInterval(tcfTimer); if (last) return finishMock(); me.i++; mockSpeaking(); };
  const next = last ? sureBtn("Finish", "Finish the mock?", go, "primary") : sureBtn("Next task →", () => over ? "" : "Go to the next task?", go, "primary");
  const endBtn = last ? "" : sureBtn("End mock", "End now?", async () => { endBtn.disabled = true; await mic.finish(); if (mock === me) finishMock(); });
  $("#tcfArea").replaceChildren(h("div", { class: "ex" }, h("div", { class: "exhead" }, h("span", {}, `Full mock · Expression orale · task ${me.i + 1} of ${me.parts.length}`), clock),
    ...mockQuestion(p), p.ta, mic.interim, h("div", { class: "actions" }, mic.btn, next, endBtn)));
  const prep = T.prep || 0, start = Date.now(); let over = false, talking = !prep;
  mic.btn.disabled = !talking;
  const tick = () => {
    const s = (Date.now() - start) / 1000, left = Math.max(0, Math.ceil((s < prep ? prep : T.seconds) - s));
    if (!talking && s >= prep) { talking = true; mic.btn.disabled = false; toast("Preparation over: press Speak and start talking."); }
    p.used = Math.max(0, Math.min(s, T.seconds) - prep);
    clock.textContent = (s < prep ? "Prep " : "") + fmt(left); clock.classList.toggle("low", left <= 15);
    if (s < T.seconds) return;
    clearInterval(tcfTimer); tcfTimer = null; over = true; clock.textContent = "Time's up"; // the microphone still runs until she presses Stop
    toast(tcfRec ? "Time's up. Press Stop when you've finished." : "Time's up."); mic.close();
  };
  tick(); tcfTimer = setInterval(tick, 1000);
}

// put the answers in Your Answers; also called when she leaves in the middle (stopTcf, closing the page)
function keepMock() {
  if (!mock) return null;
  const me = mock; mock = null;
  const now = Date.now(), said = me.parts.filter(p => p.ta.value.trim());
  // reversed, so task 1 ends up on top
  said.toReversed().forEach((p, i) => { const text = p.ta.value.trim(); store.tcf.unshift({ date: new Date(now + i).toISOString(), task: p.task, q: p.q.q, answer: text, savedText: text, checks: [], saved: true }); });
  store.tcf = store.tcf.slice(0, 200);
  if (said.length) logSession(`Full mock: ${me.mode === "write" ? "Expression écrite" : "Expression orale"}`, `${said.length} of ${me.parts.length} tasks`);
  return me;
}
addEventListener("pagehide", keepMock);
function finishMock() {
  const me = keepMock(); if (!me) return;
  stopTcf(); renderTcfPool(); renderTcfHistory();
  const used = Math.round(me.parts.reduce((s, p) => s + p.used, 0)), writing = me.mode === "write";
  $("#tcfArea").replaceChildren(h("div", { class: "card" }, h("h2", { class: "paw" }, "Mock finished"),
    h("p", {}, writing ? `${fmt(used)} of ${fmt(mockLength("write"))} used.` : `${fmt(used)} for speaking, preparation not included.`, " Your answers are saved in Your Answers."),
    ...me.parts.map((p, i) => mockResult(p, i))));
  $("#tcfArea").scrollIntoView({ block: "start" });
}
function mockResult(p, i) {
  const T = window.TCF.tasks[p.task], n = mockWords(p), text = p.ta.value.trim(), [lo, hi] = T.words || [], off = !n || T.words && (n < lo || n > hi);
  const out = h("div"), show = h("button", { class: "primary", onclick: () => { show.remove(); out.append(modelAnswer(p.task, p.q)); } }, "Show Model Answer");
  return h("div", { class: "feedback mockpart " + (off ? "slip" : "ok") }, h("h3", {}, `Task ${i + 1}`),
    h("p", { class: "muted small" }, `${n} word${n === 1 ? "" : "s"}${T.words ? ` (target ${lo}–${hi})` : ""} · ${fmt(Math.round(p.used))}`),
    h("details", {}, h("summary", {}, "Question"), h("div", { class: "question" }, p.q.q)), h("div", { class: "model" }, text || "No answer."),
    h("div", { class: "actions" }, show, h("button", { onclick: () => copyForClaude(p.task, p.q, text) }, "📋 Copy for Claude")), out);
}
