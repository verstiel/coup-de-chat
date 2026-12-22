/* Numbers drill, timed exam and task 2 warm-up. Loaded before app.js and uses its helpers. */
"use strict";

// ---------------------------------------------------------------- numbers: hear it, type it
const UNITS = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
const TENS = { 2: "vingt", 3: "trente", 4: "quarante", 5: "cinquante", 6: "soixante" };
function numFr(n) {
  if (n < 20) return UNITS[n];
  if (n < 70) { const t = Math.floor(n / 10), u = n % 10; return TENS[t] + (u === 0 ? "" : u === 1 ? " et un" : "-" + UNITS[u]); }
  if (n < 80) return n === 71 ? "soixante et onze" : "soixante-" + UNITS[n - 60];
  if (n < 100) return n === 80 ? "quatre-vingts" : "quatre-vingt-" + UNITS[n - 80];
  if (n < 1000) { const c = Math.floor(n / 100), r = n % 100; return (c === 1 ? "cent" : UNITS[c] + " cent" + (r ? "" : "s")) + (r ? " " + numFr(r) : ""); }
  const m = Math.floor(n / 1000), r = n % 1000;
  return (m === 1 ? "mille" : numFr(m).replace(/(cent|vingt)s$/, "$1") + " mille") + (r ? " " + numFr(r) : "");
}
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[rint(0, a.length - 1)];
const LOOKALIKE = [[2, 12], [3, 13], [13, 16], [6, 10], [4, 14], [14, 40], [15, 50], [16, 60], [24, 84], [40, 80], [100, 500], [600, 700],
  ...Array.from({ length: 9 }, (_, i) => [61 + i, 71 + i]), ...Array.from({ length: 9 }, (_, i) => [81 + i, 91 + i])];
const spaced = n => String(n).replace(/\B(?=(\d{3})+$)/g, " ");
const justDigits = s => /^[\d\s.,()+-]+$/.test(s) ? s.replace(/\D/g, "") : "";
const NUMBER_KINDS = {
  look: { name: "Look-alikes", hint: "Type the number, e.g. 72.", make: () => pick(pick(LOOKALIKE)), say: numFr, show: spaced, ok: (s, v) => justDigits(s) === String(v) },
  price: { name: "Prices", hint: "Type the price, e.g. 12,50.", make: () => rint(2, 299) * 100 + pick([0, 25, 50, 75, 95, 99, rint(10, 98)]),
    say: v => `${numFr(Math.floor(v / 100))} dollars${v % 100 ? " " + numFr(v % 100) : ""}`, show: v => `${Math.floor(v / 100)}${v % 100 ? "," + String(v % 100).padStart(2, "0") : ""} $`,
    ok: (s, v) => { const m = s.trim().match(/^\$?\s*(\d+)(?:\s*[.,$\s]\s*(\d{1,2}))?\s*\$?$/); return !!m && +m[1] * 100 + +(m[2] || "").padEnd(2, "0") === v; } },
  year: { name: "Years", hint: "Type the year, e.g. 1987.", make: () => rint(1900, 2030), say: numFr, show: String, ok: (s, v) => justDigits(s) === String(v) },
  time: { name: "Times", hint: "Type the 24-hour time, e.g. 14:20.", make: () => rint(6, 23) * 100 + rint(0, 11) * 5,
    say: v => { const hr = Math.floor(v / 100); return `${hr === 21 ? "vingt et une" : numFr(hr)} heures${v % 100 ? " " + numFr(v % 100) : ""}`; },
    show: v => `${Math.floor(v / 100)} h${v % 100 ? " " + String(v % 100).padStart(2, "0") : ""}`,
    ok: (s, v) => { const m = s.trim().match(/^(\d{1,2})\s*(?:h|:|\.|heures?)?\s*(\d{2})?$/i); return !!m && +m[1] * 100 + +(m[2] || 0) === v; } },
  phone: { name: "Phone numbers", hint: "Type all ten digits. In French the last four are often said as two pairs.", make: () => +`${pick([403, 587, 825])}555${rint(10, 99)}${rint(10, 99)}`,
    say: v => { const s = String(v); return [s.slice(0, 3), s.slice(3, 6), s.slice(6, 8), s.slice(8)].map(x => numFr(+x)).join(", "); },
    show: v => String(v).replace(/(\d{3})(\d{3})(\d{2})(\d{2})/, "$1 $2 $3 $4"), ok: (s, v) => justDigits(s) === String(v) },
  big: { name: "Big numbers", hint: "Type the number, e.g. 3 480.", make: () => pick([rint(101, 999), rint(1001, 9999), rint(11, 950) * 1000]), say: numFr, show: spaced, ok: (s, v) => justDigits(s) === String(v) }
};
function numberItem(id) {
  const m = id.match(/^num-(\w+)-(\d+)$/), k = m && NUMBER_KINDS[m[1]];
  return k ? { kind: "num", id, data: { type: m[1], value: +m[2], text: k.say(+m[2]), show: k.show(+m[2]) } } : null;
}
function numberTip(d) {
  const pair = d.type === "look" && LOOKALIKE.find(p => p.includes(d.value));
  if (pair) { const o = pair[0] === d.value ? pair[1] : pair[0]; return `Easy to confuse: ${spaced(d.value)} is « ${numFr(d.value)} », ${spaced(o)} is « ${numFr(o)} ».`; }
  if (/soixante-(dix|onze|douze|treize|quatorze|quinze|seize)|soixante et onze/.test(d.text)) return "After « soixante », wait for the next word: dix to dix-neuf means 70 to 79.";
  if (/quatre-vingt/.test(d.text)) return "« Quatre-vingt » is 80. If dix to dix-neuf follows, it's 90 to 99.";
  return "Listen again slowly and write each part as you hear it.";
}
let numberType = "mix";
function startNumbers(type = numberType) {
  numberType = type; stopExam(); stopSpeech();
  const area = $("#compArea"); area.innerHTML = "";
  const round = h("div");
  area.append(h("div", { class: "card" }, h("h2", { class: "paw" }, "Numbers drill"), h("p", { class: "muted small" }, "Listen and type the digits. Press Play to hear the number; you can replay it or slow it down."),
    h("div", { class: "chips" }, ...[["mix", "Mixed"], ...Object.entries(NUMBER_KINDS).map(([k, v]) => [k, v.name])]
      .map(([k, name]) => h("button", { class: "chip" + (k === type ? " on" : ""), onclick: () => startNumbers(k) }, name)))), round);
  const kinds = Object.keys(NUMBER_KINDS), ids = new Set();
  for (let i = 0; ids.size < 10 && i < 500; i++) { const k = type === "mix" ? kinds[i % kinds.length] : type; ids.add(`num-${k}-${NUMBER_KINDS[k].make()}`); }
  runSession(round, [...ids].map(numberItem), { mode: "Numbers drill", onDone: () => startNumbers() });
}

