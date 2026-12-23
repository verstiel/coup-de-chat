/* Dictation: hear a sentence, type all of it. Loaded before app.js and uses its helpers. Sentences are in data/dictation.js. */
"use strict";

// "J'ai 20 ans, est-ce que…" -> j' ai vingt ans est ce que: capitals, punctuation and hyphens don't count, and a number can be typed in digits
const dicWords = s => applyShorthand(String(s)).normalize("NFC").toLowerCase().replace(/[’`]/g, "'").replace(/\s*'\s*/g, "' ")
  .replace(/\d+/g, n => +n < 1e6 ? numFr(+n) : n).replace(/[^\p{L}\d']+/gu, " ").trim().split(" ").filter(Boolean);
const dicAccepted = d => variants(d.ok || d.text);
function dictationItem(id) {
  const data = window.DICTATION.find(d => d.id === id);
  return data ? { kind: "dic", id, data } : null;
}
// line up what she wrote with one accepted sentence, word by word: pairs of [her word or null, the right word or null]
function dicAlign(user, answer) {
  const u = dicWords(user), a = dicWords(answer), near = (x, y) => x === y ? 0 : deaccent(x) === deaccent(y) ? 0.4 : 1;
  const c = Array.from({ length: u.length + 1 }, (_, i) => Array.from({ length: a.length + 1 }, (_, j) => i && j ? 0 : i + j));
  for (let i = 1; i <= u.length; i++) for (let j = 1; j <= a.length; j++) c[i][j] = Math.min(c[i - 1][j - 1] + near(u[i - 1], a[j - 1]), c[i - 1][j] + 1, c[i][j - 1] + 1);
  const pairs = [];
  for (let i = u.length, j = a.length; i || j;) {
    if (i && j && c[i][j] === c[i - 1][j - 1] + near(u[i - 1], a[j - 1])) pairs.unshift([u[--i], a[--j]]);
    else if (i && c[i][j] === c[i - 1][j] + 1) pairs.unshift([u[--i], null]);
    else pairs.unshift([null, a[--j]]);
  }
  return { pairs, cost: c[u.length][a.length], total: a.length };
}
function dicCheck(user, d) {
  const all = dicAccepted(d).map(text => ({ text, ...dicAlign(user, text) })), best = all.reduce((x, y) => y.cost < x.cost ? y : x);
  const wrong = best.pairs.filter(([u, a]) => u !== a);
  // slip: every word is there and only accents differ
  return { ...best, ok: !wrong.length, slip: wrong.length > 0 && wrong.every(([u, a]) => u && a && deaccent(u) === deaccent(a)), right: best.pairs.filter(([u, a]) => a && u === a).length };
}
// the right sentence as she'd write it, with the words she missed coloured
function dicColoured(r) {
  const missed = r.pairs.filter(([, a]) => a).map(([u, a]) => u !== a);
  let k = 0;
  return h("div", { class: "model" }, ...(r.text.match(/[\p{L}\d]+['’]?|[^\p{L}\d]+/gu) || []).map(t => /[\p{L}\d]/u.test(t) && missed[k++] ? h("b", { class: "c-hl" }, t) : t));
}
function dicTips(r) {
  const tips = r.pairs.filter(([u, a]) => u && a && u !== a && deaccent(u) === deaccent(a)).flatMap(([u, a]) => accentTips(u, a));
  if (r.pairs.some(([u, a]) => a && !u)) tips.push("A word is missing. Play it slowly and count the words.");
  return [...new Set(tips)].slice(0, 4);
}

const dicPool = () => window.DICTATION.filter(fillOk);
function setupDictation() {
  const n = dicPool().length;
  $("#dicSetup").style.display = ""; $("#dicArea").innerHTML = "";
  $("#dicCount").textContent = `${n} sentences${scoped() ? " in what you've studied" : ""}`;
  $("#dicStart").onclick = startDictation;
}
function startDictation() {
  const n = +$("input[name=dicLen]:checked").value, last = d => store.items[d.id]?.seen || 0;
  // new sentences first, then the ones heard longest ago
  const items = shuffle(dicPool()).sort((a, b) => last(a) - last(b)).slice(0, n).map(d => dictationItem(d.id));
  if (!items.length) return toast("No sentences match. Turn off Only what I've studied.");
  $("#dicSetup").style.display = "none";
  runSession($("#dicArea"), items, { mode: "Dictation", onDone: setupDictation });
}

// done(ok, what she wrote, tip) counts the answer; item.next goes on to the next question
function renderDictation(item, el, done) {
  const d = item.data, plain = { class: "ans", autocomplete: "off", spellcheck: "false", autocapitalize: "off", autocorrect: "off", "aria-label": "Type the sentence" };
  const play = listenBtn(d.text, "🔊 Play"), inp = h("input", plain), fb = h("div");
  const checkBtn = h("button", { class: "primary", onclick: doCheck }, "Check"), actions = h("div", { class: "actions" }, checkBtn);
  const onEnter = (box, act) => box.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); act(); } });
  const nextBtn = () => h("button", { class: "primary", onclick: () => { stopSpeech(); item.next(); } }, "Next →");
  wireAccentInput(inp); onEnter(inp, doCheck);
  el.append(h("p", {}, "Listen, then type the whole sentence."), h("div", { class: "actions dicplay" }, play, listenBtn(d.text, "🐢 Slow", 0.6)), inp, actions, fb);
  play.addEventListener("click", () => inp.focus()); // audio starts only when she presses Play
  inp.focus();
  function doCheck() {
    if (inp.disabled) return;
    if (!dicWords(inp.value).length) return toast("Type what you heard. A guess is fine.");
    const r = dicCheck(inp.value, d), tips = r.ok ? [] : dicTips(r);
    inp.disabled = true; inp.classList.add(r.ok ? "ok" : r.slip ? "slip" : "bad"); checkBtn.remove();
    done(r.ok, inp.value, tips[0] || "");
    if (r.ok) {
      const n = nextBtn();
      fb.append(h("div", { class: "feedback ok" }, h("h3", {}, "Right!"), h("div", { class: "model" }, r.text), h("div", { class: "english" }, d.en)), h("div", { class: "actions" }, n));
      return n.focus();
    }
    const again = h("input", plain), ok = h("button", { class: "primary", onclick: recheck }, "Check"), end = h("div", { class: "actions" }, ok);
    const explain = h("div", {},
      h("p", {}, "You wrote: ", ...r.pairs.filter(([u]) => u).flatMap(([u, a], i, list) => [u === a ? u : h("span", { class: "w-bad" }, u), i < list.length - 1 && !u.endsWith("'") ? " " : ""])),
      h("p", {}, "Answer: ", r.text), dicColoured(r));
    const peek = h("button", { onclick: () => { explain.hidden = !explain.hidden; peek.textContent = explain.hidden ? "Show the answer" : "Hide the answer"; again.focus(); } }, "Hide the answer");
    fb.append(h("div", { class: "feedback " + (r.slip ? "slip" : "bad") }, h("h3", {}, r.slip ? "Almost: accent slip" : `${r.right} of ${r.total} words right`), explain,
      h("div", { class: "english" }, d.en), ...tips.map(t => h("div", { class: "tip" }, t)), h("p", {}, "Type it again:"), again, end));
    end.append(peek); wireAccentInput(again); onEnter(again, recheck); again.focus();
    function recheck() {
      if (again.disabled) return;
      const ok2 = dicCheck(again.value, d).ok;
      if (!ok2) { again.classList.add("bad"); return toast("Not yet. Compare it with the answer and try again."); }
      again.classList.remove("bad"); again.classList.add("ok"); again.disabled = true;
      const n = nextBtn(); end.replaceChildren(n); n.focus();
    }
  }
}
