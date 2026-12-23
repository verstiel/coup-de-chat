/* Coup de chat: a free TCF practice app that runs entirely in the browser.
   Progress lives in this browser's localStorage (use Back up progress to keep a copy). */
"use strict";

// ---------------------------------------------------------------- helpers
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const localDay = d => new Date(d).toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
const today = () => localDay(Date.now());
const DAY = 86400000;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2200); }

const TENSES = {
  present: "présent", imperfect: "imparfait", passe_compose: "passé composé",
  pluperfect: "plus-que-parfait", future: "futur simple", conditional: "conditionnel", subjunctive: "subjonctif présent"
};
const TENSE_EN = {
  present: "present", imperfect: "imperfect (was …ing / used to)", passe_compose: "past (did)",
  pluperfect: "pluperfect (had done)", future: "future (will)", conditional: "conditional (would)", subjunctive: "subjunctive (after il faut que…)"
};
const PRONOUNS = ["je", "tu", "il/elle/on", "nous", "vous", "ils/elles"];
const VERB = Object.fromEntries(window.VERBS.map(v => [v.inf, v]));
const AUX_AVOIR = ["ai", "as", "a", "avons", "avez", "ont", "avais", "avait", "avions", "aviez", "avaient"];
const AUX_ETRE = ["suis", "es", "est", "sommes", "êtes", "sont", "étais", "était", "étions", "étiez", "étaient"];