// ---------------------------------------------------------------- timed exam
const LEVELS = ["A1", "A2", "B1", "B2"], ANSWER_SECONDS = 15;
let exam = null;
function stopExam() {
  if (!exam) return;
  clearInterval(exam.tick); clearTimeout(exam.guard); exam = null; stopSpeech();
}
// easiest to hardest, spread evenly over the four levels, new questions first
function examSet(kind, n) {
  const last = d => store.items[d.id]?.seen || 0;
  const all = shuffle(window.COMP.filter(d => d.id.startsWith(kind + "-"))).sort((a, b) => last(a) - last(b));
  return LEVELS.flatMap((l, i) => all.filter(d => d.level === l).slice(0, Math.floor(n / 4) + (i < n % 4 ? 1 : 0)));
}
function examIntro() {
  stopExam(); stopSpeech();
  const kind = compKind, listening = kind === "co", area = $("#compArea"); area.innerHTML = "";
  const rules = listening
    ? ["You hear each recording once, at normal speed.", `Then you have ${ANSWER_SECONDS} seconds to answer. The next question starts by itself.`, "You can't go back."]
    : ["One clock for the whole test, at the real exam's pace (39 questions in 60 minutes).", "You can move between questions and change your answers until you finish.", "It ends by itself when the time is up."];
  area.append(h("div", { class: "card" }, h("h2", { class: "paw" }, "Timed exam"), h("ul", {}, ...[...rules, "It can't be paused. You can end it at any time with End exam, even with questions left, and see the answers.", "No right or wrong until the end. Then you see your score by level and every question you missed."].map(r => h("li", {}, r))),
    h("p", { class: "muted small" }, "Goes from A1 to B2. It uses new questions first, so those count as seen in your daily sets."),
    h("div", { class: "actions" }, h("button", { class: "primary", onclick: () => startExam(kind, 13) }, "Short: 13 questions"), h("button", { onclick: () => startExam(kind, 39) }, "Full: 39 questions"))));
}
function startExam(kind, n) {
  stopExam();
  const qs = examSet(kind, n).map(d => ({ d, options: shuffle([d.a, ...d.w]), choice: null }));
  exam = { kind, qs, i: 0, left: Math.round(3600 * n / 39) };
  if (kind === "ce") exam.tick = setInterval(() => {
    exam.left--; const t = $("#examClock"); if (t) { t.textContent = fmt(exam.left); t.classList.toggle("low", exam.left <= 60); }
    if (exam.left <= 0) { toast("Time's up."); finishExam(); }
  }, 1000);
  showExamQuestion();
}
function showExamQuestion() {
  const me = exam, i = me.i, { d, options } = me.qs[i], listening = me.kind === "co", lastOne = i === me.qs.length - 1;
  const area = $("#compArea"); area.innerHTML = "";
  const clock = h("span", { class: "timer", id: "examClock" }, listening ? "🔊" : fmt(me.left));
  const btns = options.map(o => h("button", { type: "button", class: "option" + (me.qs[i].choice === o ? " picked" : ""), onclick: e => {
    me.qs[i].choice = o; btns.forEach(b => b.classList.toggle("picked", b === e.currentTarget));
  } }, o));
  const go = to => { clearInterval(listening ? me.tick : 0); clearTimeout(me.guard); if (to >= me.qs.length) return finishExam(); me.i = to; showExamQuestion(); };
  const nextBtn = h("button", { class: "primary", disabled: listening, onclick: () => {
    const blank = me.qs.filter(q => !q.choice).length;
    if (!listening && lastOne && blank && !nextBtn.dataset.sure) { nextBtn.dataset.sure = 1; nextBtn.textContent = `${blank} unanswered. Finish anyway?`; return; }
    go(i + 1);
  } }, lastOne ? "Finish" : "Next →");
  const endBtn = h("button", { onclick: () => { // second click confirms, so a slip doesn't end a long exam
    if (!endBtn.dataset.sure) { endBtn.dataset.sure = 1; endBtn.textContent = "End now and see the answers?"; return; }
    finishExam(true);
  } }, "End exam");
  area.append(h("div", { class: "ex" }, h("div", { class: "exhead" }, h("span", {}, `Timed exam · question ${i + 1} of ${me.qs.length}`), clock),
    h("div", { class: "progressbar" }, h("div", { style: `width:${i / me.qs.length * 100}%` })),
    listening ? null : h("div", { class: "model" }, d.text), h("div", { class: "question" }, d.q), h("div", { class: "options" }, ...btns),
    h("div", { class: "actions" }, listening ? null : h("button", { disabled: i === 0, onclick: () => go(i - 1) }, "← Back"), nextBtn, endBtn)));
  if (!listening) return;
  let ended = false;
  const heard = () => {
    if (ended || exam !== me || me.i !== i) return;
    ended = true; clearTimeout(me.guard); nextBtn.disabled = false;
    let t = ANSWER_SECONDS; clock.textContent = fmt(t);
    me.tick = setInterval(() => { t--; clock.textContent = fmt(t); clock.classList.toggle("low", t <= 5); if (t <= 0) go(i + 1); }, 1000);
  };
  speak(d.text, 1, heard);
  me.guard = setTimeout(heard, 12000 + d.text.length * 130); // in case the browser never says the audio ended
}
function finishExam(ended) { // ended: she pressed End exam. Questions without an answer are then shown but not scored, and stay new.
  const { kind, qs } = exam; stopExam();
  const early = !!ended && qs.some(q => !q.choice), scored = early ? qs.filter(q => q.choice) : qs;
  const right = q => q.choice === q.d.a, area = $("#compArea"); area.innerHTML = "";
  for (const q of scored) record(q.d.id, right(q), { kind: "mcq" }, q.choice || "");
  const score = `${scored.filter(right).length}/${scored.length}`;
  if (scored.length) logSession(`${kind === "co" ? "Compréhension orale" : "Compréhension écrite"} (timed exam${early ? ", ended early" : ""})`, score);
  renderPool();
  area.append(h("div", { class: "card" }, h("h2", {}, early ? "Exam ended early" : "Exam finished"), h("p", { class: "score" }, score.replace("/", " / ")),
    early ? h("p", {}, `You answered ${scored.length} of ${qs.length} questions. Only those count in your score. The others stay new and don't go to Weak spots.`) : null,
    h("div", { class: "stats" }, ...LEVELS.map(l => { const g = scored.filter(q => q.d.level === l); return h("div", { class: "stat" }, h("b", {}, g.length ? `${g.filter(right).length}/${g.length}` : "–"), h("span", {}, l)); })),
    h("p", { class: "muted small" }, "This isn't an official TCF score or an NCLC level: these questions stop at B2, and the real test counts harder questions for more."),
    h("div", { class: "actions" }, h("button", { class: "primary", onclick: examIntro }, "Another exam"), h("button", { onclick: () => showView("weak") }, "Weak spots"))));
  const answers = (title, list) => { if (list.length) area.append(h("div", { class: "card" }, h("h2", {}, title), ...list.map(q => h("div", { class: "feedback " + (right(q) ? "ok" : q.choice || !early ? "bad" : "") },
    h("h3", {}, `${q.d.level} · ${q.d.q}`), h("div", { class: "model" }, q.d.text), h("div", { class: "english" }, q.d.en),
    right(q) ? null : h("div", {}, "You chose: ", h("b", {}, q.choice || "(no answer)")), h("div", {}, "Answer: ", h("b", {}, q.d.a)), h("div", { class: "tip" }, q.d.why),
    kind === "co" ? h("div", { class: "actions" }, listenBtn(q.d.text, "🔊 Play"), listenBtn(q.d.text, "🐢 Slow", 0.65)) : null)))); };
  answers("Questions to review", scored.filter(q => !right(q)));
  if (early) { answers("Not answered", qs.filter(q => !q.choice)); answers("Right answers", scored.filter(right)); }
}

