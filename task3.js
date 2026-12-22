/* Compréhension orale → Task 3 opinions: listen to an opinion, find its topic, then fill in words you heard.
   Easy uses data/task3_easy.js; Medium and Hard use data/task3_b2.js. */
"use strict";
const T3 = [...window.TASK3_EASY, ...window.TASK3_B2, ...(window.TASK3 || [])];
const T3_LEVELS = {
  easy: { name: "Easy", rate: 0.75, gaps: 3, n: 3, note: "a short, simple answer (A2). Choose the missing words from a list. Replay as often as you like." },
  medium: { name: "Medium", rate: 0.9, gaps: 5, n: 2, note: "the opening of a sample answer (B2). Type 5 words, with the first letter given. Replay as often as you like." },
  hard: { name: "Hard", rate: 1, gaps: 8, n: 1, note: "a full answer, about two to four minutes. Type 8 words, no hints. You hear it once for the topic and once more for the words." }
};
const t3Text = (d, level) => {
  let k = d.p.length; // Medium: at least two paragraphs, more if they are short
  if (level === "medium") for (k = 2; k < d.p.length && d.p.slice(0, k).join(" ").split(/(?<=[.!?])\s+/).length < 7;) k++;
  return d.p.slice(0, k).join("\n\n");
};
const t3Pools = {};
// samples for a level; the few with too few sentences for that level's missing words are left out
const t3Pool = level => t3Pools[level] ||= T3.filter(d => d.id.startsWith("t3-easy-") === (level === "easy") && t3Gaps(t3Text(d, level), T3_LEVELS[level].gaps).length === T3_LEVELS[level].gaps);
function t3Item(id) { // id = "t3:level:sample id"
  const [, level, sid] = id.split(":"), d = T3.find(x => x.id === sid);
  return d && T3_LEVELS[level] ? { kind: "t3", id, data: d, level } : null;
}
const T3_COMMON = "pense pensez selon croyez croire votre notre opinion accord aujourd'hui certaines certains personnes personne expliquez pourquoi importante important avis êtes idée d'accord affirmation toujours quelles quels quelle peut-on faut-il est-il est-ce monde beaucoup dites partagez société moderne".split(" ");
const t3Stems = s => new Set((s.toLowerCase().match(/[\p{L}'-]{5,}/gu) || []).map(w => w.replace(/^(qu|[ldnscj])'/, "")).filter(w => w.length > 4 && !T3_COMMON.includes(w)).map(w => w.slice(0, 6)));
// three wrong topics that the text doesn't talk about; from the same theme except on Easy
function t3Topics(d, level) {
  const heard = t3Stems(t3Text(d, level)), mine = t3Stems(d.q), chosen = [];
  const far = x => { const s = [...t3Stems(x.q)]; return s.length && !s.some(w => mine.has(w)) && s.filter(w => heard.has(w)).length / s.length < 0.34 && !chosen.some(c => [...t3Stems(c.q)].some(w => s.includes(w))); };
  const pool = shuffle(t3Pool(level).filter(x => x !== d));
  for (const list of level === "easy" ? [pool.filter(x => x.theme !== d.theme), pool] : [pool.filter(x => x.theme === d.theme), pool])
    for (const x of list) if (chosen.length < 3 && !chosen.includes(x) && far(x)) chosen.push(x);
  return shuffle([d.q, ...chosen.map(x => x.q)]);
}
const T3_SKIP = "cette leurs comme aussi toujours certains certaines quand alors parce avec pour dans mais elle elles nous vous leur plus moins sont être avoir peut peuvent entre lorsque puisque ainsi tandis ceux celle celles autre autres même mêmes".split(" ");
// one missing word in each of n sentences spread over the text
function t3Gaps(text, n) {
  const sentences = text.split(/(?<=[.!?])\s+/), out = [];
  const usable = sentences.map((s, i) => ({ i, s, words: [...s.matchAll(/(?<![\p{L}-])\p{Ll}{5,12}(?![\p{L}(-])/gu)].filter(m => !T3_SKIP.includes(m[0]) && s.split(m[0]).length === 2) })).filter(x => x.words.length);
  for (let k = 0; k < Math.min(n, usable.length); k++) {
    const x = usable[Math.floor((k + Math.random()) * usable.length / Math.min(n, usable.length))];
    const m = pick(x.words.filter(w => !out.some(o => o.word === w[0])).concat(x.words).slice(0, x.words.length));
    out.push({ i: x.i, word: m[0], before: x.s.slice(0, m.index), after: x.s.slice(m.index + m[0].length) });
  }
  return out;
}
function startTask3(level = store.settings.t3Level || "easy") {
  if (!t3Pool(level).length) { level = "easy"; }
  store.settings.t3Level = level; save(); stopExam(); stopSpeech();
  const L = T3_LEVELS[level], area = $("#compArea"), round = h("div"); area.innerHTML = "";
  const themes = [...new Set(T3.map(d => d.theme))].sort((a, b) => a.localeCompare(b, "fr")), theme = store.settings.t3Theme || "";
  const pool = t3Pool(level).filter(d => !theme || d.theme === theme), seen = d => store.items[`t3:${level}:${d.id}`]?.seen || 0;
  const rate = store.settings.t3Rate?.[level] || L.rate, rateVal = h("span", {}, `${rate}×`);
  area.append(h("div", { class: "card" }, h("h2", { class: "paw" }, "Task 3 opinions"),
    h("p", { class: "muted small" }, "Someone gives their opinion, as in speaking task 3. Find the topic, then fill in words you heard."),
    h("div", { class: "optgroup" }, h("span", { class: "optlabel" }, "Difficulty"), h("div", { class: "chips" }, ...Object.entries(T3_LEVELS).filter(([k]) => t3Pool(k).length).map(([k, v]) => h("button", { class: "chip" + (k === level ? " on" : ""), onclick: () => startTask3(k) }, v.name))),
      h("p", { class: "small", style: "margin:6px 0 0" }, h("b", {}, L.name), ": " + L.note)),
    h("div", { class: "t3set" },
      h("label", { class: "field" }, "Speed ", rateVal, h("input", { type: "range", min: 0.5, max: 1.2, step: 0.05, value: rate, oninput: e => { (store.settings.t3Rate ||= {})[level] = +e.target.value; rateVal.textContent = e.target.value + "×"; save(); } })),
      h("label", { class: "field" }, "Theme", h("select", { onchange: e => { store.settings.t3Theme = e.target.value; save(); startTask3(level); } }, h("option", { value: "" }, "All themes"), ...themes.map(t => h("option", { value: t, selected: t === theme }, t))))),
    h("label", { class: "scopeline small", style: "margin:0" }, h("input", { type: "checkbox", checked: !!store.settings.t3Text, onchange: e => { store.settings.t3Text = e.target.checked; save(); startTask3(level); } }), " Show the text while I listen (makes it easier)"),
    h("p", { class: "small", style: "margin:10px 0 0" }, `${pool.filter(d => !seen(d)).length} of ${pool.length} still new at this level.`)), round);
  const items = uniqueItems(shuffle(pool).sort((a, b) => seen(a) - seen(b)).map(d => t3Item(`t3:${level}:${d.id}`))).slice(0, L.n);
  runSession(round, items, { mode: `Task 3 opinions (${L.name})`, again: "Another round", onDone: () => startTask3() });
}
function renderT3(item, exEl, finish) {
  const d = item.data, level = item.level, L = T3_LEVELS[level], text = t3Text(d, level), rate = () => store.settings.t3Rate?.[level] || L.rate;
  const slow = () => listenBtn(text, "🐢 Slow", () => Math.max(0.4, rate() * 0.75)); // always slower than the Speed slider
  const player = () => { // Play and Slow; on Hard, one Play only
    const b = listenBtn(text, "🔊 Play", rate); let used = false;
    if (level !== "hard") return [b, slow()];
    b.addEventListener("click", () => { if (used) return; used = true; const t = setInterval(() => { if (!playing || playing.btn !== b) { clearInterval(t); b.disabled = true; b.textContent = "Played"; } }, 300); });
    return [b];
  };
  const shown = store.settings.t3Text;
  exEl.append(h("div", { class: "muted small" }, `Task 3 opinions · ${L.name} · ${d.theme}`), h("div", { class: "actions" }, ...player()), shown ? h("div", { class: "model" }, text) : "");
  const steps = [{ q: "Which question is this person answering?", a: d.q, options: t3Topics(d, level) }];
  if (d.ask) steps.push({ q: d.ask, a: d.a, options: shuffle([d.a, ...d.w]) });
  let gist = 0, s = 0; ask();
  function ask() {
    if (s === steps.length) return gaps();
    const st = steps[s++], box = h("div");
    const btns = st.options.map(o => h("button", { type: "button", class: "option", onclick: e => {
      const ok = o === st.a; if (ok) gist++; else e.currentTarget.classList.add("bad");
      btns.forEach(b => { b.disabled = true; if (b.textContent === st.a) b.classList.add("ok"); }); ask();
    } }, o));
    box.append(h("div", { class: "question" }, st.q), h("div", { class: "options" }, ...btns)); exEl.append(box);
  }
  function gaps() {
    if (level === "hard") stopSpeech();
    const list = t3Gaps(text, L.gaps), bank = level === "easy" ? shuffle(list.map(g => g.word)) : null;
    const inputs = list.map(g => {
      const inp = bank ? h("select", { class: "gap" }, h("option", { value: "" }, "…"), ...bank.map(w => h("option", { value: w }, w))) : h("input", { class: "ans gap", autocomplete: "off", spellcheck: "false", autocapitalize: "off", placeholder: level === "medium" ? g.word[0] + "…" : "" });
      if (!bank) wireAccentInput(inp); return inp;
    });
    const checkBtn = h("button", { class: "primary", onclick: done }, "Check"), out = h("div");
    inputs.forEach((inp, i) => inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); (inputs[i + 1] || checkBtn).focus(); } }));
    if (shown) exEl.querySelector(".model").style.display = "none";
    exEl.append(h("div", { class: "question" }, "Listen again and fill in the missing words"), h("div", { class: "actions" }, ...player()),
      ...list.map((g, i) => h("p", { class: "gapline" }, g.before, inputs[i], g.after)), h("div", { class: "actions" }, checkBtn), out);
    function done() {
      checkBtn.remove(); let right = 0;
      inputs.forEach((inp, i) => {
        const r = check(inp.value, [list[i].word]); if (r.ok) right++;
        inp.disabled = true; inp.classList.add(r.ok ? "ok" : r.slip ? "slip" : "bad");
        if (!r.ok) inp.after(h("span", { class: "c-hl" }, " " + list[i].word), r.slip ? h("span", { class: "muted small" }, " (accent slip)") : "");
      });
      const ok = gist === steps.length && right >= Math.ceil(list.length * 0.7);
      finish(ok, `${gist}/${steps.length} questions, ${right}/${list.length} words`);
      out.append(h("div", { class: "feedback " + (ok ? "ok" : "bad") }, h("h3", {}, ok ? "Well heard!" : "Not quite: this one goes to Weak spots"),
        h("div", {}, `Questions: ${gist} of ${steps.length}. Words: ${right} of ${list.length} (you need ${Math.ceil(list.length * 0.7)}).`),
        h("h3", { style: "margin-top:12px" }, d.q), h("div", { class: "model" }, text), d.en ? h("div", { class: "english" }, d.en) : null),
        h("div", { class: "actions" }, h("button", { class: "primary", onclick: () => { stopSpeech(); item.next(); } }, "Next →"), listenBtn(text, "🔊 Play again", rate), slow(), h("button", { onclick: () => answerT3(d) }, "🎙 Answer this topic myself")));
    }
  }
}
// opens speaking task 3 with this topic, the exam timer, and the sample as the model answer
function answerT3(d) {
  const q = { q: d.q, en: d.qen || "(No translation for this sample topic.)", model: d.p.join("\n\n") };
  openSkill("speak"); renderTcf("speaking3", q, [q]);
}