// ------------------------------------------------- accents & answer checking
const SHORTHAND = [["e`", "è"], ["a`", "à"], ["A`", "À"], ["u`", "ù"], ["e^", "ê"], ["a^", "â"], ["i^", "î"], ["o^", "ô"], ["u^", "û"]];
function applyShorthand(s) {
  for (const [k, v] of SHORTHAND) s = s.split(k).join(v);
  // these can also be ordinary punctuation, so they only count inside a word: "franc,ais" but "donc, merci", "Noe:l" but "ma liste: du pain"
  s = s.replace(/c,(?=[aouâôû])/gi, c => c[0] === "C" ? "Ç" : "ç").replace(/e:(?=\p{L})/gu, "ë").replace(/i:(?=\p{L})/gu, "ï");
  // French never writes e' as an elision; the one exception is the end of a 'quoted phrase'
  return s.replace(/[eE]'/g, (m, i, all) => /(^|[\s(])'[^']*$/.test(all.slice(0, i)) ? m : m[0] === "E" ? "É" : "é");
}
function wireAccentInput(input) {
  input.addEventListener("input", () => {
    const pos = input.selectionStart, before = input.value;
    const after = applyShorthand(before);
    if (after !== before) { input.value = after; const d = before.length - after.length; input.setSelectionRange(pos - d, pos - d); }
  });
}
const norm = s => applyShorthand(String(s)).replace(/[’`]/g, "'").replace(/\s+/g, " ").replace(/\s*'\s*/g, "'").trim().toLowerCase().replace(/[.!?]+$/, "");
const deaccent = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
// "allé(e)(s)" -> allé, allée, allés, allées
function variants(ans) {
  let out = [ans];
  while (out.some(a => /\([^)]*\)/.test(a))) {
    out = out.flatMap(a => { const m = a.match(/\(([^)]*)\)/); if (!m) return [a]; return [a.replace(m[0], ""), a.replace(m[0], m[1])]; });
  }
  return [...new Set(out)];
}
function check(user, answers) {
  const u = norm(user);
  const all = answers.flatMap(variants).map(norm);
  if (all.includes(u)) return { ok: true };
  if (u && all.map(deaccent).includes(deaccent(u))) return { ok: false, slip: true };
  return { ok: false };
}

// ---------------------------------------------------------------- storage
const KEY = "monfrancais-v1";
// Settings -> Pause saving: practice then stays in memory and is dropped at the next reload; what was saved before stays as it is
const PAUSE = KEY + "-paused";
let paused = !!localStorage.getItem(PAUSE);
const readSaved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const withDefaults = d => { d.items ||= {}; d.misses ||= []; d.log ||= []; d.tcf ||= []; d.speak ||= {}; d.settings ||= {}; d.days ||= {}; return d; };
const store = withDefaults(readSaved());
const save = () => localStorage.setItem(KEY, JSON.stringify(paused ? { ...readSaved(), settings: store.settings } : store)); // settings are kept even while paused
function setPaused(on) {
  if (on) { save(); localStorage.setItem(PAUSE, "1"); paused = true; showPaused(); toast("Saving is paused. Your saved progress is safe."); }
  else { localStorage.removeItem(PAUSE); location.reload(); } // the reload drops the practice done while paused
}
function showPaused() {
  $("#testTag").hidden = !paused; $("#pauseBtn").textContent = paused ? "Resume saving" : "Pause saving";
  $("#pauseNote").textContent = paused ? "Paused: new practice isn't saved, and it's dropped when you reload or press Resume saving. Progress from before the pause is safe." : "Your practice is saved in this browser as you go.";
}
// the app open in two windows: take over what the other one saved, so neither overwrites the other
window.addEventListener("storage", e => {
  if (e.key === PAUSE) { if (e.newValue) { paused = true; showPaused(); } else location.reload(); return; }
  if (e.key !== KEY || !e.newValue || paused) return;
  const draft = tcfDraft, d = withDefaults(readSaved());
  d.tcf = d.tcf.map(a => draft && a.date === draft.date ? draft : a); // the answer on screen stays the same object
  if (draft && store.tcf.includes(draft) && !d.tcf.includes(draft)) d.tcf.unshift(draft);
  for (const k of Object.keys(store)) delete store[k];
  Object.assign(store, d); updateBadge(); renderHome();
});
const BOX_DAYS = [0, 1, 3, 7, 21], LEARNED = 5; // box 5 = answered right after the 21-day wait: off the list
const dayStart = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d.getTime(); };
// which "Today" tile an answer counts for
const DAY_KIND = id => id.startsWith("co-") ? "co" : id.startsWith("num-") ? "num" : id.startsWith("t3:") ? "t3" : id.startsWith("ce-") ? "ce" : id.startsWith("conj:") ? "conj" : id.startsWith("dic:") ? "dic" : "fill";
function countToday(kind, ok, again) { // again: she had missed this question before, so it counts as "After Drill"
  const d = store.days[today()] ||= { right: 0, wrong: 0 }, k = (d.kinds ||= {})[kind] ||= { n: 0, right: 0 };
  k.n++; if (ok) k.right++;
  if (again) { const a = d.again ||= { n: 0, right: 0 }; a.n++; if (ok) a.right++; }
}
function record(id, ok, meta, user) {
  const it = store.items[id] ||= { right: 0, wrong: 0, box: 0, due: 0 };
  if (meta) it.meta = meta;
  const now = Date.now(), again = it.wrong > 0; it.seen = now;
  if (it.wrong > 0) { it.drills = (it.drills || 0) + 1; if (ok) it.drillsRight = (it.drillsRight || 0) + 1; }
  // a right answer moves up only when the item is due, so repeating it the same day doesn't skip the waits
  if (ok) { it.right++; if (it.wrong > 0 && it.box < LEARNED && it.due <= now) { it.box++; it.due = it.box < LEARNED ? dayStart(BOX_DAYS[it.box]) : 0; } }
  else {
    it.wrong++; it.box = 0; it.due = now; it.lastWrong = now;
    it.cat = categorise(id, user); store.misses.push({ at: now, id, cat: it.cat }); store.misses = store.misses.slice(-500);
  }
  const d = store.days[today()] ||= { right: 0, wrong: 0 };
  ok ? d.right++ : d.wrong++;
  countToday(DAY_KIND(id), ok, again);
  save(); updateBadge(); refreshSoon();
}
function weakItems() { return Object.entries(store.items).filter(([, it]) => it.wrong > 0 && it.box < LEARNED && !it.off); }
function dueItems() { const now = Date.now(); return weakItems().filter(([, it]) => it.due <= now); }
function updateBadge() { const n = dueItems().length; $("#weakBadge").textContent = n ? n : ""; }
function logSession(mode, rounds) {
  store.log.unshift({ date: new Date().toLocaleString(), mode, rounds }); store.log = store.log.slice(0, 40); save(); refreshSoon();
}

// ---------------------------------------------------------------- miss patterns
const PATTERNS = {
  etre_avoir: ["être or avoir (helper choice)", "Only the 16 verbs in the être house and reflexive verbs take être."],
  participle: ["Past participles", "-er → é, -ir → i, -re → u. Learn the irregular ones: pris, fait, vu, dit, eu, été, venu."],
  agreement: ["Agreement with être", "elle est allée, ils sont venus, elles sont parties."],
  compound: ["Passé composé / plus-que-parfait", "Helper (present for passé composé, imparfait for plus-que-parfait) + participle."],
  imperfect: ["Imparfait", "nous form minus -ons, then -ais, -ais, -ait, -ions, -iez, -aient."],
  future_cond: ["Future and conditional", "Infinitive or irregular stem, then the ending."],
  present: ["Present-tense forms", "Check the subject first, then the ending."],
  subjunctive: ["Subjunctive", "After il faut que, vouloir que and similar."],
  verbs: ["Other verb forms", "Imperative, gérondif, infinitive and futur proche."],
  articles: ["Gender and articles", "Learn each noun with un or une."],
  adjectives: ["Adjectives, possessives, demonstratives", "Match the gender and number of the noun."],
  pronouns: ["Pronouns", "Object, relative and possessive pronouns."],
  prepositions: ["Prepositions and time words", "Learn the preposition with its phrase."],
  linking: ["Connectors and conjunctions", "Decide what the link means: cause, contrast, time."],
  si: ["Si clauses", "si + présent → futur; si + imparfait → conditionnel. Never a futur or conditionnel right after si."],
  numbers: ["Numbers and time", "Say it out loud, then write it. Watch 60s/70s and 80s/90s."],
  questions: ["Questions and negation", "ne … pas goes around the verb."],
  accents: ["Accents", "The letters were right; an accent was missing or wrong."],
  dictation: ["Dictation", "Play it slowly and write each word. Then check the endings: s, e, ent."],
  listening: ["Compréhension orale", "Play it slowly first, then at normal speed, before you look at the choices."],
  reading: ["Compréhension écrite", "Read the question first, then find the words in the text that answer it."],
  other: ["Other", "Read the explanation on each one."]
};
const LESSON_PATTERN = [
  [/avoir ou être/i, "etre_avoir"], [/passé composé|plus-que-parfait/i, "compound"], [/imparfait/i, "imperfect"],
  [/futur proche/i, "verbs"], [/futur|conditionnel/i, "future_cond"], [/subjonctif/i, "subjunctive"],
  [/présent|pronominaux/i, "present"], [/impératif|gérondif|infinitif/i, "verbs"], [/articles/i, "articles"],
  [/pronoms|cod|coi|qui et que/i, "pronouns"], [/adjectifs|comparatifs|superlatifs|adverbes/i, "adjectives"],
  [/conjonctions|connecteurs/i, "linking"], [/prépositions|depuis|il y a/i, "prepositions"],
  [/nombres|heure/i, "numbers"], [/question|interrogatifs|négation/i, "questions"]
];
const AUXES = [...AUX_AVOIR, ...AUX_ETRE];
function categorise(id, user) {
  const it = itemFromId(id); if (!it) return "other";
  if (it.kind === "mcq") return id.startsWith("co-") ? "listening" : "reading";
  if (it.kind === "num") return "numbers";
  if (it.kind === "t3") return "listening";
  if (it.kind === "dic") return user && dicCheck(user, it.data).slip ? "accents" : "dictation";
  const d = it.kind === "form" ? it : it.data;
  const answers = it.kind === "form" ? formAnswers(VERB[it.verb], it.tense, it.person) : d.answers;
  const u = norm(user || "");
  if (u && check(user, answers).slip) return "accents";
  if (d.pattern) return d.pattern;
  const byLesson = d.lesson ? (LESSON_PATTERN.find(([re]) => re.test(d.lesson)) || [])[1] : null;
  const tense = d.tense;
  const compound = tense === "passe_compose" || tense === "pluperfect" || byLesson === "compound" || byLesson === "etre_avoir";
  if (compound) {
    const forms = answers.flatMap(variants).map(norm);
    const words = forms[0].split(" "), uw = u.split(" ");
    const aAux = words.find(w => AUXES.includes(w)), uAux = uw.find(w => AUXES.includes(w));
    if (aAux && uAux && AUX_ETRE.includes(aAux) !== AUX_ETRE.includes(uAux)) return "etre_avoir";
    if (u && aAux && words.length > 1) {
      const base = s => deaccent(s).replace(/(es|e|s)$/, "");
      const part = words[words.length - 1], uPart = uw[uw.length - 1];
      if (uw.length > 1 && base(part) !== base(uPart)) return "participle";
      if (uw.length > 1 && AUX_ETRE.includes(aAux) && !forms.some(f => f.split(" ").pop() === uPart)) return "agreement";
      if (uw.length === 1) return "compound";
    }
    return byLesson === "etre_avoir" ? "etre_avoir" : "compound";
  }
  if (tense === "imperfect") return "imperfect";
  if (tense === "future" || tense === "conditional") return "future_cond";
  if (tense === "present") return "present";
  if (tense === "subjunctive") return "subjunctive";
  return byLesson || "other";
}
// misses recorded before patterns existed: sort them by the item alone
if (!store.backfilled) {
  setTimeout(() => {
    const logged = new Set(store.misses.map(m => m.id));
    for (const [id, it] of Object.entries(store.items))
      if (!logged.has(id)) for (let i = 0; i < it.wrong; i++) store.misses.push({ at: it.lastWrong || Date.now(), id, cat: categorise(id) });
    store.backfilled = true; save(); refreshSoon();
  });
}
function patternSummary(days = 30) {
  const since = Date.now() - days * DAY, out = {};
  for (const m of store.misses) if (m.at >= since && !store.items[m.id]?.off) {
    const p = out[m.cat] ||= { cat: m.cat, n: 0, ids: new Set() }; p.n++; p.ids.add(m.id);
  }
  return Object.values(out).sort((a, b) => b.ids.size - a.ids.size);
}
function renderReview() {
  const box = $("#review"); box.innerHTML = "";
  const rows = patternSummary();
  if (!rows.length) return;
  box.append(h("h3", { style: "margin-top:16px" }, "What to review (last 30 days)"));
  for (const r of rows.slice(0, 6)) {
    const [name, advice] = PATTERNS[r.cat] || PATTERNS.other;
    box.append(h("div", { class: "reviewrow" }, h("div", {}, h("b", {}, name), h("div", { class: "muted small" }, advice)),
      h("span", {}, `${r.ids.size} item${r.ids.size > 1 ? "s" : ""}`),
      h("button", { onclick: () => {
        const items = [...r.ids].map(itemFromId).filter(Boolean);
        $("#weakBox").open = false;
        runSession($("#weakArea"), uniqueItems(shuffle(items)).slice(0, 15), { mode: `Review: ${name}`, onDone: () => renderWeak() });
        $("#weakArea").scrollIntoView({ behavior: "smooth" });
      } }, "Drill")));
  }
}

// ---------------------------------------------------------------- "only what I've studied"
const TENSE_TOPIC = { passe_compose: "Le Passé Composé", imperfect: "L'Imparfait", pluperfect: "Le Plus-Que-Parfait", future: "Le Futur Simple", conditional: "Le Conditionnel Présent", subjunctive: "Le Subjonctif Présent" };
// lesson -> the topic that unlocks it when practice is limited to chosen topics (window.TICKED; not used here)
const LESSON_TOPIC = {
  "Les articles": "Definite & Indefinite Articles", "La négation": "Negative Sentences", "Les questions": "Interrogative Sentences",
  "Les mots interrogatifs": "Interrogative Words", "Il y a": "Il y a", "Les prépositions de lieu": "Prepositions of Location",
  "Les adjectifs descriptifs": "Descriptive Adjectives", "Les adjectifs possessifs": "Possessive Adjectives", "L'heure": "Telling the Time",
  "Le futur proche": "Le Futur Proche", "Les connecteurs": "Basic Connectors", "Le présent – 1st group verbs": "Le Présent Simple",
  "Le présent – 2nd group verbs": "Le Présent Simple", "Le présent – 3rd group verbs": "Le Présent Simple",
  "Le passé composé – 1st group verbs": "Le Passé Composé", "Le passé composé – 2nd group verbs": "Le Passé Composé",
  "Le passé composé – 3rd group verbs": "Le Passé Composé", "Le passé composé – avoir ou être": "Le Passé Composé",
  "Les verbes pronominaux": "Reflexive Verbs", "L'imparfait": "L'Imparfait", "Le Passé Composé et l'Imparfait": "Le Passé Composé vs L'Imparfait",
  "Le COD (Complément d'Objet Direct)": "COD & Direct Object Pronouns", "Le COI (Complément d'Objet Indirect)": "COI & Indirect Object Pronouns",
  "Les Comparatifs": "Comparatives", "Les Superlatifs": "Superlatives", "Les Nombres de 100 à 1 000 000 000": "Numbers 100–1,000,000,000",
  "Les Adjectifs Démonstratifs": "Demonstrative Adjectives", "Les Pronoms Démonstratifs": "Demonstrative Pronouns", "Le Futur Simple": "Le Futur Simple",
  "Les Adverbes de Fréquence": "Adverbs of Frequency", "L'Impératif": "L'Impératif", "Le Gérondif": "Le Gérondif", "Les Nombres Ordinaux": "Ordinal Numbers",
  "Les Adverbes de Manière": "Adverbs of Manner", "Les Pronoms Possessifs": "Possessive Pronouns", "Qui et Que": "Relative Pronouns: qui & que",
  "Les Articles Partitifs": "Partitive Articles", "Le Plus-que-parfait": "Le Plus-Que-Parfait",
  "Le Plus-que-parfait et le Passé Composé": "Le Passé Composé vs Le Plus-Que-Parfait", "Le Conditionnel Présent": "Le Conditionnel Présent",
  "Le Futur Simple et le Conditionnel Présent": "Le Futur Simple vs Le Conditionnel Présent", "Le Subjonctif Présent": "Le Subjonctif Présent",
  "L'Indicatif et le Subjonctif": "L'Indicatif vs Le Subjonctif", "Les Conjonctions de Coordination": "Coordinating Conjunctions",
  "Les Conjonctions de Subordination": "Subordinating Conjunctions", "Les Conjonctions de Temps": "Temporal Conjunctions",
  "Les Pronoms Relatifs": "Relative Pronouns: qui, que, dont, où & lequel", "L'Infinitif": "Infinitive Constructions",
  "Verb + à, de or nothing": "Infinitive Constructions", "lui, leur, y or en": ["The Pronoun y", "The Pronoun en"],
  "dont, auquel, duquel…": ["Relative Pronoun: auquel", "Relative Pronoun: duquel"], "si + présent → futur": "Le Futur Simple",
  "si + imparfait → conditionnel": ["L'Imparfait", "Le Conditionnel Présent"], "Subjonctif or indicatif?": "L'Indicatif vs Le Subjonctif"
};
const STUDIED = new Set([...(window.TICKED || []), ...(window.STUDIED || [])]); // done [x]
const studied = t => STUDIED.has(t);
const scoped = () => !!store.settings.tickedOnly;
const tenseOk = t => !scoped() || t === "present" || studied(TENSE_TOPIC[t]);
// until Le Présent Simple is studied, only être, avoir and aller
const verbOk = inf => !scoped() || studied("Le Présent Simple") || ["être", "avoir", "aller"].includes(inf);
const fillOk = d => !scoped() || (d.lesson ? [LESSON_TOPIC[d.lesson]].flat().every(studied) : tenseOk(d.tense) && verbOk(d.verb));
function conjTenses() {
  const sel = store.settings.conjTenses || ["passe_compose", "imperfect"];
  return sel.filter(tenseOk);
}
// grey out what the switch leaves out; her own choice stays in the settings and comes back when the switch is off
function lockChips() {
  const lock = (box, key, all, ok) => {
    const chosen = store.settings[key] || all;
    $$("label.chip", $(box)).forEach(c => {
      const i = $("input", c), off = !ok(i.value), on = !off && chosen.includes(i.value);
      i.disabled = off; i.checked = on; c.classList.toggle("on", on); c.classList.toggle("locked", off); c.title = off ? "Not studied yet" : "";
    });
  };
  lock("#conjTenses", "conjTenses", ["passe_compose", "imperfect"], tenseOk); lock("#fillTenses", "fillTenses", Object.keys(TENSES), tenseOk);
  lock("#fillLessons", "fillLessons", window.LESSONS.map(x => x.lesson), lesson => fillOk({ lesson }));
}
function setupScope() {
  const upd = () => {
    $$(".scopeToggle").forEach(c => c.checked = scoped());
    lockChips(); const allowed = Object.keys(TENSES).filter(tenseOk).map(t => TENSES[t]).join(", ");
    $$(".scopeNote").forEach(n => n.textContent = scoped() ? `Tenses so far: ${allowed}.` : "");
    if (!$("#dicArea").firstChild) setupDictation(); $("#conjGroups").dispatchEvent(new Event("chipchange")); $("#fillSources").dispatchEvent(new Event("chipchange"));
  };
  $$(".scopeToggle").forEach(c => c.onchange = () => { store.settings.tickedOnly = c.checked; save(); upd(); });
  upd();
}

// ---------------------------------------------------------------- speech out (free, built into the browser/OS)
let voices = [];
function loadVoices() {
  voices = speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith("fr"));
  const sel = $("#voiceSel"); sel.innerHTML = "";
  if (!voices.length) { sel.append(h("option", {}, "No French voice found")); return; }
  const pref = store.settings.voice || (voices.find(v => /am[ée]lie/i.test(v.name)) || voices.find(v => v.lang === "fr-CA") || voices[0]).name;
  for (const v of voices) sel.append(h("option", { value: v.name, selected: v.name === pref }, `${v.name} (${v.lang})`));
}
let playing = null; // { btn, label, paused } for the button whose audio is on
let speech = 0, held = null; // speech: number of the current clip; held: a line waiting because she paused during a gap
const LINE_PAUSE = 1200; // ms of silence before every line of a text with several lines
function resetPlaying() {
  if (playing) { playing.btn.textContent = playing.label; playing = null; }
}
function stopSpeech() {
  speech++; held = null;
  resetPlaying();
  speechSynthesis.cancel();
  speechSynthesis.resume(); // a paused engine would otherwise stay silent for the next clip
}
function speak(text, rate, onDone) {
  stopSpeech();
  const mine = speech, live = () => mine === speech;
  const v = voices.find(v => v.name === ($("#voiceSel").value || store.settings.voice));
  const lines = String(text).split(/\n+/).map(l => l.replace(/il\/elle\/on/g, "il").replace(/ils\/elles/g, "ils").replace(/\([^)]*\)/g, "").replace(/•/g, "").replace(/_+/g, "").trim()).filter(l => /[\p{L}\d]/u.test(l));
  const finish = () => { if (live() && onDone) onDone(); };
  const sayLine = i => {
    if (!live()) return;
    if (i >= lines.length) return finish();
    // long lines go sentence by sentence: browsers can cut off one very long utterance
    const parts = lines[i].length > 300 ? lines[i].split(/(?<=[.!?])\s+/).filter(s => /\p{L}/u.test(s)) : [lines[i]];
    speak.queue = parts.map((p, k) => { // keep references so Chrome doesn't drop the end event
      const u = new SpeechSynthesisUtterance(p);
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "fr-FR";
      u.rate = rate || store.settings.rate || 0.85;
      u.onerror = finish;
      if (k === parts.length - 1) u.onend = () => { if (live()) i + 1 < lines.length ? gap(i + 1) : finish(); };
      return u;
    });
    speak.current = speak.queue.at(-1);
    speak.queue.forEach(u => speechSynthesis.speak(u));
  };
  const gap = i => setTimeout(() => {
    if (!live()) return;
    if (playing?.paused) held = () => sayLine(i); else sayLine(i);
  }, LINE_PAUSE);
  lines.length > 1 ? gap(0) : sayLine(0);
}
// the 🔊 Listen buttons in Conjugations and Fill in the blanks: slower than the speed in Settings
const slowly = () => Math.max(0.5, (store.settings.rate || 0.85) * 0.75);
function listenBtn(text, label = "🔊 Listen", rate) {
  const btn = h("button", { type: "button", onclick: () => {
    if (playing && playing.btn === btn) {
      playing.paused = !playing.paused;
      if (playing.paused) speechSynthesis.pause();
      else { speechSynthesis.resume(); const go = held; held = null; if (go) go(); }
      btn.textContent = playing.paused ? "▶ Resume" : "⏸ Pause";
      return;
    }
    const mine = { btn, label, paused: false };
    speak(typeof text === "function" ? text() : text, typeof rate === "function" ? rate() : rate, () => { if (playing === mine) resetPlaying(); });
    playing = mine; btn.textContent = "⏸ Pause";
  } }, label);
  return btn;
}

// ---------------------------------------------------------------- speech in (browser speech recognition)
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
// Listens until stop() or abort() is called. Chrome ends a recognition by itself after a silence, so it is started again.
function recognise({ onInterim, onFinal, onEnd }) {
  if (!SR) { toast("Speech recognition isn't available in this browser. Use Chrome."); return null; }
  let r, stopped = false, failed = 0, interim = "";
  const begin = () => {
    r = new SR();
    r.lang = store.settings.recLang || "fr-FR";
    r.interimResults = true; r.maxAlternatives = 5; r.continuous = true;
    r.onresult = e => {
      failed = 0; interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) onFinal && onFinal([...res].map(a => a.transcript.trim()));
        else interim += res[0].transcript;
      }
      onInterim && onInterim(interim);
    };
    r.onerror = e => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      // these can't recover by starting again; a network hiccup gets a few more tries
      if (["not-allowed", "service-not-allowed", "audio-capture", "language-not-supported"].includes(e.error) || ++failed > 3) {
        stopped = true; toast(e.error === "not-allowed" ? "Microphone blocked. Allow it in the address bar." : "Recording stopped. Speech error: " + e.error);
      }
    };
    r.onend = () => {
      // words still unconfirmed when Chrome cut off are kept
      if (interim.trim() && !rec.dropped) onFinal && onFinal([interim.trim()]);
      interim = "";
      if (!stopped) { try { begin(); return; } catch { toast("Recording stopped. Press the button to start again."); } }
      onEnd && onEnd();
    };
    r.start();
  };
  const rec = { dropped: false, stop() { stopped = true; r.stop(); }, abort() { stopped = true; rec.dropped = true; r.abort(); } };
  begin();
  return rec;
}

// ---------------------------------------------------------------- colouring conjugations
function splitPron(form) {
  for (const p of ["ils/elles ", "il/elle/on ", "il ", "nous ", "vous ", "tu ", "je ", "j'"]) if (form.startsWith(p)) return [p.trim() === "j'" ? "j'" : p.trim(), form.slice(p.length)];
  return ["", form];
}
// "ils ont" -> "ont". The space is required, so ont, jette or tuer never lose their first letters
const dropPronoun = s => s.trim().replace(/^(?:(?:je|tu|il\/elle\/on|ils\/elles|ils|elles|il|elle|on|nous|vous)\s+|j\s*['’]\s*)/i, "");
// falloir and pleuvoir only have an il form
const personsOf = v => v.impersonal ? [2] : [0, 1, 2, 3, 4, 5];
// every accepted spelling of one form (payer: je paie or je paye)
function formAnswers(v, tense, p) {
  const rest = splitPron(v.tenses[tense][p])[1];
  return v.inf === "payer" && rest.startsWith("pai") ? [rest, rest.replace("pai", "pay")] : [rest];
}
function commonPrefix(arr) {
  if (!arr.length) return "";
  let p = arr[0];
  for (const s of arr) while (!s.startsWith(p)) p = p.slice(0, -1);
  return p;
}
function colourForms(verb, tense) {
  const forms = verb.tenses[tense].filter(Boolean);
  if (verb.impersonal) return forms.map(f => `il <span class="c-irr">${esc(f.slice(3))}</span>`);
  const rests = forms.map(f => splitPron(f)[1]);
  const irregular = /irregular/.test(verb.group);
  if (tense === "passe_compose" || tense === "pluperfect") {
    return forms.map(f => {
      const [p, rest] = splitPron(f); const [aux, ...part] = rest.split(" "); const pp = part.join(" ");
      const m = pp.match(/^(.*?)(é|i|u)?((?:\([^)]*\)|s)*)$/);
      let partHtml;
      if (irregular && !/^(allé|parti|sorti)/.test(pp)) partHtml = `<span class="c-irr">${esc(pp)}</span>`;
      else partHtml = esc(m[1]) + `<span class="c-end">${esc((m[2] || "") + (m[3] || ""))}</span>`;
      return `${esc(p)} <span class="c-aux">${esc(aux)}</span> ${partHtml}`;
    });
  }
  const stem = commonPrefix(rests.map(r => r.replace(/\(.*\)/, "")));
  return forms.map((f, i) => {
    const [p, rest] = splitPron(f);
    const sp = p === "j'" ? "j'" : p + " ";
    if (!stem) return sp + `<span class="c-irr">${esc(rest)}</span>`;
    const st = rest.slice(0, stem.length), end = rest.slice(stem.length);
    return sp + (irregular ? `<span class="c-irr">${esc(st)}</span>` : esc(st)) + `<span class="c-end">${esc(end)}</span>`;
  });
}
function conjTableEl(verb, tense, highlight) {
  if (!verb || !verb.tenses[tense]) return null;
  const html = colourForms(verb, tense);
  return h("div", {},
    h("div", { class: "muted small" }, `${verb.emoji} ${verb.inf} — ${TENSES[tense]}`),
    h("div", { class: "conjtable", html: html.map((x, i) => `<div${highlight === personsOf(verb)[i] ? ' style="background:#000"' : ""}>${x}</div>`).join("") }));
}

// ---------------------------------------------------------------- tips (target her error families)
// why this accent? One tip for each letter that differs between what she wrote and the answer
function accentTips(user, answer) {
  const u = norm(user).normalize("NFC"), a = norm(answer).normalize("NFC"), tips = [];
  if (u.length !== a.length) return tips;
  for (let i = 0; i < a.length; i++) if (u[i] !== a[i]) {
    const start = a.slice(0, i).search(/[\p{L}]*$/u), end = i + a.slice(i).match(/^[\p{L}]*/u)[0].length;
    tips.push("Accent: " + accentRule(a[i], u[i], a.slice(start, end), i - start));
  }
  return [...new Set(tips)];
}
const SMALL_WORDS = {
  "à": "à means to or at. a (no accent) means has. Test: if avait fits, there's no accent.", "a": "a means has, so no accent. à means to or at. Test: if avait fits, there's no accent.",
  "là": "là means there. la means the, her or it.", "la": "la means the, her or it, so no accent. là means there.",
  "où": "où means where or when. ou (no accent) means or.", "ou": "ou means or, so no accent. où means where.",
  "dû": "dû is the participle of devoir. du (no accent) means some or of the.", "du": "du means some or of the, so no accent. dû is the participle of devoir.",
  "déjà": "déjà has both accents: é, then à at the end.", "êtes": "vous êtes keeps the ê of être. The other present forms (suis, es, est, sommes, sont) have no accent.",
  "être": "être always has ê.", "même": "même always has ê."
};
function accentRule(right, wrong, w, i) {
  const next = w.slice(i + 1), V = "aàâeéèêëiîïoôuùûy", silentE = new RegExp(`^[^${V}]+e(s|nt)?$`), show = `${w}: `;
  if (SMALL_WORDS[w]) return SMALL_WORDS[w];
  if (/^(le|la|les)?(n|v)ôtres?$/.test(w)) return `${show}ô when it means ours or yours (le nôtre, le vôtre). notre and votre before a noun have no accent.`;
  if (/^(n|v)otre$/.test(w)) return `${show}no accent before a noun. ô is for le nôtre, le vôtre (ours, yours).`;
  if (right === "ç") return `${show}ç before a, o or u keeps the "s" sound. Without it, c sounds like "k".`;
  if (right === "c") return /^[eéèêiîy]/.test(next) ? `${show}no cedilla, because c already sounds like "s" before e and i. ç is only for a, o, u.` : `${show}plain c, because it sounds like "k" here. ç would make it an "s".`;
  if (right === "è") return next === "s" ? `${show}è before a final -s, as in très and après.` : /^i?[^aàâeéèêëiîïoôuùûy]+e/.test(next) ? `${show}è, because the e in the next syllable is silent. é goes before a syllable you hear, or at the end of a word.` : `${show}this word has è. Learn it with the word.`;
  if (right === "é") {
    if (/^(e|s|es)?$/.test(next)) return `${show}é at the end, because you hear "ay". A plain final -e is silent${wrong === "è" ? ", and è is never the last sound" : ""}.`;
    if (i === 0) return `${show}é at the start of a word, as in école and étudier.`;
    return silentE.test(next) ? `${show}this word has é. Learn it with the word.` : `${show}é, because you hear the next syllable. è goes before a silent e (mère, j'achète).`;
  }
  if (right === "ê") return `${show}ê. It often marks an old s (forêt, forest). Learn it with the word.`;
  if (right === "î" && /(na|conna)$/.test(w.slice(0, i))) return `${show}î before t. Without a t after it, there's no accent: je connais.`;
  if (right === "i" && /(na|conna)$/.test(w.slice(0, i))) return `${show}no accent here. This verb has î only before t: il connaît.`;
  if (right === "e") {
    if (/^(s|nt)?$/.test(next)) return `${show}a final -e${next} is silent, so no accent.${next === "nt" ? "" : ` -é${next} is a sound you hear, as in j'ai parlé.`}`;
    if (/^(r|z|t)$/.test(next)) return `${show}no accent: -${"e" + next} at the end already makes the sound.`;
    if (/^([^aeiouy])\1/.test(next)) return `${show}no accent before a double consonant. The double letter already gives the "è" sound.`;
    if (/^[^aàâeéèêëiîïoôuùûy]{2}/.test(next)) return `${show}no accent on this e, because two consonants come after it.`;
    return `${show}no accent on this e.${/^[^aàâeéèêëiîïoôuùûy](?!e(s|nt)?$)/.test(next) ? " You hear the next syllable, so it stays a weak e: nous achetons, but j'achète." : ""}`;
  }
  return deaccent(right) === right ? `${show}no accent on the ${right}.` : `${show}this word has ${right}. Learn it with the word.`;
}
function tipsFor({ verb, tense, person, user, answer }) {
  const tips = [];
  const u = norm(user || ""), a = norm(answer || "");
  const isCompound = tense === "passe_compose" || tense === "pluperfect";
  const v = VERB[verb];
  const same = u && variants(a).find(x => deaccent(x) === deaccent(u));
  if (same && same !== u) tips.push(...accentTips(u, same));
  if (isCompound) {
    const uAux = u.split(" ").find(w => AUX_AVOIR.includes(w) || AUX_ETRE.includes(w));
    const aAux = a.split(" ").find(w => AUX_AVOIR.includes(w) || AUX_ETRE.includes(w));
    const needEtre = AUX_ETRE.includes(aAux), usedEtre = AUX_ETRE.includes(uAux);
    if (uAux && aAux && needEtre !== usedEtre) {
      tips.push(needEtre
        ? `${verb} is one of the 16 être verbs (or reflexive), so the helper is être, not avoir. See the être house in Guides.`
        : `${verb} is not one of the 16 être verbs, so the helper is avoir. Only the 16 and reflexive verbs take être.`);
    }
    if (needEtre && u && !/(e|s)$/.test(u.split(" ").pop() || "") && /(es|e|s)$/.test(a)) tips.push("With être, the participle agrees with the subject: add -e for a feminine subject, -s for plural.");
    const part = a.split(" ").pop();
    const uPart = u.split(" ").pop();
    if (uPart && part && !variants(part).map(deaccent).includes(deaccent(uPart))) {
      if (/prendu|apprendu|comprendu/.test(uPart)) tips.push("prendre and its family have the participle pris / appris / compris, never prendu.");
      else if (/^fais|^font/.test(uPart)) tips.push("fais / font are present-tense forms. The participle of faire is fait.");
      else if (/[éè]$/.test(uPart) && /u$|i$|is$|it$/.test(part)) tips.push(`-é is only for -er verbs. ${verb}'s participle is ${part}.`);
      else tips.push(`The participle of ${verb} is ${part}. Never put a present-tense form in the participle slot.`);
    }
    if (tense === "pluperfect") tips.push("Plus-que-parfait = helper in the imparfait (avais / étais…) + participle. It's for an action that happened before another past action.");
  }
  if (tense === "imperfect") {
    if (/ait$/.test(u) && /ais$/.test(a)) tips.push("je and tu take -ais. -ait is only for il / elle / on.");
    if (/ais$/.test(u) && /ait$/.test(a)) tips.push("il / elle / on takes -ait (with a t). -ais is for je and tu.");
    if (/ient$/.test(u) && /aient$/.test(a)) tips.push("ils / elles takes -aient: a-i-e-n-t, all five letters.");
    if (!tips.length) tips.push("Imparfait = the nous form of the present without -ons + -ais, -ais, -ait, -ions, -iez, -aient. (être is the exception: ét-)");
  }
  if (tense === "future" && !tips.length) tips.push("Futur simple = infinitive (drop the -e of -re verbs) + -ai, -as, -a, -ons, -ez, -ont. Irregular stems: ser-, aur-, ir-, fer-, pourr-, voudr-, viendr-, verr-, devr-, saur-.");
  if (tense === "conditional" && !tips.length) tips.push("Conditionnel = the future stem + the imparfait endings: je ferais, nous serions, ils auraient.");
  if (tense === "subjunctive" && !tips.length) tips.push("Subjonctif = the ils form of the present without -ent, + -e, -es, -e, -ent. nous and vous look like the imparfait: que nous parlions. Irregular: être, avoir, aller, faire, pouvoir, savoir, vouloir.");
  if (tense === "present" && v && /irregular/.test(v.group) && !tips.length) tips.push(`${verb} is irregular in the present: learn its six forms as a set (see the table).`);
  if (tense === "present" && /-er/.test(v?.group || "") && /s$/.test(u) && /e$/.test(a) && person !== 1) tips.push("-er verbs: je and il take -e (no s). Only tu takes -es.");
  return [...new Set(tips)];
}

// ---------------------------------------------------------------- exercise engine (shared by all drills)
/* An exercise item:
   { kind: "form", id, verb, tense, person }            one conjugated form
   { kind: "table", verb, tense }                       six forms
   { kind: "fill", id, data: {prompt, answers, clue, english, tense, verb, tip, instruction, lesson} } */
// two items with the same key look like the same question, so one run never has both
const itemKey = x => x.kind === "table" ? `${x.verb}:${x.tense}` : x.kind === "fill" ? norm(x.data.prompt) : x.kind === "t3" ? norm(x.data.q) : x.id; // dictation: every sentence has its own id
const uniqueItems = items => [...new Map(items.map(x => [itemKey(x), x]).reverse()).values()].reverse(); // keeps the first of each
function runSession(area, items, { mode, onDone, again = "Another round" }) {
  area.innerHTML = "";
  items = uniqueItems(items);
  const queue = [...items];
  const results = { right: 0, total: 0, firstTry: 0, misses: [] };
  let idx = 0, total = items.length;
  const exEl = h("div"), foot = h("div", { class: "exfoot" }, h("button", { onclick: () => finish(true) }, "End practice"));
  area.append(h("div", { class: "ex" }, exEl, foot));
  // one line of the summary; q is a node or text, id finds the pattern and the guide
  const missed = (id, user, answer, q, tip) => results.misses.push({ id, user, answer, q, tip, cat: categorise(id, user) });

  function next() {
    if (!queue.length) return finish();
    const item = queue.shift(); idx++;
    render(item);
  }
  function header(item) {
    return [h("div", { class: "exhead" }, h("span", {}, `Question ${Math.min(idx, total)} of ${total}`), h("span", {}, `${queue.length ? `${queue.length} more after this` : "Last one"} · ${results.right} right`)),
      h("div", { class: "progressbar" }, h("div", { style: `width:${Math.min(100, (idx - 1) / total * 100)}%` }))];
  }
  function finish(ended) { // ended: she pressed End practice
    stopSpeech(); foot.remove(); exEl.innerHTML = "";
    const n = results.total, pct = n ? Math.round(results.firstTry / n * 100) : 0, left = total - n;
    exEl.append(h("h2", {}, ended ? "Practice ended" : "Round complete"), h("p", { class: "score" }, `${results.firstTry} / ${n}`),
      h("p", { class: "muted" }, !n ? "You ended before answering anything, so there's nothing to score." : `First-try score ${pct}%.${ended && left > 0 ? ` You answered ${n} of ${total} questions; the rest aren't counted.` : ""} ${results.misses.length ? "Anything you missed is now in Weak spots." : "No mistakes!"}`),
      h("div", { class: "actions" }, h("button", { class: "primary", onclick: () => onDone && onDone(true) }, again), h("button", { onclick: () => showView("weak") }, "Weak spots")));
    if (results.misses.length) exEl.append(missSummary(results.misses));
    if (n) logSession(mode + (ended ? ", ended early" : ""), `${results.firstTry}/${n}`);
    if (area.id === "compArea") renderPool();
    if (ended) area.scrollIntoView({ block: "nearest" });
  }

  function render(item) {
    exEl.innerHTML = ""; exEl.append(...header(item));
    if (item.kind === "table") return renderTable(item);
    if (item.kind === "mcq") return renderMcq(item);
    if (item.kind === "num") return renderNum(item);
    if (item.kind === "dic") {
      item.next = next;
      return renderDictation(item, exEl, (ok, user, tip) => { record(item.id, ok, { kind: "dic" }, user); results.total++; if (ok) { results.right++; results.firstTry++; } else missed(item.id, user, item.data.text, item.data.en, tip); });
    }
    if (item.kind === "t3") {
      item.next = next;
      return renderT3(item, exEl, (ok, detail) => { record(item.id, ok, { kind: "t3" }, detail); results.total++; if (ok) { results.right++; results.firstTry++; } else missed(item.id, detail, "", item.data.q, ""); });
    }
    return renderSingle(item);
  }

  // ---- listening / reading question with four choices
  function renderMcq(item) {
    const d = item.data, listening = d.id.startsWith("co-");
    exEl.append(h("div", { class: "muted small" }, `${listening ? "Compréhension orale" : "Compréhension écrite"} · ${d.level}`));
    const text = h("div", { class: "model" }, d.text);
    if (listening) exEl.append(h("div", { class: "actions" }, listenBtn(d.text, "🔊 Play"), listenBtn(d.text, "🐢 Slow", 0.65)));
    else exEl.append(text);
    exEl.append(h("div", { class: "question" }, d.q));
    const fb = h("div");
    const btns = shuffle([d.a, ...d.w]).map(o => h("button", { type: "button", class: "option", onclick: e => answer(o, e.currentTarget) }, o));
    exEl.append(h("div", { class: "options" }, ...btns), fb);
    function answer(o, btn) {
      const ok = o === d.a;
      record(item.id, ok, { kind: "mcq" }, o);
      results.total++; if (ok) { results.right++; results.firstTry++; } else missed(item.id, o, d.a, d.q, d.why);
      btns.forEach(b => { b.disabled = true; if (b.textContent === d.a) b.classList.add("ok"); });
      if (!ok) btn.classList.add("bad");
      const nextBtn = h("button", { class: "primary", onclick: () => { stopSpeech(); next(); } }, "Next →");
      fb.append(h("div", { class: "feedback " + (ok ? "ok" : "bad") }, h("h3", {}, ok ? "Right!" : "Not quite"),
        h("div", { class: "tip" }, d.why), listening ? text : null, h("div", { class: "english" }, d.en)),
        h("div", { class: "actions" }, nextBtn));
      nextBtn.focus();
    }
  }

  // ---- hear a number, type it
  function renderNum(item) {
    const d = item.data, k = NUMBER_KINDS[d.type];
    const play = listenBtn(d.text, "🔊 Play", 1), inp = h("input", { class: "ans", autocomplete: "off", spellcheck: "false" });
    const checkBtn = h("button", { class: "primary", onclick: doCheck }, "Check"), actions = h("div", { class: "actions" }, checkBtn), fb = h("div");
    exEl.append(h("div", { class: "muted small" }, `Numbers · ${k.name}`), h("div", { class: "actions" }, play, listenBtn(d.text, "🐢 Slow", 0.65)),
      h("p", { class: "clue" }, k.hint), inp, actions, fb);
    inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); doCheck(); } });
    play.addEventListener("click", () => inp.focus()); // audio starts only when she presses Play
    inp.focus();
    function doCheck() {
      if (inp.disabled) return;
      if (!inp.value.trim()) return toast("Type what you heard. A guess is fine.");
      const ok = k.ok(inp.value, d.value);
      record(item.id, ok, { kind: "num" }, inp.value);
      results.total++; if (ok) { results.right++; results.firstTry++; } else missed(item.id, inp.value, d.show, `You heard: ${d.text}`, numberTip(d));
      inp.disabled = true; inp.classList.add(ok ? "ok" : "bad"); checkBtn.remove();
      const nextBtn = h("button", { class: "primary", onclick: () => { stopSpeech(); next(); } }, "Next →");
      fb.append(h("div", { class: "feedback " + (ok ? "ok" : "bad") }, h("h3", {}, ok ? "Right!" : "Not quite"), h("div", {}, h("b", {}, d.show), " = " + d.text), ok ? null : h("div", { class: "tip" }, numberTip(d))));
      actions.append(nextBtn); nextBtn.focus();
    }
  }

  // ---- six-form table
  function renderTable(item) {
    const v = VERB[item.verb];
    const persons = personsOf(v), forms = persons.map(p => v.tenses[item.tense][p]);
    exEl.append(h("div", { class: "verbhead" }, h("div", { class: "emoji" }, v.emoji),
      h("div", {}, h("div", { class: "verbname" }, v.inf, h("span", { class: "tensetag" }, TENSES[item.tense])),
        h("div", { class: "muted" }, `${v.en} · ${TENSE_EN[item.tense]} · ${v.group}`))));
    const inputs = forms.map((f, i) => {
      const [p] = splitPron(f);
      const inp = h("input", { class: "ans", autocomplete: "off", spellcheck: "false", autocapitalize: "off" });
      wireAccentInput(inp);
      const row = h("div", { class: "formrow" }, h("div", { class: "pron" }, v.impersonal ? "il" : i === 0 && p === "j'" ? "je / j'" : PRONOUNS[i]), inp, h("div", { class: "correct" }));
      exEl.append(row);
      inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); (inputs[i + 1] || checkBtn).focus(); if (!inputs[i + 1]) checkBtn.click(); } });
      return inp;
    });
    const fb = h("div");
    const checkBtn = h("button", { class: "primary", onclick: doCheck }, "Check");
    const actions = h("div", { class: "actions end" }, checkBtn, listenBtn(() => forms.join("\n"), "🔊 Listen", slowly));
    exEl.append(actions, fb);
    inputs[0].focus();
    let checked = false;
    function doCheck() {
      if (checked) return; checked = true;
      const html = colourForms(v, item.tense);
      let nOk = 0; const tips = [];
      inputs.forEach((inp, i) => {
        const person = persons[i], [, rest] = splitPron(forms[i]);
        const user = dropPronoun(inp.value);
        const r = check(user, formAnswers(v, item.tense, person));
        const id = `conj:${v.inf}:${item.tense}:${person}`;
        record(id, r.ok, { kind: "form", verb: v.inf, tense: item.tense, person }, user);
        inp.classList.add(r.ok ? "ok" : r.slip ? "slip" : "bad"); inp.disabled = true;
        inp.parentElement.querySelector(".correct").innerHTML = r.ok ? "✓" : html[i];
        if (r.ok) nOk++;
        else { const t = tipsFor({ verb: v.inf, tense: item.tense, person, user, answer: rest }); tips.push(...t); missed(id, user, forms[i], `${v.inf}, ${TENSES[item.tense]}`, t[0]); }
      });
      results.total++; if (nOk === forms.length) { results.right++; results.firstTry++; }
      fb.append(h("div", { class: "feedback " + (nOk === forms.length ? "ok" : "bad") },
        h("h3", {}, nOk === forms.length ? v.impersonal ? "Right!" : "All six right!" : `${nOk} of ${forms.length} right`),
        ...[...new Set(tips)].slice(0, 4).map(t => h("div", { class: "tip" }, t)),
        conjTableEl(v, item.tense)));
      checkBtn.remove();
      const nextBtn = h("button", { class: "primary", onclick: next }, "Next →");
      actions.prepend(nextBtn); nextBtn.focus();
    }
  }

  // ---- single answer (one form, or fill-in sentence): explain, check she understands, retype
  function renderSingle(item) {
    let prompt, answers, clue, english, tense, verb, tipList = [], person, instruction, lesson;
    if (item.kind === "form") {
      const v = VERB[item.verb]; verb = v.inf; tense = item.tense; person = item.person;
      const [p, rest] = splitPron(v.tenses[tense][person]);
      answers = formAnswers(v, tense, person);
      exEl.append(h("div", { class: "verbhead" }, h("div", { class: "emoji" }, v.emoji),
        h("div", {}, h("div", { class: "verbname" }, v.inf, h("span", { class: "tensetag" }, TENSES[tense])), h("div", { class: "muted" }, `${v.en} · ${TENSE_EN[tense]}`))));
      prompt = `${tense === "subjunctive" ? "que " : ""}${v.impersonal ? "il" : person === 0 && p === "j'" ? "je / j'" : PRONOUNS[person]} ____`;
    } else {
      const d = item.data; prompt = d.prompt; answers = d.answers; clue = d.clue; english = d.english;
      tense = d.tense; verb = d.verb; instruction = d.instruction; lesson = d.lesson; if (d.tip) tipList.push(d.tip);
      if (lesson || instruction) exEl.append(h("div", { class: "muted small" }, ...[lesson, instruction].filter(Boolean).map(t => h("div", {}, t))));
    }
    const inp = h("input", { class: "ans", autocomplete: "off", spellcheck: "false", autocapitalize: "off" });
    wireAccentInput(inp);
    const [before, after] = prompt.split("____");
    exEl.append(blankLine(before, inp, after, clue));
    let engEl = null;
    if (english) { engEl = h("div", { class: "english", style: "display:none" }, english); exEl.append(engEl); }
    const fb = h("div");
    const checkBtn = h("button", { class: "primary", onclick: doCheck }, "Check");
    const actions = h("div", { class: "actions end" }, checkBtn);
    if (engEl) actions.append(h("button", { onclick: () => engEl.style.display = "" }, "Show translation"));
    exEl.append(actions, fb);
    inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); (actions.querySelector("button.primary") || checkBtn).click(); } });
    inp.focus();
    const filled = () => before + answers[0].replace(/\([^)]*\)/g, "") + (after ?? "");
    const id = item.id, given = el => item.kind === "form" ? dropPronoun(el.value) : el.value; // "j'ai" counts as "ai", as in the full table
    let stage = "answer", explain = null; // explain: the box with the answer, hidden while she re-types it

    function doCheck() {
      if (stage === "answer") {
        const user = given(inp), r = check(user, answers);
        record(id, r.ok, item.kind === "form" ? { kind: "form", verb, tense, person } : { kind: "fill", src: item.data.source }, user);
        results.total++; if (r.ok) { results.right++; results.firstTry++; }
        inp.classList.add(r.ok ? "ok" : r.slip ? "slip" : "bad"); inp.disabled = true;
        if (engEl) { engEl.style.display = ""; actions.lastChild.remove(); } // the translation is showing, so its button goes
        checkBtn.remove();
        const v = VERB[verb];
        const fullSentence = h("div", { class: "sentence", html: esc(before) + `<span class="c-hl">${esc(answers[0])}</span>` + esc(after ?? "") });
        if (r.ok) {
          fb.append(h("div", { class: "feedback ok" }, h("h3", {}, "Right!"), item.kind === "fill" ? fullSentence : null,
            tipList.length ? h("div", { class: "tip" }, tipList[0]) : null));
          actions.prepend(h("button", { class: "primary", onclick: next }, "Next →"), listenBtn(filled, "🔊 Listen", slowly));
          actions.querySelector("button.primary").focus();
          return;
        }
        // step 3: explain, no redo yet
        // the sentence's own tip comes first; generic tips only add the accent and helper checks then
        let generic = tipsFor({ verb, tense, person, user, answer: r.slip ? answers.flatMap(variants).find(x => deaccent(norm(x)) === deaccent(norm(user))) : answers[0] });
        if (tipList.length) generic = generic.filter(t => /^Accent: |helper is/.test(t));
        const tips = r.slip ? [...generic, ...tipList] : [...tipList, ...generic];
        missed(id, user, answers.join("  or  "), item.kind === "fill" ? fullSentence.cloneNode(true) : `${verb}, ${TENSES[tense]}: ${prompt.replace(" ____", "")}`, tips[0]);
        fb.append(explain = h("div", { class: "feedback " + (r.slip ? "slip" : "bad") },
          h("h3", {}, r.slip ? "Almost: accent slip" : "Not quite"),
          h("div", {}, "You wrote: ", h("b", {}, inp.value || "(blank)")),
          h("div", {}, "Answer: ", h("b", {}, answers.join("  or  "))),
          item.kind === "fill" ? fullSentence : null,
          ...[...new Set(tips)].slice(0, 4).map(t => h("div", { class: "tip" }, t)),
          v && TENSES[tense] && v.tenses[tense] ? conjTableEl(v, tense, person) : null));
        actions.prepend(listenBtn(filled, "🔊 Listen", slowly));
        // step 4: do you understand?
        const ask = h("div", { class: "understand" }, h("b", {}, "Do you understand? "),
          h("button", { onclick: () => { ask.remove(); reenter(); } }, "Yes"),
          h("button", { onclick: () => { ask.querySelector(".more")?.remove(); ask.append(more()); } }, "No"));
        fb.append(ask);
        function more() {
          const box = h("div", { class: "more tip" });
          if (tense === "passe_compose" || tense === "pluperfect") box.append("Look at the helper first: is the verb in the être house (Guides)? Then the participle: -er → é, -ir → i, -re → u, and the irregular ones (pris, fait, vu, dit, eu, été, venu, mort, né). ");
          else if (tense === "imperfect") box.append("Take the nous form of the present (nous parlons), drop -ons (parl-), add -ais, -ais, -ait, -ions, -iez, -aient. ");
          else if (tense === "future" || tense === "conditional") box.append("Start from the infinitive (or the irregular stem), then add the ending. Future: -ai, -as, -a, -ons, -ez, -ont. Conditional: -ais, -ais, -ait, -ions, -iez, -aient. ");
          else if (tense === "subjunctive") box.append("Say the ils form (ils prennent), drop -ent (prenn-), add -e, -es, -e, -ent. For nous and vous, use the imparfait form (prenions, preniez). ");
          else box.append("Read the sentence again for its time word (hier, demain, tous les jours, si…), then pick the tense, then the person. ");
          box.append(h("button", { class: "link", onclick: () => { ask.remove(); reenter(); } }, "Got it, let me re-enter it"));
          return box;
        }
      }
    }
    // step 5: re-enter the corrected answer, with the full sentence restated
    function reenter() {
      stage = "reenter"; explain.style.display = "none";
      const peek = h("button", { onclick: () => { const hide = explain.style.display === ""; explain.style.display = hide ? "none" : ""; peek.textContent = hide ? "Show the answer" : "Hide the answer"; inp2.focus(); } }, "Show the answer");
      const inp2 = h("input", { class: "ans", autocomplete: "off", spellcheck: "false", autocapitalize: "off" }); wireAccentInput(inp2);
      const box = h("div", { class: "feedback" }, h("h3", {}, "Now type the corrected answer"),
        blankLine(before, inp2, after, clue), english ? h("div", { class: "english" }, english) : null);
      const ok = h("button", { class: "primary", onclick: () => {
        const r = check(given(inp2), answers);
        inp2.classList.add(r.ok ? "ok" : "bad");
        if (!r.ok) { toast("Not yet. Try again, or press Show the answer."); inp2.classList.remove("ok"); return; }
        box.append(h("div", { class: "tip" }, "Right."));
        ok.remove(); peek.remove(); const n = h("button", { class: "primary", onclick: next }, "Next →"); box.append(h("div", { class: "actions end" }, n)); n.focus();
      } }, "Check");
      inp2.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); (box.querySelector("button.primary") || ok).click(); } });
      box.append(h("div", { class: "actions end" }, ok, peek)); fb.append(box); inp2.focus();
    }
  }
  next();
}