// ---------------------------------------------------------------- speaking task 2 warm-up: keywords in two minutes
function startWarmup(i = rint(0, window.WARMUPS.length - 1)) {
  stopTcf(); clearSpeak(); $$("#tcfTasks .chip").forEach(c => c.classList.remove("on"));
  const w = window.WARMUPS[i], area = $("#tcfArea"); area.innerHTML = "";
  const clock = h("span", { class: "timer" }, fmt(120)), out = h("div"), ta = h("textarea", { placeholder: "One keyword per line: prix, horaires, durée…", spellcheck: "false" });
  wireAccentInput(ta);
  const count = h("span", { class: "muted small" }, "0 keywords (aim for 8)");
  const lines = () => ta.value.split(/\n|,/).filter(x => x.trim()).length;
  ta.addEventListener("input", () => { count.textContent = `${lines()} keyword${lines() === 1 ? "" : "s"} (aim for 8)`; });
  const nextOne = h("button", { onclick: () => startWarmup((i + 1) % window.WARMUPS.length) }, "Next situation →");
  const done = h("button", { class: "primary", onclick: reveal }, "Done: compare");
  const start = h("button", { onclick: () => {
    start.disabled = true; ta.focus(); let t = 120;
    tcfTimer = setInterval(() => { t--; clock.textContent = fmt(t); clock.classList.toggle("low", t <= 15); if (t <= 0) reveal(); }, 1000);
  } }, "Start 2 minutes");
  area.append(h("div", { class: "ex" }, h("div", { class: "exhead" }, h("span", {}, `Task 2 warm-up · situation ${i + 1} of ${window.WARMUPS.length}`), clock),
    h("div", { class: "question" }, w.q), h("div", { class: "english" }, w.en),
    h("p", { class: "muted small" }, "Write keywords only, not full questions. Each one becomes a question when you speak."), ta, count, h("div", { class: "actions" }, start, done, nextOne), out));
  function reveal() {
    if (!done.isConnected) return;
    countToday("warm", true); save(); stopTcf(); done.remove(); start.remove(); ta.disabled = true; clock.textContent = "";
    out.append(h("div", { class: "feedback" }, h("h3", {}, "Now say a question for each of your keywords"),
      h("p", { class: "muted small" }, `You wrote ${lines()}. Say yours out loud first, then compare with these.`),
      ...w.k.map(([key, q]) => h("div", { class: "warmrow" }, h("b", {}, key), h("span", {}, q), listenBtn(q, "🔊 Play"))),
      h("div", { class: "actions" }, h("button", { class: "primary", onclick: () => speakCustom(w.k.map(x => x[1]).join("\n")) }, "Practise saying them"))));
  }
}