// ---------------------------------------------------------------- end-of-practice summary, with a guide for each mistake
// the guide that explains this mistake, or null when none does
const IRREGULAR = ["être", "avoir", "aller", "faire", "dire", "pouvoir", "vouloir", "devoir", "savoir", "recevoir", "voir", "croire", "boire", "prendre", "venir", "revenir", "devenir", "partir", "sortir", "dormir", "ouvrir", "courir", "mourir", "mettre", "lire", "écrire", "connaître", "naître", "vivre", "suivre", "falloir", "pleuvoir"]; // similar verbs together
const LESSON_GUIDE = [
  [/^Verb \+|^lui, leur|^dont/, "g-prep"], [/^si \+/, "g-would"], [/articles/i, "g-articles"], [/COD|COI|Pronoms|Qui et Que/, "g-pron"],
  [/Adverbes|Comparatifs|Superlatifs/, "g-compare"], [/Adjectifs/i, "g-adj"], [/heure|Nombres/i, "g-num"], [/prépositions|Il y a|Depuis/i, "g-place"],
  [/négation|questions|interrogatifs/i, "g-quest"], [/Subjonctif/, "g-subj"], [/connecteurs|Conjonctions/i, "g-links"], [/Impératif|Gérondif|Infinitif|futur proche|pronominaux/i, "g-forms"]
];
function guideFor({ id, user, cat }) {
  const it = itemFromId(id); if (!it) return null;
  if (it.kind === "num") return "g-num";
  if (it.kind === "dic") return cat === "accents" ? "g-accents" : null;
  if (!["form", "fill"].includes(it.kind)) return null; // comprehension: no guide explains one listening or reading question
  const d = it.kind === "form" ? it : it.data, v = VERB[d.verb], lesson = d.lesson || "";
  const compound = /passe_compose|pluperfect/.test(d.tense), spelling = v && /spelling change|stem change/.test(v.group) && !compound;
  if (cat === "accents") return spelling ? "g-spelling" : "g-accents";
  const byLesson = LESSON_GUIDE.find(([re]) => re.test(lesson)); if (byLesson) return byLesson[1];
  if (cat === "etre_avoir" || cat === "agreement") return "g-house";
  // the right verb in another tense, or a lesson about choosing between two tenses
  const u = splitPron(norm(user || ""))[1];
  if (v && u && Object.keys(TENSES).some(t => t !== d.tense && personsOf(v).some(p => formAnswers(v, t, p).flatMap(variants).map(norm).includes(u)))) return "g-tenses";
  if (/Passé Composé et l'Imparfait|Plus-que-parfait et le|Futur Simple et le/.test(lesson)) return "g-tenses";
  if (d.tense === "conditional" && /^(pouvoir|vouloir|devoir)$/.test(d.verb)) return "g-would";
  if (cat === "subjunctive") return "g-subj";
  if (spelling) return "g-spelling";
  if (cat === "compound" && compound && v?.aux === "être") return "g-house";
  if (cat === "present" && (v?.group === "irregular" || /3rd group/.test(lesson))) return "g-irreg";
  return "g-endings";
}
const guideName = id => $(`[data-jump="${id}"]`).textContent;
function missSummary(misses) {
  const groups = Object.entries(Object.groupBy(misses, m => m.cat)).sort((a, b) => b[1].length - a[1].length);
  return h("div", { class: "misses" }, h("h2", {}, `Your mistakes (${misses.length})`), ...groups.map(([cat, list]) => h("div", { class: "feedback bad" },
    h("h3", {}, `${PATTERNS[cat][0]} · ${list.length}`), h("p", { class: "muted small" }, PATTERNS[cat][1]),
    ...list.map(m => { const g = guideFor(m); return h("div", { class: "miss" }, h("div", {}, m.q),
      h("div", {}, m.answer ? "You wrote: " : "Result: ", h("b", {}, m.user || "(blank)"), m.answer ? " · Answer: " : null, m.answer ? h("b", {}, m.answer) : null),
      m.tip ? h("div", { class: "tip" }, m.tip) : null,
      g ? h("a", { href: "#guides", class: "guidelink", onclick: e => { e.preventDefault(); visitGuide(g); } }, `📖 Guide: ${guideName(g)}`) : null); }))));
}
// open a guide from a summary, with a button that returns to that same summary
function visitGuide(id) {
  const from = $(".view.active").id.slice(5), y = window.scrollY;
  showView("guides"); openGuide(id);
  const back = $("#guideBack"); back.hidden = false;
  back.onclick = () => { activate(from); back.hidden = true; window.scrollTo(0, y); };
  window.scrollTo(0, Math.max(0, $("#" + id).offsetTop - 140));
}

// ---------------------------------------------------------------- data pools
let _fill;
function allFillItems() {
  if (_fill) return _fill;
  _fill = [...window.SENTENCES, ...window.LESSONS, ...window.EXTRA].map(d => ({ kind: "fill", id: d.id, data: d }));
  return _fill;
}
function itemFromId(id) {
  const meta = store.items[id]?.meta;
  if (id.startsWith("conj:")) { const [, verb, tense, p] = id.split(":"); if (!VERB[verb]) return null; return { kind: "form", id, verb, tense, person: +p }; }
  if (id.startsWith("num-")) return numberItem(id);
  if (id.startsWith("t3:")) return t3Item(id);
  if (id.startsWith("dic:")) return dictationItem(id);
  if (id.startsWith("fix:")) return meta?.data ? { kind: "fill", id, data: meta.data } : null; // from Check My Answer
  if (/^c[oe]-/.test(id)) { const d = window.COMP.find(x => x.id === id); return d ? { kind: "mcq", id, data: d } : null; }
  return allFillItems().find(x => x.id === id) || null;
}

// ---------------------------------------------------------------- views
function openGuide(id) { // one guide at a time; null closes them all
  $$("[data-jump]").forEach(b => { const on = b.dataset.jump === id; b.classList.toggle("on", on); b.setAttribute("aria-expanded", on); $("#" + b.dataset.jump).hidden = !on; });
}
// a reload can't bring back an open exercise, so these two pages go back to the menu
const menuFor = name => name === "comp" || name === "tcf" ? "tcfhub" : name;
function activate(name) { // switch page and menu only; showView also refreshes the page's content
  $$(".view").forEach(v => v.classList.toggle("active", v.id === "view-" + name));
  const tab = { comp: "tcfhub", tcf: "tcfhub", fill: "genhub", conj: "genhub", pron: "genhub", dic: "genhub" }[name] || name;
  $$("#nav button").forEach(b => b.classList.toggle("active", b.dataset.view === tab));
  history.replaceState(null, "", "#" + menuFor(name));
}
function showView(name) {
  activate(name); $("#guideBack").hidden = true;
  stopExam(); stopSpeech();
  if (name === "home" || name === "progress") renderHome();
  if (name === "guides") openGuide(null);
  if (name === "weak") { renderWeak(); renderHome(); }
  clearSpeak(); if (name === "pron") setupSpeak(); if (name === "dic") setupDictation();
  if (name === "tcf") renderTcfHistory(); else if (tcfRec || tcfTimer || mock) stopTcf();
  window.scrollTo(0, 0);
}

// PROGRESS
const SCORED = ["co", "num", "t3", "ce", "fill", "conj", "pron", "dic"]; // written and spoken answers and warm-ups have no right or wrong
const score = (right, n) => { // "7/8 - 88%", green from 75%, yellow from 50%, orange below
  if (!n) return "0/0";
  const p = Math.round(100 * right / n);
  return `${right}/${n} - <span class="pct ${p >= 75 ? "good" : p >= 50 ? "mid" : "low"}">${p}%</span>`;
};
function dayTotals(ts) {
  const key = localDay(ts), kinds = store.days[key]?.kinds || {}, n = (...ks) => ks.reduce((s, k) => s + (kinds[k]?.n || 0), 0);
  const tcf = store.tcf.filter(x => x.date && localDay(x.date) === key), wrote = tcf.filter(x => window.TCF.tasks[x.task]?.mode === "write").length;
  return { ts, again: store.days[key]?.again || { n: 0, right: 0 }, n: n(...SCORED), right: SCORED.reduce((s, k) => s + (kinds[k]?.right || 0), 0),
    rows: [n("co", "num", "t3"), n("ce"), wrote, tcf.length - wrote + n("warm"), n("fill"), n("conj"), n("pron"), n("dic")] };
}
// first tries, then answers to questions she had missed before; a dash when there are none
const runTiles = (tile, t) => [["Initial\u00a0Run", t.right - t.again.right, t.n - t.again.n], ["After\u00a0Drill", t.again.right, t.again.n]]
  .map(([name, right, n]) => tile(`Correct Answers (${name})`, n ? score(right, n) : "–")).join("");
function renderWeek(tile) {
  const now = (new Date(dayStart(0)).getDay() + 6) % 7, days = [0, 1, 2, 3, 4, 5, 6].map(i => dayTotals(dayStart(i - now))), // Monday to Sunday
    sum = k => days.reduce((s, d) => s + d[k], 0);
  const all = { n: sum("n"), right: sum("right"), again: { n: days.reduce((s, d) => s + d.again.n, 0), right: days.reduce((s, d) => s + d.again.right, 0) } }, max = Math.max(1, ...days.map(d => d.n)), active = days.filter(d => d.rows.some(Boolean)).length;
  const fmt = (d, o) => new Date(d.ts).toLocaleDateString("en-CA", o), short = (d, i) => fmt(d, { weekday: "short" }).replace(".", "") + (i === now ? " <span>(<b><i>Today</i></b>)</span>" : "");
  const px = v => Math.round(130 * v / max);
  const col = (d, i) => {
    const miss = d.n - d.right, say = `${fmt(d, { weekday: "long", month: "short", day: "numeric" })}: ${d.n ? Math.round(100 * d.right / d.n) + "%" : "no answers"}`;
    return `<div class="wcol" tabindex="0" role="img" aria-label="${say}"><span class="wtip">${say}</span><b>${d.n ? `${d.right}/${d.n}` : ""}</b>${miss ? `<i class="wmiss" style="height:${Math.max(2, px(miss))}px"></i>` : ""}${d.right ? `<i class="wok" style="height:${Math.max(2, px(d.right))}px"></i>` : ""}</div>`;
  };
  const names = ["Compréhension orale", "Compréhension écrite", "Expression écrite", "Expression orale", "Fill in the blanks", "Conjugations", "Pronunciation", "Dictation"];
  const row = (name, v, cls = "") => `<tr${cls}><th>${name}</th>${v.map(x => `<td>${x || "–"}</td>`).join("")}<td><b>${v.reduce((a, b) => a + b, 0) || "–"}</b></td></tr>`;
  $("#weekStats").innerHTML = `<div class="stats">` + runTiles(tile, all) + tile("Days practised", `${active} of 7`) + `</div>
    <h3>Correct answers out of questions answered, each day</h3><p class="wkey"><span><i class="wok"></i>Right</span><span><i class="wmiss"></i>Missed</span></p>
    ${all.n ? "" : `<p class="muted small">No questions answered yet this week. Each day gets one bar, with the numbers above it.</p>`}<div class="wchart">${days.map(col).join("")}</div><div class="wdays">${days.map((d, i) => `<span>${short(d, i)}</span>`).join("")}</div>
    <h3>By exercise</h3><div class="wscroll"><table class="wtable"><tr><th>Exercise</th>${days.map((d, i) => `<th>${short(d, i)}</th>`).join("")}<th>Total</th></tr>${names.map((name, k) => row(name, days.map(d => d.rows[k]))).join("")}</table></div>`;
}

// HOME
function renderHome() {
  const d = store.days[today()] || { right: 0, wrong: 0 };
  // consecutive days with any practice, written and spoken answers included, counting back from today (today may still be empty)
  const practised = new Set([...Object.keys(store.days), ...store.tcf.filter(x => x.date).map(x => localDay(x.date))]);
  let streak = 0;
  for (let i = 0; i < 3650; i++) if (practised.has(localDay(dayStart(-i)))) streak++; else if (i) break;
  const kinds = d.kinds || {}, n = k => kinds[k]?.n || 0, r = k => kinds[k]?.right || 0;
  const answered = store.tcf.filter(x => x.date && localDay(x.date) === today());
  const wrote = answered.filter(x => window.TCF.tasks[x.task]?.mode === "write").length, spoke = answered.length - wrote;
  const tile = (name, big, ...sub) => `<div class="stat"><b>${big}</b><span>${name}</span>${sub.filter(Boolean).map(s => `<small>${s}</small>`).join("")}</div>`;
  const today0 = (right, count) => count ? score(right, count) : "–"; // a dash: not practised today
  const scored = (name, k) => tile(name, today0(r(k), n(k)));
  // the small lines under a tile say what its total is made of, so one kind alone needs none
  const parts = (...list) => { const used = list.filter(([, count]) => count); return used.length > 1 ? used.map(([name, count, right]) => `${name}: ${right == null ? "" : right + "/"}${count}`) : []; };
  const part = (k, name) => [name, n(k), r(k)];
  const t = dayTotals(dayStart(0));
  $("#todayStats").innerHTML = `<div class="stats">` + tile("Weak spots due", dueItems().length) + runTiles(tile, t) + tile("Day streak", streak) +
    `</div><h3>TCF exercises</h3><div class="stats">` +
    tile("Compréhension orale", today0(r("co") + r("num") + r("t3"), n("co") + n("num") + n("t3")), ...parts(part("co", "Questions"), part("num", "Numbers"), part("t3", "Task 3 opinions"))) + scored("Compréhension écrite", "ce") +
    tile("Expression écrite", wrote || "–") + tile("Expression orale", spoke + n("warm") || "–", ...parts(["Answers", spoke], ["Task 2 warm-ups", n("warm")])) +
    `</div><h3>General exercises</h3><div class="stats">` + scored("Fill in the blanks", "fill") + scored("Conjugations", "conj") + scored("Pronunciation", "pron") + scored("Dictation", "dic") + `</div>`;
  renderWeek(tile);
  $("#streakLine").textContent = streak ? `${streak}-day streak. Keep it going.` : "Answer one question to start a streak.";
  $("#recentLog").innerHTML = store.log.length
    ? `<table class="summary"><tr><th>When</th><th>Drill</th><th>Score</th></tr>${store.log.slice(0, 3).map(l => `<tr><td class="muted">${esc(l.date)}</td><td>${esc(l.mode)}</td><td>${esc(l.rounds)}</td></tr>`).join("")}</table>`
    : `<p class="muted">No sessions yet.</p>`;
}

// CONJUGATE
const GROUPS = [
  ["regular -er", v => /^regular -er$/.test(v.group)],
  ["-er spelling/stem change", v => /spelling change|stem change/.test(v.group)],
  ["regular -ir", v => v.group === "regular -ir"],
  ["regular -re", v => v.group === "regular -re"],
  ["irregular", v => v.group === "irregular" && !v.etre16],
  ["the 16 être verbs", v => v.etre16]
];
function chipSet(container, options, selected, key) {
  container.innerHTML = "";
  for (const [val, label] of options) {
    const on = selected.includes(val);
    const c = h("label", { class: "chip" + (on ? " on" : "") }, h("input", { type: "checkbox", value: val, checked: on }), label);
    c.querySelector("input").addEventListener("change", e => { c.classList.toggle("on", e.target.checked); const was = store.settings[key] || selected; store.settings[key] = $$("input", container).filter(i => i.disabled ? was.includes(i.value) : i.checked).map(i => i.value); save(); container.dispatchEvent(new Event("chipchange")); });
    container.append(c);
  }
}
function setupConj() {
  chipSet($("#conjGroups"), GROUPS.map(g => [g[0], g[0]]), store.settings.conjGroups || ["irregular", "the 16 être verbs"], "conjGroups");
  chipSet($("#conjTenses"), Object.entries(TENSES), store.settings.conjTenses || ["passe_compose", "imperfect"], "conjTenses");
  const upd = () => { const vs = conjVerbs(); $("#conjCount").textContent = `${vs.length} verbs selected`; };
  $("#conjGroups").addEventListener("chipchange", upd); upd();
  $("#conjStart").onclick = startConj;
}
function conjVerbs() {
  const gs = store.settings.conjGroups || ["irregular", "the 16 être verbs"];
  const chosen = window.VERBS.filter(v => GROUPS.some(([name, f]) => gs.includes(name) && f(v)));
  const ok = chosen.filter(v => verbOk(v.inf));
  return ok.length || !scoped() ? ok : window.VERBS.filter(v => verbOk(v.inf));
}
function startConj() {
  const verbs = conjVerbs(); const tenses = conjTenses();
  if (!verbs.length || !tenses.length) return toast("Pick at least one verb group and one tense.");
  const format = $("input[name=conjFormat]:checked").value; const n = +$("input[name=conjLen]:checked").value;
  // weight toward things she has got wrong
  const pairs = shuffle(verbs.flatMap(v => tenses.map(t => [v, t]))).sort((a, b) => weight(b) - weight(a) + (Math.random() - .5) * 2);
  function weight([v, t]) { let w = 0; for (let p = 0; p < 6; p++) { const it = store.items[`conj:${v.inf}:${t}:${p}`]; if (it) w += it.wrong - it.right * 0.3; } return w; }
  // one form: a different person of each verb and tense in turn, so nothing comes up twice
  const people = format === "table" ? [] : pairs.map(([v]) => shuffle(personsOf(v)));
  const items = format === "table" ? pairs.map(([v, t]) => ({ kind: "table", verb: v.inf, tense: t }))
    : [0, 1, 2, 3, 4, 5].flatMap(k => pairs.flatMap(([v, t], i) => { const p = people[i][k]; return p == null ? [] : [{ kind: "form", id: `conj:${v.inf}:${t}:${p}`, verb: v.inf, tense: t, person: p }]; }));
  if (items.length < n) toast(`Only ${items.length} different question${items.length > 1 ? "s" : ""} for this choice. Pick more verbs or tenses for a longer round.`);
  $("#conjSetup").style.display = "none";
  runSession($("#conjArea"), items.slice(0, n), { mode: `Conjugate (${tenses.map(t => TENSES[t]).join(", ")})`, onDone: () => { $("#conjSetup").style.display = ""; $("#conjArea").innerHTML = ""; } });
}

// FILL
const SOURCES = [["tcf", "TCF-style sentences"], ["verbprep", "Verb + preposition"], ["sisubj", "Si and subjunctive"], ["lessons", "Grammar lessons"]];
function setupFill() {
  chipSet($("#fillSources"), SOURCES, store.settings.fillSources || ["tcf", "lessons"], "fillSources");
  const lessons = [...new Set(window.LESSONS.map(x => x.lesson))];
  chipSet($("#fillLessons"), lessons.map(l => [l, `${l} (${window.LESSONS.filter(x => x.lesson === l).length})`]), store.settings.fillLessons || lessons, "fillLessons");
  chipSet($("#fillTenses"), Object.entries(TENSES), store.settings.fillTenses || Object.keys(TENSES), "fillTenses");
  $("#lessonAll").onclick = () => { store.settings.fillLessons = lessons; save(); setupFill(); };
  $("#lessonNone").onclick = () => { store.settings.fillLessons = []; save(); setupFill(); };
  const upd = () => {
    $("#lessonGroup").style.display = (store.settings.fillSources || ["tcf", "lessons"]).includes("lessons") && lessons.length ? "" : "none";
    $("#fillCount").textContent = `${fillPool().length} questions match`;
  };
  ["#fillSources", "#fillLessons", "#fillTenses"].forEach(s => $(s).addEventListener("chipchange", upd)); upd();
  $("#fillStart").onclick = startFill; lockChips();
}
function fillPool() {
  const src = store.settings.fillSources || ["tcf", "lessons"];
  const lessons = store.settings.fillLessons; const tenses = store.settings.fillTenses || Object.keys(TENSES);
  return allFillItems().filter(x => src.includes(x.data.source) && fillOk(x.data) &&
    (x.data.source === "lessons" ? (!lessons || lessons.includes(x.data.lesson)) : x.data.lesson ? true : tenses.includes(x.data.tense)));
}
function startFill() {
  const pool = fillPool(); if (!pool.length) return toast("Nothing matches. Pick more sources or tenses.");
  const n = +$("input[name=fillLen]:checked").value;
  const w = x => { const it = store.items[x.id]; return it ? it.wrong * 2 - it.right : 0.5; };
  const items = uniqueItems(shuffle(pool).sort((a, b) => w(b) - w(a) + (Math.random() - .5) * 3)).slice(0, n);
  $("#fillSetup").style.display = "none";
  runSession($("#fillArea"), shuffle(items), { mode: "Fill in the blank", onDone: () => { $("#fillSetup").style.display = ""; $("#fillArea").innerHTML = ""; } });
}

// COMPREHENSION
let compKind = "co";
const compPool = kind => window.COMP.filter(d => d.id.startsWith(kind + "-") && (d.level !== "B2" || store.settings.b2));
const compUnseen = kind => compPool(kind).filter(d => !store.items[d.id]);
// a shuffle that gives the same order all day
function dayShuffle(list, seed) {
  let n = 2166136261; for (const c of seed) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  const rnd = () => { n = Math.imul(n ^ (n >>> 15), 2246822519) + 0x9e3779b9 | 0; return ((n ^ (n >>> 13)) >>> 0) / 4294967296; };
  return list.map(d => [rnd(), d]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
// six questions, two per level when possible: new ones first, then the ones seen longest ago
function pickSet(kind, seed) {
  const last = d => store.items[d.id]?.seen || 0;
  const order = dayShuffle(compPool(kind).filter(d => d.level !== "B2"), seed).sort((a, b) => last(a) - last(b));
  const fresh = order.filter(d => !store.items[d.id]), pool = fresh.length >= 6 ? fresh : order;
  const set = ["A1", "A2", "B1"].flatMap(l => pool.filter(d => d.level === l).slice(0, 2));
  for (const d of pool) if (set.length < 6 && !set.includes(d)) set.push(d);
  return set.sort((a, b) => a.level.localeCompare(b.level)).map(d => d.id);
}
// two B2 questions on top, when "Add B2 questions" is on
function pickB2(kind, seed) {
  const last = d => store.items[d.id]?.seen || 0;
  return dayShuffle(window.COMP.filter(d => d.level === "B2" && d.id.startsWith(kind + "-")), seed).sort((a, b) => last(a) - last(b)).slice(0, 2).map(d => d.id);
}
function todaysSet(kind) {
  store.daily ||= {};
  if (store.daily[kind]?.date !== today()) { store.daily[kind] = { date: today(), ids: pickSet(kind, today() + kind), b2: pickB2(kind, today() + kind) }; save(); }
  const { ids, b2 } = store.daily[kind];
  return store.settings.b2 ? [...ids, ...b2] : ids;
}
function renderPool() {
  const total = compPool(compKind).length, left = compUnseen(compKind).length;
  const done = todaysSet(compKind).every(id => store.items[id]);
  let msg = `${left} of ${total} questions still new.` + (done ? " Today's set is done." : "");
  if (left === 0) msg = `You've completed all ${total} questions!`;
  else if (left <= 12) msg += " You're running low.";
  $("#compPool").textContent = msg;
}
function startComp(kind, extra) {
  compKind = kind;
  const listening = kind === "co", name = listening ? "Compréhension orale" : "Compréhension écrite";
  $("#compTitle").textContent = name;
  $("#compNote").textContent = (listening
    ? "Listen, then choose the right answer. On the real exam you hear each recording once; here you can replay it. The text appears after you answer."
    : "Read the text, then choose the right answer. The translation appears after you answer.") + (store.settings.b2 ? " Today's set has 8 questions from A1 to B2 and changes every day. An extra round uses up 8 more." : " Today's set has 6 questions from A1 to B1 and changes every day. An extra round uses up 6 more.");
  const seed = String(Math.random());
  const ids = extra ? [...pickSet(kind, seed), ...(store.settings.b2 ? pickB2(kind, seed) : [])] : todaysSet(kind);
  $("#compNumbers").hidden = $("#compTask3").hidden = !listening; $("#b2Toggle").checked = !!store.settings.b2;
  showView("comp"); renderPool();
  $("#compToday").classList.toggle("primary", !extra); $("#compExtra").classList.toggle("primary", !!extra);
  runSession($("#compArea"), ids.map(itemFromId).filter(Boolean), { mode: name + (extra ? " (extra)" : ""), again: extra ? "Another extra round" : "Repeat today's set", onDone: () => startComp(kind, extra) });
}
function openSkill(skill) {
  if (skill === "co" || skill === "ce") return startComp(skill);
  setupTcf(skill); showView("tcf");
}

// TCF
let tcfTimer = null, tcfRec = null, tcfDraft = null, tcfSync = null, tcfEdit = null; // tcfEdit: the listed answer being edited, with its unsaved text; tcfDraft: the answer on screen, listed as "not saved yet" until she saves it
let tcfMode = "speak";
function setupTcf(mode = tcfMode) { // "write" = Expression écrite, "speak" = Expression orale
  tcfMode = mode; stopTcf(); $("#tcfArea").innerHTML = ""; clearSpeak();
  $("#tcfTitle").textContent = mode === "write" ? "Expression écrite" : "Expression orale";
  $("#warmGroup").style.display = mode === "speak" ? "" : "none";
  $("#tcfHow").textContent = mode === "write" ? "Write your answer." : SR ? "Answer out loud." : "Type your answer: this browser can't listen. Use Chrome to speak.";
  renderTcfPool();
  const box = $("#tcfTasks"); box.innerHTML = "";
  for (const [key, t] of Object.entries(window.TCF.tasks)) {
    if (t.mode !== mode) continue;
    const n = window.TCF.questions.filter(q => q.task === key).length;
    box.append(h("button", { class: "chip", onclick: e => { $$("#tcfTasks .chip").forEach(c => c.classList.remove("on")); e.currentTarget.classList.add("on"); tcfPick(key); } }, `${t.name} (${n})`));
  }
}
function renderTcfPool() {
  const qs = window.TCF.questions.filter(q => window.TCF.tasks[q.task].mode === tcfMode), done = new Set(store.tcf.map(a => a.q));
  const left = qs.filter(q => !done.has(q.q)).length;
  $("#tcfPool").textContent = left ? `${left} of ${qs.length} prompts still new.` : `You've completed all ${qs.length} prompts!`;
}
function clearSpeak() {
  speakTurn++;
  if (speakRec) { speakRec.abort(); speakRec = null; }
  $("#speakArea").innerHTML = ""; $("#pronArea").innerHTML = ""; $$("#speakSets .chip").forEach(c => c.classList.remove("on"));
}
function tcfTitle(q) { // short name for menus and history; q is a question or its full text
  const text = q.q || q, first = text.split("\n")[0];
  return (q.title || window.TCF.questions.find(x => x.q === text)?.title) || (first.length > 60 ? first.slice(0, 57).trimEnd() + "…" : first);
}
const tcfShown = new Set(), tcfLast = {}; // prompts already shown since the app was opened
// a prompt not shown since the app was opened, one she has never answered when there is one
function freshPrompt(task) {
  const qs = window.TCF.questions.filter(q => q.task === task);
  const done = new Set(store.tcf.map(a => a.q));
  if (qs.every(q => tcfShown.has(q.q))) { const last = tcfLast[task]; qs.forEach(q => { if (q !== last) tcfShown.delete(q.q); }); }
  const left = shuffle(qs.filter(q => !tcfShown.has(q.q)));
  return left.find(q => !done.has(q.q)) || left[0] || qs[0];
}
function tcfPick(task) {
  clearSpeak();
  renderTcf(task, freshPrompt(task), window.TCF.questions.filter(q => q.task === task));
}
function stopTcf() {
  if (keepMock()) toast("Mock ended. Your answers so far are in Your Answers.");
  clearInterval(tcfTimer); tcfTimer = null; if (tcfRec) { tcfRec.stop(); tcfRec = null; } stopSpeech();
}
const countWords = s => (s.match(/[\p{L}\d'’-]+/gu) || []).length;
// a Speak / Stop button that writes what it hears into ta. finish() stops it and resolves once the last words are in; close() also locks the button once it's off
function micControl(ta) {
  const interim = h("div", { class: "heard small" }), btn = h("button", { class: "mic", onclick: toggle }, "🎙 Speak");
  let done = null, closed = false; // done settles when the microphone has sent its last words
  const off = () => { btn.classList.remove("on"); btn.textContent = "🎙 Speak"; btn.disabled = closed; };
  function toggle() {
    if (tcfRec) { tcfRec.stop(); tcfRec = null; return off(); }
    speakTurn++; if (speakRec) speakRec.stop(); // one microphone at a time
    let ended; done = new Promise(r => ended = r);
    const session = tcfRec = recognise({
      onInterim: t => interim.textContent = t,
      onFinal: alts => { ta.value = (ta.value ? ta.value.trimEnd() + " " : "") + alts[0]; interim.textContent = ""; ta.dispatchEvent(new Event("input")); },
      onEnd: () => { ended(); if (tcfRec && tcfRec !== session) return; tcfRec = null; off(); } });
    if (tcfRec) { btn.classList.add("on"); btn.textContent = "⏹ Stop"; }
  }
  return { btn, interim, off, last: () => tcfRec && done, close: () => { closed = true; if (!tcfRec) off(); },
    async finish() { const last = tcfRec && done; if (tcfRec) toggle(); if (last) await Promise.race([last, new Promise(r => setTimeout(r, 2000))]); } };
}
// the model answer with its English, tip and audio; checks: the checklist, when there is one
function modelAnswer(task, q, checks) {
  const modelEn = h("div", { class: "model english", hidden: true }, q.modelEn);
  const enBtn = h("button", { onclick: () => { modelEn.hidden = !modelEn.hidden; enBtn.textContent = modelEn.hidden ? "Show English" : "Hide English"; } }, "Show English");
  return h("div", { class: "feedback" },
    h("h3", {}, "Model answer"), h("div", { class: "model" }, q.model), modelEn,
    q.tip ? h("div", { class: "tip" }, q.tip) : null,
    h("div", { class: "actions" }, listenBtn(q.model, "🔊 Hear the model"), enBtn, h("button", { onclick: () => { speakCustom(q.model); $("#speakArea").scrollIntoView({ behavior: "smooth" }); } }, "Practise saying it")),
    checks ? [h("h3", { style: "margin-top:12px" }, "Checklist"), h("div", { class: "checklist" }, ...checks)] : null);
}
function renderTcf(task, q, all) {
  stopTcf(); tcfDraft = null; renderTcfHistory(); tcfShown.add(q.q); tcfLast[task] = q;
  const T = window.TCF.tasks[task], area = $("#tcfArea"); area.innerHTML = "";
  const ex = h("div", { class: "ex" }); area.append(ex);
  const picker = h("select", { onchange: e => renderTcf(task, all[+e.target.value], all) }, ...all.map((x, i) => h("option", { value: i, selected: x === q }, tcfTitle(x))));
  ex.append(h("div", { class: "exhead" }, h("span", {}, T.name), picker));
  ex.append(h("p", { class: "muted small" }, T.note));
  ex.append(h("div", { class: "question" }, q.q));
  const en = h("div", { class: "english", style: "display:none" }, q.en); ex.append(en);
  const timerEl = h("span", { class: "timer" }, fmt(T.seconds));
  const spoken = T.mode === "speak" && !!SR; // the box then shows only what the microphone heard; she can edit the copy in Your Answers
  const ta = h("textarea", { placeholder: spoken ? "Press 🎙 Speak and answer out loud. What you said appears here." : "Write your answer here…", spellcheck: "false" });
  ta.readOnly = spoken;
  wireAccentInput(ta);
  const wc = h("span", { class: "muted small" });
  const updWc = () => { const n = countWords(ta.value); wc.textContent = `${n} words` + (T.words ? ` (target ${T.words[0]}–${T.words[1]})` : ""); wc.style.color = T.words && (n < T.words[0] || n > T.words[1]) ? "var(--warn)" : ""; };
  ta.addEventListener("input", updWc); updWc();
  const micBtn = micControl(ta), interim = micBtn.interim, mic = micBtn.btn;
  // a new try at the same question, since the box can't be edited; a second click confirms
  const again = h("button", { disabled: true, onclick: () => { if (again.classList.contains("sure")) return renderTcf(task, q, all); again.classList.add("sure"); again.textContent = "Clear and start over?"; },
    onblur: () => { again.classList.remove("sure"); again.textContent = "Start Over"; } }, "Start Over");
  ta.addEventListener("input", () => again.disabled = !ta.value.trim());
  let left = T.seconds, prep = T.prep || 0;
  const startBtn = h("button", { class: "primary", onclick: () => {
    startBtn.disabled = true; let phase = prep ? "prep" : "go"; let t = prep || left;
    timerEl.textContent = (phase === "prep" ? "Prep " : "") + fmt(t);
    tcfTimer = setInterval(() => {
      t--; timerEl.classList.toggle("low", t <= 15);
      if (t < 0) {
        if (phase === "prep") { phase = "go"; t = left - prep; toast("Preparation over: press Speak and start talking."); }
        else { clearInterval(tcfTimer); timerEl.textContent = "Time's up"; toast(tcfRec ? "Time's up. Press Stop when you've finished." : "Time's up."); return; }
      }
      timerEl.textContent = (phase === "prep" ? "Prep " : "") + fmt(t);
    }, 1000);
  } }, prep ? "Start (2 min prep)" : "Start timer");
  ex.append(h("div", { class: "actions" }, listenBtn(q.q.replace(/Document \d :|Thème :/g, ""), "🔊 Play"), listenBtn(q.q.replace(/Document \d :|Thème :/g, ""), "🐢 Slow", 0.65), h("button", { onclick: () => en.style.display = "" }, "Show English"), startBtn, timerEl));
  ex.append(ta, interim, h("div", { class: "row gap" }, T.mode === "speak" ? mic : "", spoken ? again : "", wc));
  const done = h("button", { class: "primary", onclick: reveal }, "Show Model Answer");
  const out = h("div"), end = h("div"); // out: the model answer; end: save and next, after the model is shown
  ex.append(h("div", { class: "actions" }, done), out, end);
  let checks = null; // the checklist, made the first time she presses either button
  // stops the timer and the microphone, and lists the answer; resolves once the last spoken words are in the box
  async function finishAnswer() {
    const last = micBtn.last();
    stopTcf(); micBtn.off();
    if (!checks) listAnswer();
    if (last) await Promise.race([last, new Promise(r => setTimeout(r, 2000))]);
  }
  function listAnswer() {
    const list = window.TCF.checklists[task] || window.TCF.checklists[T.mode];
    // the answer counts as practice as soon as the model is shown; "saved" puts it in Your saved answers for good
    const entry = tcfDraft = { date: new Date().toISOString(), task, q: q.q, answer: "", checks: [], saved: false };
    const boxes = list.map(() => h("input", { type: "checkbox", onchange: sync }));
    checks = list.map((c, i) => h("label", {}, boxes[i], " " + c));
    const saveBtn = h("button", { class: "primary", onclick: () => { editedAt = null; entry.saved = true; entry.deleted = false; entry.savedText = ta.value.trim(); sync(); toast("Saved in Your Answers."); } }, "Save My Response");
    const why = h("span", { class: "muted small" });
    let editedAt = null; // spoken answers: what the box said when she edited the copy in Your Answers; the box itself never changes
    function sync() {
      const text = ta.value.trim(); entry.checks = list.filter((c, i) => boxes[i].checked);
      if (!entry.deleted && editedAt === null) entry.answer = text;
      if (text && !store.tcf.includes(entry)) { store.tcf.unshift(entry); store.tcf = store.tcf.slice(0, 200); }
      const same = entry.saved && !entry.deleted && (editedAt ?? entry.savedText) === text;
      saveBtn.disabled = !text || same;
      saveBtn.textContent = same ? "Saved ✓" : "Save My Response";
      why.textContent = text ? "" : spoken ? "Say an answer above to save it." : "Write an answer above to save it.";
      save(); renderTcfPool(); renderTcfHistory();
    }
    tcfSync = text => { if (text != null) { if (spoken) editedAt = ta.value.trim(); else { ta.value = text; updWc(); } } sync(); };
    ta.addEventListener("input", sync);
    end.append(h("div", { class: "actions" }, saveBtn, why),
      h("div", { class: "actions" },
        h("button", { onclick: () => copyForClaude(task, q, ta.value) }, "📋 Copy for Claude"),
        h("button", { onclick: () => tcfPick(task) }, "Next question →")));
    sync();
  }
  function reveal() {
    finishAnswer(); done.remove();
    out.append(modelAnswer(task, q, checks));
  }
}
function fmt(s) { return `${Math.floor(s / 60)}:${String(Math.max(0, s % 60)).padStart(2, "0")}`; }
function copyForClaude(task, q, answer) {
  const T = window.TCF.tasks[task];
  const text = `Please correct my TCF Canada ${T.name} answer (minimally corrected version, a table of every mistake with why and the correct form, then exercises on those mistakes).\n\nQuestion:\n${q.q}\n\nMy answer${T.mode === "speak" ? " (transcribed from speech, so ignore punctuation)" : ""}:\n${answer || "(empty)"}`;
  navigator.clipboard.writeText(text).then(() => toast("Copied. Paste it into Claude."), () => toast("Couldn't copy; select the text manually."));
}
function renderTcfHistory() {
  const el = $("#tcfHistory");
  const list = store.tcf.filter(a => !a.deleted && (a.saved || a === tcfDraft));
  if (!list.length) { el.innerHTML = `<p class="muted">Nothing yet. Your answer appears here when you show the model answer.</p>`; return; }
  el.innerHTML = "";
  for (const a of list.slice(0, 30)) el.append(answerRow(a));
}
function answerRow(a) {
  const refresh = text => { if (a === tcfDraft) tcfSync(text); else { save(); renderTcfHistory(); } };
  const editing = tcfEdit?.entry === a;
  let body, side;
  if (editing) {
    const box = h("textarea", { spellcheck: "false", "aria-label": "Edit your answer", oninput: () => { tcfEdit.text = box.value; ok.disabled = !box.value.trim(); } }); box.value = tcfEdit.text; wireAccentInput(box); body = box;
    const ok = h("button", { class: "primary", disabled: !tcfEdit.text.trim(), onclick: () => { const text = box.value.trim(); a.answer = a.savedText = text; a.saved = true; tcfEdit = null; refresh(text); toast("Changes saved."); } }, "Save");
    side = [ok, h("button", { onclick: () => { tcfEdit = null; renderTcfHistory(); } }, "Cancel")];
  } else {
    body = h("div", { class: "answertext" }, a.answer);
    const del = h("button", { onclick: () => {
      if (!del.classList.contains("sure")) { del.classList.add("sure"); del.textContent = "Delete for good?"; return; }
      // the text goes; the attempt still counts in Progress and the prompt isn't new again
      a.deleted = true; a.answer = ""; a.savedText = ""; a.checks = []; if (tcfEdit?.entry === a) tcfEdit = null; refresh(); toast("Answer deleted.");
    }, onblur: () => { del.classList.remove("sure"); del.textContent = "Delete"; } }, "Delete");
    side = [h("button", { onclick: () => { tcfEdit = { entry: a, text: a.answer }; renderTcfHistory(); $("#tcfHistory textarea").focus(); } }, "Edit"), del];
  }
  return h("div", { class: "histitem" }, h("div", { class: "histmain" },
    h("div", { class: "q" }, `${new Date(a.date).toLocaleString()} · ${window.TCF.tasks[a.task]?.name} · ${tcfTitle(a.q)}`), body,
    h("div", { class: "muted small" }, `${a.saved ? "Saved" : "Not saved yet"} · checklist: ${a.checks?.length || 0} ticked`)), h("div", { class: "rowbtns" }, ...side));
}

// SPEAK
function speakSets() {
  const sets = window.SOUNDS.map(s => ({ name: s.group, tip: s.tip, items: s.items }));
  sets.push({ name: "Quick-question answers", tip: "Model answers to everyday exam questions.", items: window.TCF.questions.filter(q => q.task === "quick").map(q => ({ fr: q.model, en: q.en })) });
  sets.push({ name: "TCF-style sentences", tip: "The fill-in sentences, complete.", items: window.SENTENCES.filter(s => s.source === "tcf").map(s => ({ fr: s.prompt.replace("____", s.answers[0]), en: s.english })) });
  const weak = Object.entries(store.speak).filter(([, v]) => v.best < 80).map(([fr]) => ({ fr, en: "" }));
  if (weak.length) sets.unshift({ name: `Your hardest (${weak.length})`, tip: "Sentences where your best score is under 80%.", items: weak });
  return sets;
}
function setupSpeak() {
  const box = $("#speakSets"); box.innerHTML = "";
  for (const s of speakSets()) box.append(h("button", { class: "chip", onclick: e => { const chip = e.currentTarget; $$("#speakSets .chip").forEach(c => c.classList.remove("on")); chip.classList.add("on"); stopSpeech(); renderSpeak(s, 0); } }, s.name));
}
function speakCustom(text) {
  const sentences = text.split(/(?<=[.!?])\s+|\n+/).map(s => s.replace(/^•\s*/, "").trim()).filter(s => s.length > 3);
  renderSpeak({ custom: true, name: "Model answer", tip: "One sentence at a time.", items: sentences.map(fr => ({ fr, en: "" })) }, 0);
}
let speakTurn = 0; // goes up when she leaves or moves on, so a microphone still opening is dropped
let speakRec = null, mediaRec = null, myAudioUrl = null;
// phones give the microphone to one thing at a time: recording her voice as well would leave speech recognition with nothing
const ON_PHONE = matchMedia("(pointer: coarse)").matches;
function renderSpeak(set, i) {
  speakTurn++;
  if (speakRec) { speakRec.abort(); speakRec = null; }
  const area = $(set.custom ? "#speakArea" : "#pronArea"); area.innerHTML = ""; // custom = a model answer from a TCF task
  const it = set.items[i]; if (!it) return;
  const ex = h("div", { class: "ex" }); area.append(ex);
  ex.append(h("div", { class: "exhead" }, h("span", {}, `${set.name} · ${i + 1} of ${set.items.length}`), h("span", {}, store.speak[it.fr] ? `best ${store.speak[it.fr].best}%` : "")));
  ex.append(h("div", { class: "tip muted small" }, set.tip));
  const target = h("div", { class: "target" }, it.fr); ex.append(target);
  if (it.en) ex.append(h("div", { class: "english" }, it.en));
  const heard = h("div", { class: "heard" }), score = h("div", { class: "score" });
  const playMine = h("button", { disabled: true, onclick: () => myAudioUrl && new Audio(myAudioUrl).play() }, "▶ My recording");
  const rec = h("button", { class: "primary mic", onclick: start }, "🎙 Say it");
  ex.append(h("div", { class: "actions" },
    listenBtn(it.fr, "🔊 Play", 1), listenBtn(it.fr, "🐢 Slow", 0.7),
    rec, ON_PHONE ? null : playMine,
    h("button", { disabled: i === 0, onclick: () => renderSpeak(set, i - 1) }, "← Prev"),
    h("button", { onclick: () => renderSpeak(set, (i + 1) % set.items.length) }, "Next →")));
  ex.append(score, heard);
  async function start() {
    if (speakRec) { speakRec.stop(); return; }
    stopSpeech(); if (tcfRec) tcfRec.stop(); // one microphone at a time
    const turn = ++speakTurn; rec.disabled = true; mediaRec = null; // no second click while the microphone opens
    // record her own voice too (MediaRecorder: free, stays on this computer)
    let stream = null;
    if (!ON_PHONE) try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { }
    rec.disabled = false;
    if (turn !== speakTurn) { stream?.getTracks().forEach(t => t.stop()); return; }
    if (stream) try {
      const chunks = []; mediaRec = new MediaRecorder(stream); const recorder = mediaRec;
      mediaRec.ondataavailable = e => chunks.push(e.data);
      mediaRec.onstop = () => { stream.getTracks().forEach(t => t.stop()); if (myAudioUrl) URL.revokeObjectURL(myAudioUrl); myAudioUrl = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType })); playMine.disabled = false; };
      mediaRec.start();
    } catch { mediaRec = null; stream.getTracks().forEach(t => t.stop()); }
    const parts = [], mine = mediaRec; // parts: what was heard, one entry (with alternatives) per phrase
    const said = () => parts.map(p => p[0]).join(" ");
    const session = recognise({
      onInterim: t => heard.textContent = `Hearing: ${said()} ${t}`,
      onFinal: alts => { parts.push(alts); heard.textContent = "Hearing: " + said(); },
      onEnd: () => {
        if (mine && mine.state !== "inactive") mine.stop();
        if (session.dropped) return; // she moved on without pressing Stop
        speakRec = null; rec.classList.remove("on"); rec.textContent = "🎙 Say it";
        if (parts.length) grade([0, 1, 2, 3, 4].map(k => parts.map(p => p[k] ?? p[0]).join(" ")));
        else heard.textContent = "Nothing heard. Check the microphone and try again.";
      }
    });
    speakRec = session;
    if (!session && mine) mine.stop();
    if (speakRec) { rec.classList.add("on"); rec.textContent = "⏹ Stop"; heard.textContent = "Listening… press Stop when you've finished."; }
  }
  function grade(alts) {
    const tw = words(it.fr);
    let best = { pct: -1 };
    for (const a of alts) { const r = align(tw, words(a)); if (r.pct > best.pct) best = { ...r, text: a }; }
    const raw = it.fr.split(/\s+/);
    // colour the displayed words using the alignment of normalised tokens (same tokenisation per word)
    let k = 0; const html = raw.map(w => { const n = words(w).length; const ok = best.hit.slice(k, k + n).every(Boolean); k += n; return n ? `<span class="${ok ? "w-ok" : "w-bad"}">${esc(w)}</span>` : esc(w); }).join(" ");
    target.innerHTML = html;
    score.textContent = `${best.pct}% understood`;
    heard.textContent = `Heard: “${best.text}”`;
    const s = store.speak[it.fr] ||= { best: 0, tries: 0 }; const again = s.tries > 0 && s.best < 80; s.tries++; s.best = Math.max(s.best, best.pct); s.last = best.pct; countToday("pron", best.pct >= 80, again); save();
    if (best.pct === 100) toast("Parfait !");
  }
}
const NUMS = { "0": "zéro", "1": "un", "2": "deux", "3": "trois", "4": "quatre", "5": "cinq", "6": "six", "7": "sept", "8": "huit", "9": "neuf", "10": "dix", "11": "onze", "12": "douze", "15": "quinze", "20": "vingt", "30": "trente" };
function words(s) {
  return deaccent(s.toLowerCase().replace(/[’']/g, " ").replace(/-/g, " ")).replace(/[^a-z0-9œæ ]/g, " ").split(/\s+/).filter(Boolean).map(w => deaccent(NUMS[w] || w));
}
// longest-common-subsequence alignment: which target words were heard
function align(t, hrd) {
  const m = t.length, n = hrd.length, dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = t[i] === hrd[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const hit = new Array(m).fill(false); let i = 0, j = 0;
  while (i < m && j < n) { if (t[i] === hrd[j]) { hit[i] = true; i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++; }
  return { hit, pct: m ? Math.round(hit.filter(Boolean).length / m * 100) : 0 };
}

// a sentence with its answer box: only the clue in brackets stays beside the box; on a phone the rest goes on the next line
function blankLine(before, inp, after = "", clue) {
  const m = after.match(/^\s*(\([^)]*\))/) || after.match(/(\([^)]*\))\s*$/); // right after the box, or at the end of the sentence
  const hint = m ? m[1] : clue ? `(${clue})` : "";
  let rest = m ? after.replace(m[1], " ").replace(/\s+/g, " ").trimEnd() : after, end = "";
  if (/^[\s.,;:!?…»)]*$/.test(rest)) { end = rest; rest = ""; } // punctuation alone doesn't get a line of its own
  return h("div", { class: "sentence" }, before, h("span", { class: "blank" }, inp, hint && h("span", { class: "hint" + (hint.length > 18 ? " long" : "") }, " " + hint), end), rest && h("span", { class: "rest" }, rest));
}

// WEAK
function describe(id) {
  const it = itemFromId(id); if (!it) return id;
  if (it.kind === "form") { const v = VERB[it.verb]; return `${v.inf} · ${TENSES[it.tense]} · ${v.impersonal ? "il" : PRONOUNS[it.person]}`; }
  if (it.kind === "t3") return `${it.data.q} (Task 3 opinion, ${T3_LEVELS[it.level].name})`;
  if (it.kind === "num") return `Number you heard: ${it.data.show}`;
  if (it.kind === "mcq") return it.data.q;
  if (it.kind === "dic") return `Dictation: ${it.data.text.split(" ").slice(0, 2).join(" ")}…`; // not the whole sentence: it's the answer
  return it.data.prompt + (it.data.clue ? `  (${it.data.clue})` : "");
}
// keep the Weak Spots page up to date while she drills on it: once per answer, without touching the drill itself
let refreshing = false;
function refreshSoon() {
  if (refreshing || !$("#view-weak").classList.contains("active")) return;
  refreshing = true;
  queueMicrotask(() => {
    refreshing = false;
    const area = $("#weakArea"), top = area.getBoundingClientRect().top;
    renderWeakLists(!!$("details.suspended")?.open); renderHome();
    if (area.firstChild) window.scrollBy({ top: area.getBoundingClientRect().top - top, behavior: "instant" }); // the lists above may have grown: don't let the drill jump
  });
}
const categoryOf = (id, it) => (PATTERNS[it.cat || store.misses.findLast(m => m.id === id)?.cat || categorise(id)] || PATTERNS.other)[0];
function weakRow(id, it) {
  const n = it.drills || 0, label = it.off ? "suspended" : it.due <= Date.now() ? "now" : it.due <= dayStart(1) ? "tomorrow" : new Date(it.due).toLocaleDateString(), drilled = n ? `${n}× (${it.drillsRight || 0} right)` : "not yet";
  const flip = () => { weakOpen = weakOpen === id ? null : id; for (const r of $$("#weakList tr.weakrow")) { r.classList.toggle("open", r.dataset.id === weakOpen); r.setAttribute("aria-expanded", r.dataset.id === weakOpen); } };
  // on a phone the category sits under the item, and a tap on the row opens the drill count and the buttons
  return h("tr", { class: "weakrow" + (it.off ? " off" : "") + (weakOpen === id ? " open" : ""), "data-id": id, tabindex: "0", "aria-expanded": String(weakOpen === id), onclick: flip, onkeydown: e => { if (e.key === "Enter" && e.target === e.currentTarget) flip(); } },
    h("td", { "data-cat": categoryOf(id, it) }, describe(id)), h("td", { class: "small wide" }, categoryOf(id, it)), h("td", {}, `${it.wrong}×`), h("td", { class: "wide" }, drilled),
    h("td", {}, h("span", { class: "steps", title: `Step ${it.box} of 5` }, "●".repeat(it.box) + "○".repeat(LEARNED - it.box))), h("td", {}, label),
    h("td", { class: "rowbtns", "data-drilled": `Drilled: ${drilled}`, onclick: e => e.stopPropagation() }, it.off ? "" : h("button", { onclick: () => drillOne(id) }, "Drill"), h("button", { onclick: () => { it.off = !it.off; save(); updateBadge(); renderWeakLists(!it.off || !!$("details.suspended")?.open); renderHome(); toast(it.off ? "Suspended. It's under Suspended, at the bottom of the list." : "Back in your weak spots."); } }, it.off ? "Resume" : "Suspend")));
}
function drillOne(id) {
  const item = itemFromId(id); if (!item) return toast("This question is no longer in the app.");
  $("#weakBox").open = false;
  runSession($("#weakArea"), [item], { mode: "Weak spot: " + describe(id), onDone: () => { renderWeak(); renderHome(); } });
  $("#weakArea").scrollIntoView({ behavior: "smooth" });
}
// column filters: "" means show everything; they stay set while she drills
const weakFilter = { item: "", cat: "", missed: "", drilled: "", step: "", due: "" };
const WEAK_TESTS = {
  item: (v, id) => deaccent(describe(id).toLowerCase()).includes(deaccent(v.trim().toLowerCase())),
  cat: (v, id, it) => categoryOf(id, it) === v,
  missed: (v, id, it) => v === "3" ? it.wrong >= 3 : it.wrong === +v,
  drilled: (v, id, it) => (v === "yes") === !!it.drills,
  step: (v, id, it) => it.box === +v,
  due: (v, id, it) => (v === "now") === (it.due <= Date.now())
};
// each column header opens a menu to sort by that column and, where it helps, to show only some rows
let weakSort = ["missed", 0], weakOpen = null;
const WEAK_COLS = [["item", "Item", "A to Z", "Z to A"], ["cat", "Category", "A to Z", "Z to A"], ["missed", "Missed", "Most first", "Fewest first"], ["drilled", "Drilled", "Most first", "Fewest first"], ["step", "Progress", "Least first", "Most first"], ["due", "Next", "Soonest first", "Latest first"]];
const WEAK_ORDER = { // the first sort option of each column
  item: (a, b) => describe(a[0]).localeCompare(describe(b[0]), "fr"), cat: (a, b) => categoryOf(...a).localeCompare(categoryOf(...b), "en"), missed: (a, b) => b[1].wrong - a[1].wrong,
  drilled: (a, b) => (b[1].drills || 0) - (a[1].drills || 0), step: (a, b) => a[1].box - b[1].box, due: (a, b) => a[1].due - b[1].due
};
function weakMenu(key, ws, redraw) {
  const [, , ...sorts] = WEAK_COLS.find(c => c[0] === key), box = h("div", { class: "colmenu", "data-col": key });
  const add = (text, on, act) => box.append(h("button", { class: on ? "on" : "", "aria-pressed": String(on), onclick: () => { act(); redraw(); } }, text)), head = t => box.append(h("div", { class: "muted small" }, t));
  head("Sort"); sorts.forEach((t, i) => add(t, weakSort[0] === key && weakSort[1] === i, () => weakSort = [key, i]));
  if (key === "item") {
    const text = h("input", { type: "search", "aria-label": "Search the items", placeholder: "Search…", oninput: () => { weakFilter.item = text.value; redraw(true); }, onkeydown: e => { if (e.key === "Enter") redraw(); } }); text.value = weakFilter.item;
    head("Search"); box.append(text);
  }
  const pick = (k, title, opts) => { head(title); [["", "All"], ...opts].forEach(([v, t]) => add(t, weakFilter[k] === v, () => weakFilter[k] = v)); };
  const cats = [...new Set(ws.map(([id, it]) => categoryOf(id, it)))].sort().map(c => [c, c]);
  if (key === "cat" || key === "item" && matchMedia("(max-width: 760px)").matches) pick("cat", "Show category", cats); // no category column on a phone
  if (key === "missed") pick("missed", "Show", [["1", "1×"], ["2", "2×"], ["3", "3× or more"]]);
  if (key === "drilled") pick("drilled", "Show", [["no", "Not yet"], ["yes", "Drilled"]]);
  if (key === "step") pick("step", "Show", [0, 1, 2, 3, 4].map(n => [String(n), `${n} of 5`]));
  if (key === "due") pick("due", "Show", [["now", "Now"], ["later", "Later"]]);
  return box;
}
document.addEventListener("click", e => { if (e.target.isConnected && !e.target.closest(".colmenu, .colhead")) $(".colmenu")?.remove(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") $(".colmenu")?.remove(); });
function renderWeak() { renderWeakLists(renderWeak.showOff); $("#weakArea").innerHTML = ""; $("#weakBox").open = true; }
function renderWeakLists(showOff) {
  const list = $("#weakList"); list.innerHTML = "";
  const ws = weakItems();
  $("#weakBox > summary").textContent = `Topics and weak spots (${ws.length})`; $("#weakBox > summary").hidden = !ws.length;
  if (!ws.length) { $("#weakBox").open = true; list.append(h("p", { class: "muted" }, "Nothing here yet: weak spots appear after your first mistakes.")); }
  else {
    if (!ws.some(w => categoryOf(...w) === weakFilter.cat)) weakFilter.cat = "";
    const title = h("h3", { style: "margin-top:18px" }), rows = h("tbody", { id: "weakRows" }), head = h("tr", {}), wrap = h("div", { class: "weakwrap" });
    const clear = h("button", { class: "link", id: "weakClear", onclick: () => { for (const k in weakFilter) weakFilter[k] = ""; draw(); } }, "Clear filters");
    const draw = keepMenu => { // keepMenu: she is typing in the search box
      const on = Object.keys(weakFilter).filter(k => weakFilter[k].trim()), shown = ws.filter(([id, it]) => on.every(k => WEAK_TESTS[k](weakFilter[k], id, it)));
      shown.sort((a, b) => WEAK_ORDER[weakSort[0]](a, b) * (weakSort[1] ? -1 : 1));
      title.textContent = `Your weak spots (${on.length ? `${shown.length} of ` : ""}${ws.length})`;
      rows.replaceChildren(...shown.slice(0, 80).map(([id, it]) => weakRow(id, it)));
      const note = t => rows.append(h("tr", {}, h("td", { class: "muted small", colspan: "7" }, t)));
      if (!shown.length) note("No weak spots match these filters.");
      if (shown.length > 80) note(`Showing the first 80 of ${shown.length}. Use the column headers to find the others.`);
      if (!keepMenu) wrap.querySelector(".colmenu")?.remove();
      clear.hidden = !on.length;
      head.replaceChildren(...WEAK_COLS.map(([k, name]) => {
        const sorted = weakSort[0] === k, up = ["missed", "drilled"].includes(k) ? weakSort[1] : !weakSort[1];
        const active = sorted || on.includes(k) || k === "item" && on.includes("cat");
        return h("th", { class: k === "cat" || k === "drilled" ? "wide" : "", "aria-sort": sorted ? up ? "ascending" : "descending" : "none" },
          h("button", { class: "colhead" + (active ? " on" : ""), "data-col": k, onclick: e => openMenu(k, e.currentTarget) }, `${name} ${sorted ? up ? "↑" : "↓" : "▾"}`));
      }), h("th", { class: "wide" }));
    };
    const openMenu = (k, btn) => {
      const was = $(".colmenu"); was?.remove(); if (was?.dataset.col === k) return;
      const m = weakMenu(k, ws, draw), w = wrap.getBoundingClientRect(), r = btn.getBoundingClientRect(); wrap.append(m);
      m.style.top = `${r.bottom - w.top}px`; m.style.left = `${Math.max(0, Math.min(r.left - w.left, w.width - m.offsetWidth))}px`;
    };
    wrap.append(h("table", { class: "weaktable" }, h("thead", {}, head), rows));
    list.append(title, wrap, clear); draw();
  }
  const off = Object.entries(store.items).filter(([, it]) => it.off);
  if (off.length) list.append(h("details", { class: "suspended", open: showOff }, h("summary", {}, `Suspended (${off.length})`), h("table", { class: "weaktable" }, h("tbody", {}, ...off.map(([id, it]) => weakRow(id, it))))));
  const sp = Object.entries(store.speak).filter(([, v]) => v.best < 80);
  if (sp.length) list.append(h("p", { class: "muted small" }, `Pronunciation: ${sp.length} sentence(s) under 80%. Practise them under General Exercises → Pronunciation → Your hardest.`));
  renderReview();
}
function startWeak(all) {
  const src = (all ? weakItems() : dueItems()).map(([id]) => itemFromId(id)).filter(Boolean);
  if (!src.length) return toast(all ? "No weak spots yet." : "Nothing is due. Try Review all weak spots.");
  $("#weakBox").open = false; // make room for the questions; renderWeak opens it again
  runSession($("#weakArea"), uniqueItems(shuffle(src)).slice(0, 20), { mode: "Weak-spot review", onDone: () => { renderWeak(); renderHome(); } });
  $("#weakArea").scrollIntoView({ behavior: "smooth" });
}

// GUIDES (inline SVG)
function drawGuides() {
  $("#timeline").innerHTML = `
  <svg viewBox="0 0 1000 250" width="100%" role="img" aria-label="Tense timeline">
    <defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#c4adb8"/></marker></defs>
    <line x1="20" y1="120" x2="980" y2="120" stroke="#c4adb8" stroke-width="2" marker-end="url(#ar)"/>
    <text x="20" y="145" fill="#c4adb8" font-size="13">past</text><text x="940" y="145" fill="#c4adb8" font-size="13">future</text>
    <g><circle cx="90" cy="120" r="9" fill="#ff66cc"/>
      <text x="40" y="82" fill="#ff66cc" font-size="15" font-weight="700">plus-que-parfait</text>
      <text x="40" y="180" fill="#c4adb8" font-size="12">had done (even earlier)</text>
      <text x="40" y="196" fill="#c4adb8" font-size="12">avais / étais + participle</text></g>
    <g><path d="M230,120 q12,-14 24,0 t24,0 t24,0 t24,0 t24,0" stroke="#ffaa00" stroke-width="4" fill="none"/>
      <text x="230" y="82" fill="#ffaa00" font-size="15" font-weight="700">imparfait</text>
      <text x="230" y="98" fill="#c4adb8" font-size="12">was …ing / used to</text>
      <text x="230" y="180" fill="#c4adb8" font-size="12">background, habits:</text>
      <text x="230" y="196" fill="#c4adb8" font-size="12">quand j'étais petite,</text>
      <text x="230" y="212" fill="#c4adb8" font-size="12">tous les jours, il faisait beau</text></g>
    <g><circle cx="470" cy="120" r="11" fill="#55ff00"/>
      <text x="420" y="82" fill="#55ff00" font-size="15" font-weight="700">passé composé</text>
      <text x="420" y="98" fill="#c4adb8" font-size="12">did (one finished event)</text>
      <text x="420" y="180" fill="#c4adb8" font-size="12">hier,</text>
      <text x="420" y="196" fill="#c4adb8" font-size="12">la semaine dernière</text></g>
    <line x1="630" y1="70" x2="630" y2="160" stroke="#4dffff" stroke-width="2"/><text x="612" y="178" fill="#4dffff" font-size="14" font-weight="700">NOW</text>
    <g><rect x="645" y="110" width="40" height="20" rx="4" fill="#7fb2ff"/>
      <text x="645" y="82" fill="#7fb2ff" font-size="15" font-weight="700">présent</text></g>
    <g><circle cx="830" cy="120" r="11" fill="#e8e9ee"/>
      <text x="780" y="82" fill="#e8e9ee" font-size="15" font-weight="700">futur simple</text>
      <text x="780" y="98" fill="#c4adb8" font-size="12">will · demain, l'an prochain</text>
      <ellipse cx="850" cy="205" rx="115" ry="30" fill="none" stroke="#e8e9ee" stroke-dasharray="5 5"/>
      <text x="760" y="200" fill="#e8e9ee" font-size="14" font-weight="700">conditionnel</text>
      <text x="760" y="218" fill="#c4adb8" font-size="12">would · si + imparfait</text></g>
  </svg>
  <p class="muted small">Imparfait vs passé composé: the wavy line is the scene that was going on; the dot is the event that happened in it. <i>Il <b>pleuvait</b> (scene) quand je <b>suis sortie</b> (event).</i></p>`;
  const room = (x, y, w, hh, title, items, col) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="8" fill="#3f2c3a" stroke="${col}" stroke-width="2"/>
    <text x="${x + 10}" y="${y + 22}" fill="${col}" font-size="14" font-weight="700">${title}</text>` +
    items.map((t, i) => `<text x="${x + 10}" y="${y + 44 + i * 19}" fill="#e8e9ee" font-size="14">${t}</text>`).join("");
  // guide tables built from the verb data
  const verbTable = (list, tense) => `<table class="gtable"><tr><th>Verb</th>${PRONOUNS.map(p => `<th>${p}</th>`).join("")}</tr>${list.map(inf => { const v = VERB[inf]; return `<tr><td><b>${inf}</b><br><span class="muted">${v.en}</span></td>${PRONOUNS.map((_, i) => `<td>${v.tenses[tense][i] ? esc(splitPron(v.tenses[tense][i])[1]) : "–"}</td>`).join("")}</tr>`; }).join("")}</table>`;
  $("#irregTable").innerHTML = verbTable(IRREGULAR, "present"); $("#subjTable").innerHTML = verbTable(["être", "avoir", "aller", "faire", "pouvoir", "savoir", "vouloir"], "subjunctive");
  $("#house").innerHTML = `
  <svg viewBox="0 0 900 430" width="100%" role="img" aria-label="Être house">
    <polygon points="450,10 60,130 840,130" fill="#46323f" stroke="#ff66cc" stroke-width="3"/>
    <text x="450" y="70" fill="#ff66cc" font-size="18" font-weight="700" text-anchor="middle">⬆ monter / ⬇ descendre</text>
    <text x="450" y="98" fill="#e8e9ee" font-size="14" text-anchor="middle">tomber (to fall) — off the roof!</text>
    <rect x="60" y="130" width="780" height="290" fill="#2b1d2b" stroke="#6d5160" stroke-width="2"/>
    ${room(80, 150, 240, 120, "aller ↔ venir", ["aller: to go", "venir: to come", "revenir: to come back", "retourner: to go back"], "#55ff00")}
    ${room(330, 150, 240, 120, "arriver ↔ partir", ["arriver: to arrive", "partir: to leave", "rester: to stay"], "#ffaa00")}
    ${room(580, 150, 240, 120, "naître ↔ mourir", ["naître: to be born (né)", "mourir: to die (mort)", "devenir: to become (devenu)"], "#7fb2ff")}
    ${room(330, 285, 240, 120, "🚪 entrer ↔ sortir", ["entrer: to go in", "sortir: to go out", "rentrer: to go back home"], "#4dffff")}
    <text x="90" y="320" fill="#c4adb8" font-size="13">Everything else → avoir</text>
    <text x="90" y="340" fill="#c4adb8" font-size="13">(prendre, finir, faire, voir…)</text>
    <text x="600" y="320" fill="#c4adb8" font-size="13">+ every reflexive verb:</text>
    <text x="600" y="340" fill="#c4adb8" font-size="13">je me suis levée</text>
    <text x="90" y="375" fill="#e8e9ee" font-size="13">elle est allée</text>
    <text x="90" y="393" fill="#e8e9ee" font-size="13">ils sont venus</text>
  </svg>`;
}

// ---------------------------------------------------------------- settings & init
function init() {
  $$("#nav button").forEach(b => b.onclick = () => showView(b.dataset.view));
  $$("[data-skill]").forEach(b => b.onclick = () => openSkill(b.dataset.skill));
  $$("[data-goto]").forEach(b => b.onclick = () => showView(b.dataset.goto));
  $$("[data-jump]").forEach(b => b.onclick = () => openGuide($("#" + b.dataset.jump).hidden ? b.dataset.jump : null));
  $("#compToday").onclick = () => startComp(compKind);
  $("#compExtra").onclick = () => startComp(compKind, true);
  $("#compExam").onclick = examIntro;
  $("#compTask3").onclick = () => startTask3();
  $("#compNumbers").onclick = () => startNumbers();
  $("#b2Toggle").onchange = e => { store.settings.b2 = e.target.checked; save(); startComp(compKind); };
  $("#warmupBtn").onclick = () => startWarmup(); $("#mockBtn").onclick = mockIntro;
  $("#weakStart").onclick = () => startWeak(false);
  $("#weakAll").onclick = () => startWeak(true);
  const rate = $("#rateSel"); rate.value = store.settings.rate || 0.85; $("#rateVal").textContent = rate.value + "×";
  rate.oninput = () => { store.settings.rate = +rate.value; $("#rateVal").textContent = rate.value + "×"; save(); };
  if (window.BG) { $("#bgSel").value = BG.read(localStorage, BG.key).fixed || ""; $("#bgSel").onchange = e => BG.choose(e.target.value); }
  $("#voiceSel").onchange = e => { store.settings.voice = e.target.value; save(); };
  $("#recLang").value = store.settings.recLang || "fr-FR"; $("#recLang").onchange = e => { store.settings.recLang = e.target.value; save(); };
  $("#testVoice").replaceWith(listenBtn("Bonjour ! Aujourd'hui, il fait froid, mais je suis contente d'étudier le français.", "🔊 Test voice"));
  $("#exportBtn").onclick = () => {
    const a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify(store, null, 1)], { type: "application/json" })), download: `coup-de-chat-backup-${today()}.json` }); a.click();
  };
  $("#importFile").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (paused) return toast("Press Resume saving first, then restore.");
    try { const d = JSON.parse(await f.text()); if (!d.items) throw 0; localStorage.setItem(KEY, JSON.stringify(d)); location.reload(); } catch { toast("That file isn't a Coup de chat backup."); }
  };
  speechSynthesis.onvoiceschanged = loadVoices; loadVoices();
  const notes = [];
  $("#pauseBtn").onclick = () => setPaused(!paused); showPaused();
  if (!SR) notes.push("Speech recognition isn't available in this browser: open the app in Google Chrome to answer by voice.");
  if (location.protocol === "file:") notes.push("Opened as a file: the microphone may ask permission every time.");
  $("#envNote").textContent = notes.join(" ");
  setupConj(); setupFill(); setupScope(); setupTcf(); drawGuides();
  updateBadge(); renderHome();
  const v = menuFor(location.hash.slice(1)); if (v && $("#view-" + v)) showView(v);
}
init();
