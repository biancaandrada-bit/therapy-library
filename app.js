"use strict";
const $ = (s, el = document) => el.querySelector(s);
const view = $("#view");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fold = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const libKey = (s) => fold(s).replace(/[^a-z0-9]/g, "").slice(0, 80) || fold(s).replace(/\s+/g, "").slice(0, 80);
const enc = encodeURIComponent;
// Own prefix so it never collides with the Parenting Library on the same github.io origin.
const PFX = "therapy.";
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(PFX + k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(PFX + k, JSON.stringify(v)),
};
const prefs = () => store.get("settings", {});
const setPref = (k, v) => { const s = store.get("settings", {}); v === undefined ? delete s[k] : (s[k] = v); store.set("settings", s); };
const apiKey = () => (prefs().ai === false ? "" : prefs().key || window.LOCAL_GEMINI_KEY || "");
const KEY_URL = "https://aistudio.google.com/apikey";
const keyLink = (t = "aistudio.google.com/apikey") => `<a href="${KEY_URL}" target="_blank" rel="noopener">${t} ↗</a>`;
const HOME = () => prefs().home || "Romania";
{ const ql = new URLSearchParams(location.search).get("lang"); if ((ql === "ro" || ql === "en") && !prefs().lang) setPref("lang", ql); }
const LANG = prefs().lang === "ro" ? "ro" : "en";
const L = (en, ro) => (LANG === "ro" ? ro : en);
let RO = null;
const tagName = (t) => (RO?.tags?.[t]) || t;
const nVideos = (n) => `${n} ${n === 1 ? L("video", "videoclip") : L("videos", "videoclipuri")}`;
const getJSON = (u, d) => fetch(u, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : d)).catch(() => d);
const exists = (u) => fetch(u, { method: "HEAD", cache: "no-cache" })
  .then((r) => r.ok && !/text\/html/i.test(r.headers.get("content-type") || "")).catch(() => false);

let SLIDES = {}, HOSTED = new Set();
const VIDEO_BASE = "https://pub-24cd6a3ecc5d4917b761b8dae186a0c0.r2.dev/therapy/";
let ITEMS = [], BY_ID = {}, TAX = {}, CAT = {}, CATSEC = {}, SECDESC = {}, LIBIMG = {}, AVATAR = {}, EMB = null, RES = null, BOOK = {};
const avatar = (a, p) => AVATAR[`${p}:${a}`] || "";

/* ---------- labels ---------- */
const SECTIONS = ["therapy", "adhd", "couples"];
const SEC = {
  therapy: ["🧠", L("Therapy", "Terapie"), L("Mental health, emotions, healing & growth", "Sănătate mintală, emoții, vindecare și creștere")],
  adhd: ["⚡", "ADHD", L("Signs, the ADHD brain, daily life & tools", "Semne, creierul cu ADHD, viața de zi cu zi și instrumente")],
  couples: ["💞", L("Couples", "Cupluri"), L("Communication, conflict, closeness & dating", "Comunicare, conflicte, apropiere și întâlniri")],
};
const secIcon = (s) => SEC[s]?.[0] || "🌿";
const secName = (s) => SEC[s]?.[1] || s;
const CAT_ICON = {
  "anxiety-overthinking": "🌀", "depression-low-mood": "🌧️", "trauma-ptsd": "🩹", "nervous-system-somatic": "🫁", "emotions-regulation": "🌊",
  "inner-child-family": "🧸", "attachment-styles": "🔗", "self-worth-confidence": "🌟", "boundaries-people-pleasing": "🚧", "bpd-personality": "🎭",
  "autism-neurodivergence": "🌈", "grief-loss": "🕊️", "friendships-social": "🤝", "habits-self-care": "🛁", "mindset-growth": "🌱",
  "body-food-health": "🥗", "work-burnout": "💼", "therapy-process": "🛋️",
  "adhd-signs-diagnosis": "🔍", "adhd-women": "👩", "adhd-executive-function": "⏰", "adhd-emotions": "💥", "adhd-home-life": "🏠",
  "adhd-tools-hacks": "🧰", "adhd-treatment": "💊", "adhd-relationships": "💬",
  "communication": "🗣️", "conflict-repair": "🔧", "emotional-connection": "🫶", "intimacy-sex": "🔥", "trust-security": "🔐",
  "mental-load-fairness": "⚖️", "couples-therapy": "💑", "dating-early": "🌹", "red-flags-toxic": "🚩", "breakups-healing": "💔",
  "date-ideas-fun": "🎈", "off-topic": "🗃️",
};
const TYPE_LABEL = {
  "expert-advice": L("Expert advice", "Sfat de specialist"), "personal-story": L("Personal story", "Poveste personală"),
  "tips-list": L("Tips list", "Listă de sfaturi"), "exercise-practice": L("Exercise", "Exercițiu"), "scripts-phrases": L("What to say", "Ce să spui"),
  "explainer": L("Explainer", "Explicație"), "humor-relatable": L("Relatable humor", "Umor"), "quote-motivation": L("Quote & motivation", "Citat și motivație"),
  "podcast-clip": L("Podcast clip", "Fragment de podcast"), "product-resource-promo": L("Resource recommendation", "Recomandare de resursă"),
  "research-summary": L("Research explained", "Studii explicate"),
};
const AUD_LABEL = {
  everyone: L("Everyone", "Toată lumea"), women: L("Women", "Femei"), men: L("Men", "Bărbați"), couples: L("Couples", "Cupluri"),
  parents: L("Parents", "Părinți"), "adhd-adults": L("Adults with ADHD", "Adulți cu ADHD"), therapists: L("Therapists", "Terapeuți"),
};
const KINDS = ["book", "app", "podcast", "course", "website", "tool", "worksheet", "program", "therapist-service", "community", "social-account", "video", "product"];
const KIND = {
  book: ["📚", L("Books", "Cărți"), L("Book", "Carte")], app: ["📱", L("Apps", "Aplicații"), L("App", "Aplicație")],
  podcast: ["🎧", L("Podcasts", "Podcasturi"), L("Podcast", "Podcast")], course: ["🎓", L("Courses", "Cursuri"), L("Course", "Curs")],
  website: ["🌐", L("Websites", "Site-uri"), L("Website", "Site")], tool: ["🧰", L("Tools", "Instrumente"), L("Tool", "Instrument")],
  worksheet: ["📝", L("Worksheets", "Fișe de lucru"), L("Worksheet", "Fișă de lucru")], program: ["🗓️", L("Programs", "Programe"), L("Program", "Program")],
  "therapist-service": ["🛋️", L("Therapy services", "Servicii de terapie"), L("Therapy service", "Serviciu de terapie")],
  community: ["👥", L("Communities", "Comunități"), L("Community", "Comunitate")],
  "social-account": ["👤", L("Accounts to follow", "Conturi de urmărit"), L("Account", "Cont")],
  video: ["🎬", L("Videos & films", "Videoclipuri și filme"), L("Video", "Video")], product: ["🛍️", L("Products", "Produse"), L("Product", "Produs")],
  other: ["✨", L("Other", "Altele"), L("Other", "Altele")],
};
const kindOf = (k) => KIND[k] || KIND.other;
const PRICE = { free: L("Free", "Gratuit"), freemium: "Freemium", paid: L("Paid", "Plătit"), unknown: L("Price ?", "Preț ?") };
const priceBadge = (p) => `<span class="price ${esc(p || "unknown")}">${esc(PRICE[p] || PRICE.unknown)}</span>`;
const PLAT = { tiktok: "TikTok", instagram: "Instagram", facebook: "Facebook" };
const catName = (c) => String(CAT[c] || c).split(":")[0];
const catDesc = (c) => String(CAT[c] || "").split(":").slice(1).join(":").trim();
const inCat = (it, c) => it.category === c || it.topics.includes(c);
const inSec = (it, s) => it.section === s || it.sections.includes(s);
const visible = () => ITEMS.filter((i) => i.category !== "off-topic");
const at = (it) => (it.platform === "facebook" ? "" : "@") + esc(it.author || it.author_name || "");
const PH = "data:image/svg+xml," + enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 140"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#efe8f8"/><stop offset="1" stop-color="#fbeae3"/></linearGradient></defs><rect width="90" height="140" fill="url(#g)"/><text x="45" y="80" font-size="30" text-anchor="middle">🌿</text></svg>`);
const thumb = (it) => it.thumb || PH;
// Missing thumbnails / covers fall back to a calm placeholder instead of a broken image.
document.addEventListener("error", (e) => { const t = e.target; if (t.tagName === "IMG" && t.src !== PH) { t.src = PH; t.classList.add("ph"); } }, true);

let captions = {};
async function load() {
  const [items, tax, lib, av, , , ro, en, ro2] = await Promise.all([getJSON("data/items.json", []), getJSON("data/taxonomy.json", {}),
    getJSON("data/lib_images.json", {}), getJSON("data/avatars.json", {}), getJSON("data/slides.json", {}).then((x) => { SLIDES = x || {}; }), getJSON("data/hosted.json", []).then((x) => { HOSTED = new Set(x || []); }),
    LANG === "ro" ? getJSON("data/ro.json?v=" + Date.now(), null) : null,
    exists("book/therapy_book_en.pdf"), exists("book/therapy_book_ro.pdf"),
    getJSON("data/captions.json", {}).then((v) => { captions = v || {}; })]);
  ITEMS = Array.isArray(items) ? items : []; TAX = tax || {}; LIBIMG = lib || {}; AVATAR = av || {}; RO = ro; BOOK = { en, ro: ro2 };
  for (const [c, v] of Object.entries(TAX.categories || {})) {
    if (Array.isArray(v)) { CATSEC[c] = v[0]; CAT[c] = v[1] || c; } else CAT[c] = String(v);
  }
  SECDESC = { ...(TAX.sections || {}) };
  if (RO) { CAT = { ...CAT, ...(RO.cat || {}) }; SECDESC = { ...SECDESC, ...(RO.section || {}) }; }
  const setTop = () => document.documentElement.style.setProperty("--toph", $(".top").offsetHeight + "px");
  setTop(); addEventListener("resize", setTop);
  for (const it of ITEMS) {
    for (const k of ["key_points", "scripts", "exercises", "sections", "topics", "tags", "audience", "resources", "people", "ill", "onscreen"])
      if (!Array.isArray(it[k])) it[k] = [];
    for (const k of ["title", "summary", "author", "author_name", "credentials", "sensitive", "caution", "transcript", "caption", "embed", "url", "lang", "dedupe", "type"])
      if (typeof it[k] !== "string") it[k] = it[k] == null ? "" : String(it[k]);
    if (!it.section) it.section = CATSEC[it.category] || it.sections[0] || "therapy";
    if (!it.sections.includes(it.section)) it.sections.unshift(it.section);
    if (/^(none\.?|n\/a|-)$/i.test(it.caution.trim())) it.caution = "";
    it.useful = Math.max(1, Math.min(5, +it.useful || 3));
    it.resources = it.resources.filter((r) => r && r.name);
    it.people = it.people.filter((p) => p && p.name);
    BY_ID[it.id] = it;
    // English text stays in the search index so searching works in both languages.
    const enTxt = [it.title, it.summary, ...it.key_points, ...it.scripts, ...it.exercises].join(" ");
    const r = RO?.items?.[it.id];
    if (r) applyRo(it, r);
    it._title = fold(it.title); it._tags = fold(it.tags.map((t) => t + " " + tagName(t)).join(" ")); it._sum = fold(it.summary);
    it._pts = fold([...it.key_points, ...it.scripts, ...it.exercises].join(" "));
    const mtxt = [...it.resources.map((x) => [x.name, x.author, x.why].join(" ")), ...it.people.map((p) => p.name + " " + (p.role || ""))].join(" ");
    it._rest = fold([it.onscreen.join(" "), it.caption, it.author, it.author_name, it.credentials, mtxt, r ? enTxt : ""].join(" "));
    it._tr = fold(it.transcript);
    it._all = [it._title, it._tags, it._sum, it._pts, it._rest, it._tr].join(" \n ");
  }
  route();
}
function applyRo(it, r) {
  const same = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length;
  if (r.title) it.title = r.title;
  if (r.summary) it.summary = r.summary;
  for (const k of ["key_points", "scripts", "exercises"]) if (same(r[k], it[k])) it[k] = r[k];
  for (const k of ["caution", "credentials", "sensitive"]) if (it[k] && r[k]) it[k] = r[k];
  // extras order (must match the pipeline's translator): for each resource its "why" then "free_note", then each person's "role".
  const x = r.extras || [], slots = [];
  it.resources.forEach((p) => { slots.push([p, "why"]); slots.push([p, "free_note"]); });
  it.people.forEach((p) => slots.push([p, "role"]));
  if (x.length === slots.length) slots.forEach(([o, k], i) => { if (o[k] && x[i]) o[k] = x[i]; });
}

let EMB_MISSING = false;
async function loadEmb() {
  if (EMB) return EMB;
  if (EMB_MISSING) return null;
  const j = await getJSON("data/emb.json", null);
  if (!j || !j.v) { EMB_MISSING = true; return null; }
  const ids = Object.keys(j.v), vecs = ids.map((id) => {
    const b = atob(j.v[id]), a = new Int8Array(b.length);
    for (let i = 0; i < b.length; i++) a[i] = (b.charCodeAt(i) << 24) >> 24;
    return a;
  });
  const idx = {}; ids.forEach((id, i) => (idx[id] = i));
  return (EMB = { dim: j.dim, ids, vecs, idx });
}

/* ---------- keyword search (rare words count most) ---------- */
// EN<->RO synonym groups so a query in either language finds both.
const SYN = [
  ["anxiety", "anxious", "anxietate", "anxios", "anxioasa", "worry", "griji", "ingrijorare"], ["panic", "panica", "atac de panica"],
  ["overthink", "ruminat", "gandesc prea mult"], ["depress", "depresie", "deprimat", "trist", "sad", "low mood"],
  ["trauma", "traum", "ptsd", "cptsd"], ["anger", "angry", "furie", "nervos", "manie", "suparat"], ["shame", "rusine"], ["guilt", "vinovat"],
  ["fear", "frica", "teama"], ["sleep", "somn", "insomni"], ["breath", "respir"], ["boundar", "limit"], ["people pleas", "sa multumesc pe toti"],
  ["partner", "partener", "partenera", "husband", "sot", "wife", "sotie", "boyfriend", "iubit", "girlfriend", "iubita"],
  ["couple", "cuplu", "relationship", "relatie", "relatii"], ["fight", "cearta", "certuri", "conflict", "argument"],
  ["love", "iubire", "dragoste"], ["sex", "intimit", "intimacy"], ["trust", "incredere"], ["jealous", "gelozi", "gelos"],
  ["breakup", "break up", "despart", "despartire"], ["date", "intalnire", "dating"], ["lonely", "lonelin", "singur", "singuratate"],
  ["friend", "prieten"], ["parent", "parint", "mother", "mama", "father", "tata"], ["child", "copil", "copilarie", "inner child"],
  ["self esteem", "self-esteem", "stima de sine", "confidence", "incredere in sine"], ["self compassion", "compasiune"],
  ["procrastinat", "amanare", "aman"], ["focus", "concentr", "atentie", "attention"], ["time blind", "timp"],
  ["medication", "medicat", "medicament", "meds", "ritalin", "stimulant"], ["therap", "terapi", "terapeut", "psiholog", "psycholog"],
  ["book", "carte", "carti"], ["app", "aplicati"], ["podcast"], ["free", "gratuit"], ["burnout", "epuiz"], ["work", "munca", "job", "serviciu"],
  ["grief", "doliu", "pierdere", "loss"], ["cry", "plang", "plans"], ["stress", "stres"], ["calm", "linist"], ["regulat", "regla", "reglare"],
  ["attachment", "atasament"], ["avoidant", "evitant"], ["narciss", "narcis"], ["autism", "autist", "audhd"], ["clean", "curat", "curatenie"],
  ["money", "bani"], ["hormon", "menstr", "period", "ciclu"], ["food", "mancare", "eating", "alimentat"], ["body", "corp"],
];
const SYN_IDX = {};
for (const g of SYN) for (const w of g) SYN_IDX[w] = g;
const CRISIS = /\b(suicid|sinucid|kill myself|want to die|end my life|self.?harm|cutting myself|autovatam|ma omor|vreau sa mor|nu mai vreau sa traiesc|abuse|abuz|violen)/;
const STOP = new Set(("the a an and or of to in on for with my your our their his her how what whats when why where who which is are was were be been " +
  "do does did done doing it its at about from vs i im me we us you he she they them this that these those then than there here if so but not no " +
  "can cant could should would will shall may might must has have had get got any some all just very really also too like want need know " +
  "please tips advice ok okay one ones thing things way ways much many more most other something anything " +
  "si sa la cu de pe in un o ce cum cand unde care este sunt e a al ale ai au fi fost nu da mai foarte pentru din sau iar dar ca prin dupa " +
  "despre eu tu el ea noi voi ei ele meu mea fac face trebuie").split(" "));
const stem = (t) => (t.length > 4 ? t.replace(/(ings?|ies|es|ed|s|e)$/, "") : t);
function variants(t) {
  const st = stem(t), out = new Set([t]);
  if (st.length >= 3) out.add(st);
  for (const [w, g] of Object.entries(SYN_IDX))
    if (t === w || st === w || (w.length >= 4 && (t.startsWith(w) || st.startsWith(w))) || (st.length >= 5 && w.startsWith(st))) g.forEach((x) => out.add(x));
  return [...out].map((v) => (v.length <= 4 ? new RegExp("\\b" + v.replace(/[-]/g, "\\-")) : v));
}
const has = (txt, t) => (typeof t === "string" ? txt.includes(t) : t.test(txt));
const DF = new Map();
function idf(v) {
  const k = String(v);
  if (!DF.has(k)) { let n = 0; for (const it of ITEMS) if (has(it._all, v)) n++; DF.set(k, n); }
  const n = DF.get(k);
  return n ? Math.log(1 + ITEMS.length / n) : 0;
}
function search(q) {
  const toks = [...new Set(fold(q).split(/[^a-z0-9-]+/).filter((t) => t.length > 1 && !STOP.has(t)))];
  const terms = toks.map((t) => variants(t).map((v) => [v, idf(v)]).filter((x) => x[1] > 0)).filter((v) => v.length);
  if (!terms.length) return [];
  const W = terms.map((v) => Math.max(...v.map((x) => x[1])));
  const totalW = W.reduce((a, b) => a + b, 0), rarest = W.indexOf(Math.max(...W));
  const res = [], part = [];
  for (const it of ITEMS) {
    let score = 0, got = 0, hitRarest = false;
    terms.forEach((v, i) => {
      let s = 0;
      for (const [t, w] of v) {
        if (!has(it._all, t)) continue;
        let x = 0;
        if (has(it._title, t)) x += 6;
        if (has(it._tags, t)) x += 5;
        if (has(it._pts, t)) x += 3;
        if (has(it._sum, t)) x += 3;
        if (has(it._rest, t)) x += 1.5;
        if (has(it._tr, t)) x += 1;
        s = Math.max(s, x * w);
      }
      if (s) { got += W[i]; if (i === rarest) hitRarest = true; }
      score += s;
    });
    const cover = got / totalW;
    if (!score) continue;
    let final = score * cover * cover + it.useful * 0.3;
    if (it.category === "off-topic" || it.type === "humor-relatable") final *= 0.6;
    if (hitRarest || cover >= 0.7) res.push([final, it]);
    else if (cover >= 0.35) part.push([final, it]);
  }
  const top = (arr, f) => { arr.sort((a, b) => b[0] - a[0]); const cut = arr.length ? arr[0][0] * f : 0; return arr.filter((x) => x[0] >= cut).map((x) => x[1]); };
  const strict = top(res, 0.25);
  // Few exact matches (e.g. a rare word): add the best partial matches after them.
  return strict.length >= 5 ? strict : [...strict, ...top(part, 0.4).slice(0, 30)];
}

/* ---------- Gemini (optional AI answers; needs the user's own key, stored only on the device) ---------- */
const ASK_MODELS = [["gemini-3.5-flash", 30000], ["gemini-3.1-flash-lite", 30000]];
async function gfetch(path, body, timeout = 30000) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${path}`, { method: "POST", signal: ctl.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey() }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || "HTTP " + r.status);
    return j;
  } finally { clearTimeout(t); }
}
async function semantic(q, k = 20) {
  const e = await loadEmb();
  if (!e) return [];
  const r = await gfetch("gemini-embedding-001:embedContent", { content: { parts: [{ text: q }] }, taskType: "RETRIEVAL_QUERY", outputDimensionality: e.dim }, 15000);
  const qv = r.embedding.values;
  const sc = e.vecs.map((v, i) => { let s = 0; for (let d = 0; d < qv.length; d++) s += qv[d] * v[d]; return [s, e.ids[i]]; });
  return sc.sort((a, b) => b[0] - a[0]).slice(0, k).map((x) => BY_ID[x[1]]).filter(Boolean);
}
/* Ask conversations: {q0: {src: [ids], turns: [{q, text}]}}, last 20 kept on the device so follow-ups and answers survive a reload. */
const CHAT_MAX = 20;
const chatGet = (q0) => store.get("askChats", {})[q0];
function chatSave(q0, chat) {
  const all = store.get("askChats", {});
  delete all[q0]; all[q0] = chat;
  const ks = Object.keys(all); while (ks.length > CHAT_MAX) delete all[ks.shift()];
  store.set("askChats", all);
}
async function ask(q, chat) {
  const prev = chat.turns;
  const qq = prev.length ? `${prev[prev.length - 1].q}\n${q}` : q;
  const kw = search(q).slice(0, 10);
  let sem = [];
  try { sem = await semantic(qq, 20); } catch (e) { console.warn("semantic", e); }
  const seen = new Set(chat.src), fresh = [];
  for (const it of [...sem.slice(0, 12), ...kw, ...sem.slice(12)])
    if (it && !seen.has(it.id) && it.category !== "off-topic") { seen.add(it.id); fresh.push(it.id); if (fresh.length >= (prev.length ? 10 : 22)) break; }
  const srcIds = [...chat.src, ...fresh].slice(0, 45);
  const cand = srcIds.map((id) => BY_ID[id]);
  const src = cand.map((it, i) => it && `[${i + 1}] ${it.title} (by @${it.author}${it.credentials ? ", " + it.credentials : ""}; ${TYPE_LABEL[it.type] || it.type})
Summary: ${it.summary}
Key points: ${it.key_points.join(" | ")}${it.scripts.length ? "\nWhat to say: " + it.scripts.join(" | ") : ""}${it.exercises.length ? "\nTry this: " + it.exercises.join(" | ") : ""}${it.caution ? "\nCaution: " + it.caution : ""}`).filter(Boolean).join("\n\n");
  const convo = prev.length ? `This is a follow-up in an ongoing conversation. Earlier:\n${prev.map((t) => `Q: ${t.q}\nA: ${t.text}`).join("\n\n")}\n\nNow they ask: «${q}»
Answer the new question in the context of the conversation. You may clarify, rephrase, compare or give concrete examples built on the sources, but keep the same rules.` : `Someone asks: «${q}»`;
  const prompt = `You are a warm, practical helper inside a private library of saved videos about therapy, mental health, ADHD and couples. ${convo}

Answer ONLY from the numbered sources below (summaries of saved Instagram/TikTok/Facebook videos). Cite sources inline like [3] or [2][5] right after each idea; when several sources say the same thing, cite them together. If the sources do not really answer the question, say so honestly in one sentence and suggest what to search instead. Never invent advice that is not in the sources.
If the question suggests a crisis (thoughts of suicide or self-harm, abuse, danger), start with a short, kind sentence encouraging them to contact a crisis line or emergency services now (112 in Europe).
Keep it short and easy to scan on a phone: one plain sentence first, then bullet points ("- "). Use **bold** for the key actions. Answer in the same language as the question. Do not add a disclaimer (the app already shows one).

SOURCES:
${src}`;
  let text = "", err = "";
  for (const [model, ms] of ASK_MODELS) {
    try {
      const r = await gfetch(`${model}:generateContent`, { contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2 } }, ms);
      text = (r.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("").trim();
      if (text) break;
    } catch (e) { err = e.name === "AbortError" ? "timed out" : e.message; console.warn(model, err); }
  }
  if (!text) throw new Error(err || "no answer");
  chat.src = srcIds; chat.turns = [...prev, { q, text }];
  return chat;
}
function renderAnswer(text, cand, cited) {
  const cite = (n) => { const it = cand[n - 1]; if (!it) return ""; if (!cited.includes(it)) cited.push(it);
    return `<a class="cite" href="#/item/${enc(it.id)}" title="${esc(it.title)}">${cited.indexOf(it) + 1}</a>`; };
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*]+)\*/g, "$1<i>$2</i>").replace(/\[(\d+(?:\s*,\s*\d+)*)\]/g, (_, ns) => ns.split(/\s*,\s*/).map((n) => cite(+n)).join(""));
  let html = "", inList = false;
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*[-*•]\s+(.*)/);
    if (m) { if (!inList) { html += "<ul>"; inList = true; } html += `<li>${inline(m[1])}</li>`; continue; }
    if (inList) { html += "</ul>"; inList = false; }
    if (line.trim()) html += `<p>${inline(line.replace(/^#+\s*/, ""))}</p>`;
  }
  if (inList) html += "</ul>";
  return `<div class="answer">${html}</div>`;
}
const ONLY_LIB = () => L("🔒 Answers come only from the videos in this library — nothing is searched on the internet.",
  "🔒 Răspunsurile vin doar din videoclipurile din această bibliotecă — nu se caută nimic pe internet.");
function renderChat(q0, chat, pending, err) {
  const cand = chat.src.map((id) => BY_ID[id]), cited = [];
  const turns = chat.turns.map((t, i) => (i ? `<div class="askq">${esc(t.q)}</div>` : "") + renderAnswer(t.text, cand, cited)).join("");
  const wait = pending ? `<div class="askq">${esc(pending)}</div>` + (err ? `<div class="muted">${L("✨ Couldn't get an AI answer", "✨ Nu am putut obține un răspuns AI")} (${esc(err)}). <button class="btn ghost sm" data-askf="${esc(pending)}">${L("Try again", "Încearcă din nou")}</button></div>`
    : `<div class="asking"><span class="spin"></span> ${L("Reading the videos for you…", "Citesc videoclipurile pentru tine…")}</div>`) : "";
  return `<div class="askhead">${L("✨ Answer from your videos", "✨ Răspuns din videoclipurile tale")}</div><div class="onlylib small">${ONLY_LIB()}</div>${turns}${wait}
    <form class="follow" data-q0="${esc(q0)}"><input name="fq" autocomplete="off" enterkeyhint="send" placeholder="${L("Ask a follow-up…", "Întreabă mai departe…")}" ${pending && !err ? "disabled" : ""}><button class="btn" ${pending && !err ? "disabled" : ""} aria-label="${L("Send", "Trimite")}">➤</button></form>
    <div class="med small">${L("🌿 This isn't therapy or medical advice — talk to a professional for your situation.", "🌿 Nu e terapie sau sfat medical — vorbește cu un specialist despre situația ta.")}</div>
    ${cited.length ? `<h3>${L("Sources used", "Surse folosite")}</h3><div class="list">${cited.map((it, i) => card(it, i + 1)).join("")}</div>` : ""}`;
}
async function runAsk(q0, follow) {
  const box = $("#askBox");
  if (!box) return;
  const chat = chatGet(q0) || { src: [], turns: [] };
  if (!follow && chat.turns.length) { box.innerHTML = renderChat(q0, chat); return; }
  const q = follow || q0;
  box.innerHTML = chat.turns.length ? renderChat(q0, chat, q) : `<div class="asking"><span class="spin"></span> ${L("Reading the videos for you…", "Citesc videoclipurile pentru tine…")}</div>`;
  try {
    await ask(q, chat);
    chatSave(q0, chat);
    if ($("#askBox") === box) { box.innerHTML = renderChat(q0, chat); if (follow) box.querySelectorAll(".askq")[chat.turns.length - 2]?.scrollIntoView({ behavior: "smooth", block: "start" }); }
  } catch (e) {
    const m = e.name === "AbortError" ? "timed out" : e.message;
    if ($("#askBox") !== box) return;
    box.innerHTML = chat.turns.length ? renderChat(q0, chat, q, m)
      : `<div class="muted">${L("✨ Couldn't get an AI answer", "✨ Nu am putut obține un răspuns AI")} (${esc(m)}). <button class="btn ghost sm" data-ask="${esc(q0)}">${L("Try again", "Încearcă din nou")}</button></div>`;
  }
}
document.addEventListener("submit", (e) => {
  const f = e.target.closest(".follow");
  if (!f) return;
  e.preventDefault();
  const v = f.fq.value.trim();
  if (v) { f.fq.blur(); runAsk(f.dataset.q0, v); }
});

/* ---------- help lines per country ---------- */
const SOS = L("Emergency — ambulance, police, fire", "Urgențe — ambulanță, poliție, pompieri");
const H24 = L("24/7, free", "24/7, gratuit"), FREE = L("free", "gratuit");
const CNAME = { Romania: ["Romania", "România"], Moldova: ["Moldova", "Moldova"], "United Kingdom": ["United Kingdom", "Regatul Unit"], Germany: ["Germany", "Germania"],
  Netherlands: ["Netherlands", "Țările de Jos"], Italy: ["Italy", "Italia"], Spain: ["Spain", "Spania"], France: ["France", "Franța"], "United States": ["United States", "Statele Unite"] };
const cName = (c) => (CNAME[c] ? L(...CNAME[c]) : c);
const countrySel = (id, cur) => `<select id="${id}">${Object.keys(CNAME).map((c) => `<option value="${c}" ${cur === c ? "selected" : ""}>${esc(cName(c))}</option>`).join("")}</select>`;
const HELPS = {
  Romania: { sos: "112", lines: [
    ["🚨", "112", SOS, H24],
    ["💬", "0374 456 420", L("DepreHUB — emotional support for anyone", "DepreHUB — sprijin emoțional pentru oricine"), H24],
    ["🕊️", "0800 801 200", L("TelVerde Antisuicid — if you have dark thoughts", "TelVerde Antisuicid — dacă ai gânduri negre"), FREE],
    ["🛡️", "0800 500 333", L("Domestic violence helpline", "Linia pentru victimele violenței domestice"), H24]] },
  Moldova: { sos: "112", lines: [
    ["🚨", "112", SOS, H24],
    ["🛡️", "0800 88008", L("Helpline for women and girls facing violence", "Linia pentru femei și fete care se confruntă cu violența"), L("free & confidential", "gratuit și confidențial")]] },
  "United Kingdom": { sos: "999", lines: [
    ["🚨", "999", SOS, H24], ["🩺", "111", L("NHS 111 — urgent advice (England, Scotland, Wales)", "NHS 111 — sfat medical urgent (Anglia, Scoția, Țara Galilor)"), H24],
    ["💬", "116 123", L("Samaritans — whatever you're going through", "Samaritans — orice ai trece"), H24],
    ["🛡️", "0808 2000 247", L("Refuge — domestic abuse (England)", "Refuge — violență domestică (Anglia)"), H24]] },
  Germany: { sos: "112", lines: [
    ["🚨", "112", L("Ambulance and fire — police: 110", "Ambulanță și pompieri — poliție: 110"), H24],
    ["💬", "116 123", L("TelefonSeelsorge — emotional support, anonymous", "TelefonSeelsorge — sprijin emoțional, anonim"), H24],
    ["🛡️", "116 016", L("Hilfetelefon Gewalt gegen Frauen — violence against women, many languages", "Hilfetelefon Gewalt gegen Frauen — violență împotriva femeilor, în multe limbi"), H24]] },
  Netherlands: { sos: "112", lines: [
    ["🚨", "112", SOS, H24],
    ["🕊️", "113", L("113 Zelfmoordpreventie — if you have dark thoughts (also free: 0800 0113)", "113 Zelfmoordpreventie — dacă ai gânduri negre (gratuit și la 0800 0113)"), "24/7"],
    ["🛡️", "0800 2000", L("Veilig Thuis — domestic violence", "Veilig Thuis — violență domestică"), H24]] },
  Italy: { sos: "112", lines: [
    ["🚨", "112", SOS, H24], ["💬", "02 2327 2327", L("Telefono Amico — emotional support", "Telefono Amico — sprijin emoțional"), "24/7"],
    ["🛡️", "1522", L("Violence and stalking helpline", "Linia pentru violență și hărțuire"), H24]] },
  Spain: { sos: "112", lines: [
    ["🚨", "112", SOS, H24], ["🕊️", "024", L("Suicidal behaviour helpline", "Linia pentru prevenirea suicidului"), H24],
    ["🛡️", "016", L("Gender violence helpline", "Linia pentru violența de gen"), H24]] },
  France: { sos: "112", lines: [
    ["🚨", "112", SOS + L(" (medical: 15)", " (medical: 15)"), H24], ["🕊️", "3114", L("Suicide prevention line", "Linia de prevenire a suicidului"), H24],
    ["🛡️", "3919", L("Violences Femmes Info", "Violences Femmes Info — violență împotriva femeilor"), H24]] },
  "United States": { sos: "911", lines: [
    ["🚨", "911", SOS, "24/7"], ["🕊️", "988", L("988 Suicide & Crisis Lifeline (call or text)", "988 — linia pentru criză și suicid (apel sau SMS)"), H24],
    ["🛡️", "1-800-799-7233", L("National Domestic Violence Hotline", "Linia națională pentru violență domestică"), H24]] },
};
const helpSet = () => HELPS[HOME()] || HELPS.Romania;
const helpSources = {
  Romania: ["iasp.findahelpline.com/countries/ro", "mentalhealthforromania.org/serviciu/hotlines/"],
  Moldova: ["anpcv.gov.md/en/asistenta/lista-institutiilor/ao-centrul-international-la-strada.html"],
  "United Kingdom": ["www.nhs.uk/nhs-services/urgent-and-emergency-care-services/when-to-use-111/", "www.nhs.uk/live-well/getting-help-for-domestic-violence/", "www.samaritans.org/"],
  Germany: ["www.telefonseelsorge.de/", "www.hilfetelefon.de/"],
  Netherlands: ["www.113.nl/", "veiligthuis.nl/"],
  Italy: ["www.telefonoamico.it/", "www.1522.eu/"],
  Spain: ["www.sanidad.gob.es/eu/linea024/home.htm", "violenciagenero.igualdad.gob.es/informacion-3/recursos/telefono016/"],
  France: ["sante.gouv.fr/que-faire-et-qui-sadresser-face-une-crise-suicidaire", "arretonslesviolences.gouv.fr/besoin-d-aide"],
  "United States": ["www.samhsa.gov/mental-health/988", "www.thehotline.org/"]
};
function helpPage() {
  const H = helpSet();
  return `<h1>${L("🆘 Help lines", "🆘 Linii de ajutor")}</h1>
    <p class="muted">${L("You're not alone. Reaching out is a brave thing to do.", "Nu ești singur(ă). Să ceri ajutor e un lucru curajos.")} ${L("Numbers for", "Numere pentru")} <b>${esc(cName(HOME()))}</b> · <a href="#/settings">${L("change country", "schimbă țara")}</a></p>
    ${window.LibraryCore?.helpLines?.(H) ?? `<div class="helplist">${H.lines.map(([icon, number, label, hours]) =>
      `<div class="helpitem ${number === H.sos ? "sos" : ""}"><div><b>${icon} ${esc(label)}</b><small>${esc(hours)}</small></div>
        <a class="btn ${number === H.sos ? "" : "ghost"}" href="tel:${number.replace(/\D/g, "")}">📞 ${number}</a></div>`).join("")}</div>`}
    <p class="muted small">${L("Numbers checked against public listings, Dec 2026. Check current hours:", "Numere verificate în surse publice, dec. 2026. Verifică programul actual:")}
      ${(helpSources[HOME()] || helpSources.Romania).map(url => `<a href="https://${url}" target="_blank" rel="noreferrer">${url.split("/")[0]} ↗</a>`).join(" · ")}</p>
    <p class="muted small">${L("Other countries:", "Alte țări:")} <a href="https://findahelpline.com" target="_blank" rel="noopener">findahelpline.com ↗</a>.
      ${L("You can hide the help bar at the bottom of pages in More → Help lines.", "Poți ascunde bara de ajutor de la finalul paginilor din Mai mult → Linii de ajutor.")}</p>`;
}
const crisisBox = () => `<div class="box sens crisis">💚 <b>${L("If you're in crisis or thinking about hurting yourself, please reach out now.", "Dacă treci printr-o criză sau te gândești să-ți faci rău, te rog cere ajutor acum.")}</b>
  <div>${L("Emergency", "Urgențe")}: <a href="tel:${helpSet().sos}"><b>${helpSet().sos}</b></a> · <a href="#/help">${L("Help lines →", "Linii de ajutor →")}</a></div></div>`;

/* ---------- components ---------- */
function card(it, num) {
  const badges = [
    it.lang && it.lang !== "en" ? `<span class="badge">${esc(it.lang.toUpperCase())}</span>` : "",
    it.health ? `<span class="badge med">${L("🩺 Health topic", "🩺 Subiect de sănătate")}</span>` : "",
    it.sensitive ? `<span class="badge sens">⚠️ ${esc(it.sensitive)}</span>` : "",
  ].join("");
  return `<a class="card" href="#/item/${enc(it.id)}">
    <div class="th ${it.sensitive ? "blur" : ""}"><img loading="lazy" src="${esc(thumb(it))}" alt=""><span class="play">${it.kind === "video" ? "▶" : "▦"}</span>${num ? `<span class="num">${num}</span>` : ""}</div>
    <div class="cb"><div class="t">${esc(it.title)}</div><div class="s">${esc(it.summary)}</div>
    <div class="meta">${secIcon(it.section)} ${esc(catName(it.category))} · ${at(it)} <span class="stars">${"★".repeat(it.useful)}</span></div>
    ${badges ? `<div class="meta">${badges}</div>` : ""}</div></a>`;
}
const mini = (it) => `<a class="mini" href="#/item/${enc(it.id)}"><div class="th ${it.sensitive ? "blur" : ""}"><img loading="lazy" src="${esc(thumb(it))}" alt=""><span class="play">${PLAT[it.platform] || ""}</span></div><b>${esc(it.title)}</b></a>`;
function mosaic(list, used) {
  const sorted = [...new Set(list.slice().sort((a, b) => !!a.sensitive - !!b.sensitive || b.useful - a.useful || (a.id > b.id ? 1 : -1)).map(thumb))];
  let th = used ? sorted.filter((t) => !used.has(t)).slice(0, 4) : [];
  if (th.length < 4) th = [...new Set([...th, ...sorted])].slice(0, 4);
  if (used) th.forEach((t) => used.add(t));
  return `<div class="mosaic m${th.length}">${th.map((t) => `<img loading="lazy" src="${esc(t)}" alt="">`).join("")}</div>`;
}
const coll = (href, title, list, emoji = "", count = list.length, used) =>
  `<a class="coll" href="${href}">${mosaic(list, used)}<div class="cl"><b>${emoji ? emoji + " " : ""}${esc(title)}</b><small>${nVideos(count)}</small></div></a>`;
function paged(list, key, render = card, cls = "list") {
  const n = (paged.state[key] ||= 30);
  const html = list.slice(0, n).map((x) => render(x)).join("");
  const more = list.length > n ? `<button class="btn ghost more" data-more="${esc(key)}">${L("Show more", "Arată mai multe")} (${list.length - n})</button>` : "";
  return `<div class="${cls}">${html || `<div class="empty">${L("Nothing here yet.", "Nimic aici încă.")}</div>`}</div>${more}`;
}
paged.state = {};
const byUseful = (a, b) => b.useful - a.useful || (b.credentials ? 1 : 0) - (a.credentials ? 1 : 0) || (b.added || "").localeCompare(a.added || "") || (a.id > b.id ? 1 : -1);
const bookLinks = (cls = "btn ghost") => ["en", "ro"].filter((l) => BOOK[l]).sort((a) => (a === LANG ? -1 : 1))
  .map((l) => `<a class="${cls}" href="book/therapy_book_${l}.pdf" target="_blank" rel="noopener">📖 ${l === "en" ? "English" : "Română"} (PDF) ↗</a>`).join("");

/* ---------- resources (aggregated across all items) ---------- */
function resAgg() {
  if (RES) return RES;
  const agg = {};
  for (const it of ITEMS) {
    if (it.category === "off-topic") continue;
    for (const x of it.resources) {
      const k = libKey(x.name);
      if (!k) continue;
      const r = (agg[k] ||= { k, name: x.name, author: "", kinds: {}, prices: {}, free_note: "", whys: [], items: [], secs: new Set() });
      if (!r.items.includes(it)) r.items.push(it);
      if (x.author && !r.author) r.author = x.author;
      if (x.kind) r.kinds[x.kind] = (r.kinds[x.kind] || 0) + 1;
      if (x.price && x.price !== "unknown") r.prices[x.price] = (r.prices[x.price] || 0) + 1;
      if (x.free_note && x.free_note.length > r.free_note.length) r.free_note = x.free_note;
      if (x.why && !r.whys.some((w) => w[0] === x.why)) r.whys.push([x.why, it]);
      it.sections.forEach((s) => r.secs.add(s));
    }
  }
  const top = (o, order) => Object.entries(o).sort((a, b) => b[1] - a[1] || order.indexOf(a[0]) - order.indexOf(b[0]))[0]?.[0];
  for (const r of Object.values(agg)) {
    r.kind = top(r.kinds, KINDS) || "other";
    r.price = top(r.prices, ["freemium", "free", "paid"]) || "unknown";
    r.why = r.whys[0]?.[0] || "";
  }
  return (RES = Object.values(agg).sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name)));
}
const resImg = (r) => LIBIMG[`books:${r.k}`] && r.kind === "book" ? LIBIMG[`books:${r.k}`] : LIBIMG[`${r.kind}:${r.k}`] || LIBIMG[`${r.kind}s:${r.k}`] || "";
const resCover = (r, cls = "rcov") => { const img = resImg(r);
  return img ? `<img class="${cls}" loading="lazy" src="${esc(img)}" alt="">` : `<span class="${cls} emo k-${esc(r.kind)}">${kindOf(r.kind)[0]}</span>`; };
const resCard = (r) => `<a class="rcard" href="#/res/${enc(r.k)}">${resCover(r)}<div class="rb">
  <div class="rh"><b>${esc(r.name)}</b>${priceBadge(r.price)}</div>
  ${r.author ? `<small class="muted">${esc(r.author)}</small>` : ""}
  ${r.free_note ? `<div class="fnote">🆓 ${esc(r.free_note)}</div>` : ""}
  ${r.why ? `<div class="why">${esc(r.why)}</div>` : ""}
  <span class="cnt">${kindOf(r.kind)[0]} ${esc(kindOf(r.kind)[2])} · ${nVideos(r.items.length)}</span></div></a>`;
function resources(params) {
  const p = params.get("p") || "all", sec = params.get("sec") || "", kind = params.get("k") || "";
  const all = resAgg();
  const base = all.filter((r) => !sec || r.secs.has(sec));
  const rows = base.filter((r) => p === "all" || r.price === p);
  const link = (k, v) => { const q = new URLSearchParams(params); v ? q.set(k, v) : q.delete(k); return "#/resources" + (q.toString() ? "?" + q : ""); };
  const n = (pp) => base.filter((r) => pp === "all" || r.price === pp).length;
  const seg = ["free", "freemium", "paid", "all"].map((pp) => `<a class="seg-b ${pp} ${p === pp ? "on" : ""}" href="${link("p", pp === "all" ? "" : pp)}">${pp === "all" ? L("All", "Toate") : PRICE[pp]}<small>${n(pp)}</small></a>`).join("");
  const secChips = [["", L("All topics", "Toate temele")], ...SECTIONS.map((s) => [s, `${secIcon(s)} ${secName(s)}`])]
    .map(([s, l]) => `<a class="chip ${sec === s ? "on" : ""}" href="${link("sec", s)}">${esc(l)}</a>`).join("");
  const kinds = KINDS.concat("other").filter((k) => rows.some((r) => r.kind === k));
  const kindChips = kinds.length > 1 ? `<div class="chips qchips">${kinds.map((k) => `<a class="chip ${kind === k ? "on" : ""}" href="${link("k", kind === k ? "" : k)}">${kindOf(k)[0]} ${esc(kindOf(k)[1])} · ${rows.filter((r) => r.kind === k).length}</a>`).join("")}</div>` : "";
  const groups = kinds.filter((k) => !kind || k === kind).map((k) => {
    const rr = rows.filter((r) => r.kind === k);
    return `<h2>${kindOf(k)[0]} ${esc(kindOf(k)[1])} <small class="muted">${rr.length}</small></h2>${paged(rr, `res:${k}:${p}:${sec}`, resCard, "rlist")}`;
  }).join("");
  const intro = p === "free" ? L("Free to use — no payment needed.", "Gratuite — nu trebuie să plătești nimic.")
    : p === "freemium" ? L("Free to start; extra features cost money. “🆓” tells you what you get for free.", "Gratuite la început; funcțiile extra costă. „🆓” îți spune ce primești gratuit.")
    : p === "paid" ? L("Cost money — sometimes with a free sample or trial (see 🆓).", "Costă bani — uneori cu o mostră sau o perioadă de probă gratuită (vezi 🆓).")
    : L("Books, apps, podcasts and more mentioned in the videos.", "Cărți, aplicații, podcasturi și altele menționate în videoclipuri.");
  return `<h1>${L("📚 Resources", "📚 Resurse")}</h1>
    <div class="seg">${seg}</div>
    <p class="muted small">${intro}</p>
    <div class="chips">${secChips}</div>${kindChips}
    <div class="chips"><a class="chip soft" href="#/people">${L("🎥 Creators", "🎥 Creatori")} →</a><a class="chip soft" href="#/people?t=people">${L("👤 Experts cited", "👤 Experți citați")} →</a></div>
    ${rows.length ? groups : `<div class="empty">${all.length ? L("No resources match these filters.", "Nicio resursă nu se potrivește acestor filtre.") : L("No resources yet.", "Nicio resursă încă.")}</div>`}
    ${Object.keys(LIBIMG).length ? `<p class="muted small">${L("Covers come from web searches — they may occasionally be wrong.", "Copertele vin din căutări pe internet — uneori pot fi greșite.")}</p>` : ""}`;
}
function priceCompare(r, q) {
  if (r.kind !== "book" && !(r.kind === "tool" && /card deck|notebook|planner/i.test(r.name))) return "";
  const region = { Romania: "ro", Moldova: "md", Germany: "de", Netherlands: "nl", Italy: "it", Spain: "es", France: "fr", "United Kingdom": "gb", "United States": "us" }[HOME()] || "ro";
  const shops = [["Google Shopping", `https://www.google.com/search?tbm=shop&gl=${region}&q=${enc(q)}`],
    ...(region === "ro" ? [["Compari.ro", `https://www.compari.ro/CategorySearch.php?st=${enc(q)}`], ["eMAG", `https://www.emag.ro/search/${enc(q)}`]] :
      [["Bing Shopping", `https://www.bing.com/shop?q=${enc(q)}&cc=${region}`]])];
  return `<details class="box"><summary>${L("Compare prices · print or physical items", "Compară prețuri · ediții tipărite sau obiecte")}</summary>
    <p class="small">${L("Open these searches, then enter two totals including delivery in the same currency. Check the edition. No live prices here.", "Deschide căutările și introdu două totaluri cu livrare, în aceeași monedă. Verifică ediția. Prețurile nu sunt preluate automat.")}</p>
    <div class="row">${shops.map(([name, url]) => `<a class="chip" target="_blank" rel="noreferrer" href="${url}">${name} ↗</a>`).join("")}</div>
    <div id="offers">${["A", "B"].map(v => `<label style="display:block;margin:8px 0">${L("Total", "Total")} ${v} <input type="number" min="0" step="0.01" inputmode="decimal" style="width:9em"></label>`).join("")}<output aria-live="polite"></output></div></details>`;
}
document.addEventListener("input", e => {
  const box = e.target.closest("#offers");
  if (!box) return;
  const [a, b] = [...box.querySelectorAll("input")].map(i => i.validity.valid ? Math.round(i.valueAsNumber * 100) : NaN);
  const diff = (Math.abs(a - b) / 100).toLocaleString(LANG, { minimumFractionDigits: 2 });
  box.querySelector("output").textContent = !Number.isFinite(a + b) ? "" : a === b ? L("Same total", "Totaluri egale")
    : `${a < b ? "A" : "B"} ${L("is cheaper by", "e mai ieftină cu")} ${diff}`;
});
function resPage(k) {
  const r = resAgg().find((x) => x.k === k);
  if (!r) return `<div class="empty">${L("Not found.", "Nu a fost găsit.")}</div>`;
  const q = [r.name, r.author].filter(Boolean).join(" ");
  return `<div class="rhead">${resCover(r, "rcov big")}<div><h1>${esc(r.name)}</h1>
      ${r.author ? `<div class="muted">${esc(r.author)}</div>` : ""}
      <div class="row" style="margin-top:6px">${priceBadge(r.price)}<span class="chip">${kindOf(r.kind)[0]} ${esc(kindOf(r.kind)[2])}</span>${[...r.secs].map((s) => `<span class="chip">${secIcon(s)} ${esc(secName(s))}</span>`).join("")}</div></div></div>
    ${r.free_note ? `<div class="box free">🆓 <b>${L("What you get for free", "Ce primești gratuit")}:</b> ${esc(r.free_note)}</div>` : ""}
    ${r.whys.length ? `<div class="box"><h3 style="margin-top:0">${L("Why it's recommended", "De ce e recomandată")}</h3><ul class="points">${r.whys.map(([w, it]) => `<li>${esc(w)} <a class="muted" href="#/item/${enc(it.id)}">— ${at(it)}</a></li>`).join("")}</ul></div>` : ""}
    ${priceCompare(r, q)}
    <p><a class="btn ghost" href="https://www.google.com/search?q=${enc(q)}" target="_blank" rel="noopener">🔎 ${L("Find it online", "Caută pe internet")} ↗</a></p>
    <h2>${L("Mentioned in", "Menționată în")} ${nVideos(r.items.length)}</h2>${paged(r.items.slice().sort(byUseful), "resv" + k)}`;
}

/* ---------- views ---------- */
let AFTER = [];
let BEST_SEED = Math.random();
const fmtDay = (d) => new Date(d + "T12:00").toLocaleDateString(LANG === "ro" ? "ro-RO" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
/* "New videos added": items carry an `added` date (YYYY-MM-DD) from the pipeline; the pill stays hidden until some do. */
function newPill() {
  const vis = visible(), dates = [...new Set(vis.filter((i) => i.added).map((i) => i.added))].sort().reverse();
  if (!dates.length) return "";
  const seen = store.get("newSeen", ""), unseen = dates.filter((d) => d > seen);
  const from = unseen.length ? unseen[unseen.length - 1] : dates[0];
  const n = vis.filter((i) => i.added && i.added >= from).length;
  return `<a class="newpill ${unseen.length ? "fresh" : ""}" href="#/browse?new=${from}" data-newseen="${dates[0]}">🆕 <b>${n} ${L(n === 1 ? "new video added" : "new videos added", n === 1 ? "videoclip nou adăugat" : "videoclipuri noi adăugate")} <small>· ${fmtDay(dates[0])}</small></b><span>${L("See them →", "Vezi aici →")}</span></a>`;
}
/* "Idea of the day": uses data/facts.json (pipeline/fun_facts.py) when it exists, otherwise a key point from a top-rated video.
   The 💡 button wiggles until today's idea has been opened. */
let FACTS = null;
const todayN = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
async function factOfDay() {
  if (!FACTS) FACTS = await getJSON("data/facts.json?v=" + todayN(), []);
  if (Array.isArray(FACTS) && FACTS.length) {
    const f = FACTS[(todayN() * 7919) % FACTS.length];
    return { fact: true, text: LANG === "ro" ? f.ro : f.en, it: BY_ID[f.id] };
  }
  const pool = visible().filter((i) => i.useful >= 4 && !i.sensitive && i.type !== "humor-relatable" && i.key_points.length).sort((a, b) => (a.id > b.id ? 1 : -1));
  if (!pool.length) return null;
  const it = pool[(todayN() * 7919) % pool.length];
  return { fact: false, text: it.key_points[todayN() % it.key_points.length], it };
}
const factState = () => $("#factBtn")?.classList.toggle("wiggle", store.get("factDay", 0) !== todayN());
const shareButton = (text, hash) => `<button type="button" class="chip" data-public-text="${esc(text)}" data-public-hash="${esc(hash)}">${L("Share", "Distribuie")} ↗</button>`;
document.addEventListener("click", async e => {
  const btn = e.target.closest("[data-public-text]");
  if (!btn) return;
  const { publicText: text, publicHash: hash } = btn.dataset;
  try {
    if (window.LibraryCore?.share) {
      if (await window.LibraryCore.share(text, hash)) btn.textContent = L("Copied ✓", "Copiat ✓");
      return;
    }
    const url = location.origin + location.pathname + hash;
    if (navigator.share) return await navigator.share({ text, url });
    await navigator.clipboard.writeText(`${text}\n${url}`);
    btn.textContent = L("Copied ✓", "Copiat ✓");
  } catch (err) {
    if (err.name !== "AbortError") btn.textContent = L("Could not share", "Distribuirea a eșuat");
  }
});
async function showFact() {
  const f = await factOfDay();
  if (!f || !f.text) return;
  const txt = f.text[0].toUpperCase() + f.text.slice(1);
  modal(`<div class="factm"><div class="factico" aria-hidden="true">💡</div><h2>${f.fact ? L("Did you know?", "Știai că…?") : L("Idea of the day", "Ideea zilei")}</h2><p>${esc(txt)}</p>
    ${f.it ? `<a class="btn ghost sm" href="#/item/${enc(f.it.id)}" data-modalclose>${L("▶ See the video", "▶ Vezi videoclipul")} · ${at(f.it)}</a>` : ""}
    ${shareButton(txt, f.it ? "#/item/" + enc(f.it.id) : "#/")}
    <p class="muted small">${L("A new one every day.", "Una nouă în fiecare zi.")}</p></div>`, "factcard");
}
function home() {
  const vis = visible();
  if (!vis.length) return `<div class="empty">${L("No videos yet.", "Niciun videoclip încă.")}</div>`;
  const secCards = SECTIONS.map((s) => {
    const l = vis.filter((i) => inSec(i, s));
    return `<a class="seccard s-${s}" href="#/browse?sec=${s}"><span class="se">${secIcon(s)}</span><div><b>${esc(secName(s))}</b><small>${esc(SEC[s][2])}</small></div><span class="sc">${l.length}<small>${L("videos", "videoclipuri")}</small></span></a>`;
  }).join("");
  const res = resAgg(), nFree = res.filter((r) => r.price === "free").length;
  const extra = `<div class="duo"><a class="tile2" href="#/resources"><span>📚</span><b>${L("Resources", "Resurse")}</b><small>${res.length} ${L("books, apps, podcasts…", "cărți, aplicații, podcasturi…")}${nFree ? ` · ${nFree} ${L("free", "gratuite")}` : ""}</small></a>
    ${BOOK.en || BOOK.ro ? `<a class="tile2" href="book/therapy_book_${BOOK[LANG] ? LANG : BOOK.en ? "en" : "ro"}.pdf" target="_blank" rel="noopener"><span>📖</span><b>${L("The Book", "Cartea")}</b><small>${L("Everything in one PDF", "Totul într-un PDF")} ↗</small></a>` : ""}</div>`;
  const recent = vis.filter((i) => i.added).sort((a, b) => b.added.localeCompare(a.added) || (b.id > a.id ? 1 : -1));
  const recentRow = recent.length ? `<h2 class="row-h">${L("🆕 Recently added", "🆕 Adăugate recent")} <a class="muted" href="#/browse?sort=new">${L("See all →", "Vezi toate →")}</a></h2>
    <div class="hscroll">${recent.slice(0, 12).map(mini).join("")}</div>` : "";
  const rnd = (id) => { let h = BEST_SEED * 1e9; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 1e9; return h; };
  const best = SECTIONS.map((s) => {
    const l = vis.filter((i) => i.section === s && i.useful >= 5 && i.type !== "humor-relatable")
      .sort((a, b) => (b.credentials ? 1 : 0) - (a.credentials ? 1 : 0) || rnd(a.id) - rnd(b.id)).slice(0, 3);
    return l.length ? `<h2 class="row-h">${L("⭐ Best in", "⭐ Cele mai bune la")} ${secIcon(s)} ${esc(secName(s))} <a class="muted" href="#/browse?sec=${s}&min=5">${L("More →", "Mai multe →")}</a></h2><div class="list">${l.map((x) => card(x)).join("")}</div>` : "";
  }).join("");
  const ex = LANG === "ro"
    ? ["cum mă calmez într-un atac de panică", "cum să nu mai gândesc prea mult", "trucuri ADHD pentru amânare", "ce să spun după o ceartă", "cum pun limite părinților", "how to stop people pleasing"]
    : ["how to calm down during a panic attack", "how to stop overthinking", "ADHD tips for procrastination", "what to say after a fight", "how to set boundaries with parents", "cum pun limite"];
  AFTER.push(() => {
    let i = 0;
    clearInterval(home.timer);
    home.timer = setInterval(() => {
      const a = $("#exRot");
      if (!a) return clearInterval(home.timer);
      if (TOUR) return;
      a.classList.add("out");
      setTimeout(() => { i = (i + 1) % ex.length; a.textContent = ex[i]; a.href = "#/browse?q=" + enc(ex[i]); a.classList.remove("out"); }, 350);
    }, 3200);
  });
  AFTER.push(factState);
  const aud = (a, l) => vis.some((i) => i.audience.includes(a)) ? `<a class="chip soft" href="#/browse?aud=${a}">${l}</a>` : "";
  const quick = [aud("women", L("👩 For women", "👩 Pentru femei")), aud("men", L("👨 For men", "👨 Pentru bărbați")), aud("couples", L("💑 For couples", "💑 Pentru cupluri")),
    aud("adhd-adults", L("⚡ Adults with ADHD", "⚡ Adulți cu ADHD")),
    vis.some((i) => i.scripts.length) ? `<a class="chip soft" href="#/browse?say=1">${L("💬 What to say", "💬 Ce să spui")}</a>` : "",
    vis.some((i) => i.exercises.length) ? `<a class="chip soft" href="#/browse?ex=1">${L("🧘 Exercises to try", "🧘 Exerciții de încercat")}</a>` : ""].join("");
  return `<div class="hello"><h1>${L("Hi! 👋", "Bună! 👋")}</h1><span class="muted">${vis.length} ${L("videos, summarised & organised", "videoclipuri, rezumate și organizate")}</span>
    <button id="factBtn" class="factbtn" type="button" aria-label="${L("Idea of the day", "Ideea zilei")}" title="${L("Idea of the day", "Ideea zilei")}">💡</button></div>
    ${newPill()}
    ${calmBtn()}
    <div class="askcard"><b>✨ ${L("Ask anything", "Întreabă orice")}</b><span class="muted">${L("e.g.", "ex.")}</span>
      <a class="chip soft" id="exRot" href="#/browse?q=${enc(ex[0])}">${esc(ex[0])}</a></div>
    ${moodPicker()}
    <div class="secgrid">${secCards}</div>
    ${toolTiles()}
    ${quick ? `<div class="chips quick">${quick}</div>` : ""}
    ${extra}
    ${recentRow}
    ${best ? `<p class="muted small" style="margin-top:18px">${L("⭐ Rated 5/5 for usefulness: clear, practical, specific. Creators with professional credentials first.", "⭐ Notate 5/5 la utilitate: clare, practice, concrete. Creatorii cu pregătire profesională apar primii.")} <a href="#" data-shuffle>${L("🔀 Shuffle", "🔀 Amestecă")}</a></p>` : ""}
    ${best}`;
}

function browseRoot() {
  const vis = visible(), used = new Set();
  return `<h1>${L("Browse", "Explorează")}</h1>` + SECTIONS.map((s) => {
    const cats = Object.keys(CAT).filter((c) => CATSEC[c] === s && c !== "off-topic").map((c) => [c, vis.filter((i) => inCat(i, c))]).filter((x) => x[1].length);
    const n = vis.filter((i) => inSec(i, s)).length;
    if (!n) return "";
    return `<h2 class="row-h">${secIcon(s)} ${esc(secName(s))} <a class="muted" href="#/browse?sec=${s}">${L("All", "Toate")} ${n} →</a></h2>
      <div class="hscroll">${cats.map(([c, l]) => coll(`#/browse?cat=${c}`, catName(c), l, CAT_ICON[c], l.length, used)).join("")}</div>`;
  }).join("") + (ITEMS.some((i) => i.category === "off-topic") ? `<p><a class="chip" href="#/browse?cat=off-topic">🗃️ ${esc(catName("off-topic"))}</a></p>` : "");
}
function browse(params) {
  const f = Object.fromEntries(params);
  if (!Object.keys(f).length) return browseRoot();
  let list = f.q ? search(f.q) : ITEMS.slice();
  if (f.sec) list = list.filter((i) => inSec(i, f.sec));
  if (f.cat) list = list.filter((i) => inCat(i, f.cat));
  if (f.tag) list = list.filter((i) => i.tags.includes(f.tag));
  if (f.aud) list = list.filter((i) => i.audience.includes(f.aud));
  if (f.type) list = list.filter((i) => i.type === f.type);
  if (f.lang) list = list.filter((i) => i.lang === f.lang);
  if (f.plat) list = list.filter((i) => i.platform === f.plat);
  if (f.author) list = list.filter((i) => i.author === f.author);
  if (f.person) list = list.filter((i) => i.people.some((p) => libKey(p.name) === f.person));
  if (f.ex) list = list.filter((i) => i.exercises.length);
  if (f.say) list = list.filter((i) => i.scripts.length);
  if (f.min) list = list.filter((i) => i.useful >= +f.min);
  if (f.sens === "0") list = list.filter((i) => !i.sensitive);
  if (f.cat !== "off-topic") list = list.filter((i) => i.category !== "off-topic");
  if (f.new) list = list.filter((i) => i.added && i.added >= f.new);
  if (f.health) list = list.filter((i) => i.health);
  if (f.sort === "new" || f.new) list.sort((a, b) => (b.added || "").localeCompare(a.added || "") || (b.id > a.id ? 1 : -1));
  else if (!f.q || f.sort === "useful") list.sort(byUseful);

  const link = (k, v) => { const p = new URLSearchParams(params); v == null || f[k] === v ? p.delete(k) : p.set(k, v); return "#/browse?" + p; };
  const chip = (k, v, label) => `<a class="chip ${f[k] === v ? "on" : ""}" href="${link(k, v)}">${esc(label)}</a>`;
  const sel = (k, opts, label) => `<label class="muted">${label} <select data-k="${k}"><option value="">${L("Any", "Oricare")}</option>${opts}</select></label>`;
  const opt = (k, v, l) => `<option value="${esc(v)}" ${f[k] === v ? "selected" : ""}>${esc(l)}</option>`;
  const person = f.person ? ITEMS.flatMap((i) => i.people).find((p) => libKey(p.name) === f.person) : null;
  const title = f.new ? `${L("🆕 New videos", "🆕 Videoclipuri noi")} <small class="muted">${L("added", "adăugate")} ${f.new === [...new Set(ITEMS.map((i) => i.added || ""))].sort().pop() ? L("on", "pe") : L("since", "din")} ${fmtDay(f.new)}</small>`
    : f.q ? `${L("Results for", "Rezultate pentru")} “${esc(f.q)}”` : f.cat ? `${CAT_ICON[f.cat] || ""} ${esc(catName(f.cat))}`
    : f.tag ? `#${esc(tagName(f.tag))}` : f.author ? `@${esc(f.author)}` : person ? `👤 ${esc(person.name)}`
    : f.sec ? `${secIcon(f.sec)} ${esc(secName(f.sec))}` : f.sort === "new" ? L("🆕 Newest", "🆕 Cele mai noi") : L("Browse", "Explorează");
  const QL = { sens: { 0: L("🙈 No sensitive", "🙈 Fără sensibile") }, min: { 4: "★4+", 5: "★5" }, lang: { ro: "🇷🇴 RO", en: "🇬🇧 EN" },
    plat: PLAT, sort: { new: L("Newest", "Cele mai noi"), useful: L("Most useful", "Cele mai utile") }, ex: { 1: L("🧘 Has exercises", "🧘 Cu exerciții") }, say: { 1: L("💬 Has scripts", "💬 Cu replici") }, health: { 1: L("🩺 Health topics", "🩺 Subiecte de sănătate") } };
  const pillName = (k, v) => k === "cat" && (f.q || f.sec || f.tag) ? catName(v) : k === "sec" && (f.q || f.cat || f.tag) ? secName(v) : k === "type" ? TYPE_LABEL[v] || v
    : k === "aud" ? AUD_LABEL[v] || v : k === "tag" && (f.q || f.cat || f.sec) ? "#" + tagName(v) : QL[k]?.[v];
  const pills = Object.keys(f).filter((k) => pillName(k, f[k])).map((k) => `<a class="chip on" href="${link(k, null)}" aria-label="${L("Remove filter", "Scoate filtrul")}">${esc(pillName(k, f[k]))} ✕</a>`);
  const active = Object.keys(f).filter((k) => !["sort", "q", "sec", "cat", "tag", "author", "person"].includes(k)).length;

  let catRow = "";
  if (f.sec && !f.cat && !f.q) {
    const vis = visible().filter((i) => inSec(i, f.sec)), used = new Set();
    const cats = Object.keys(CAT).filter((c) => CATSEC[c] === f.sec).map((c) => [c, vis.filter((i) => inCat(i, c))]).filter((x) => x[1].length);
    catRow = `<p class="muted">${esc(SEC[f.sec]?.[2] || "")}</p>${f.sec === "adhd" ? `<a class="toolban t-adhd" href="#/adhd"><span>🧰</span><b>${L("ADHD toolkit", "Trucuri ADHD")}<small>${L("Concrete tricks from these videos — tick what works for you", "Trucuri concrete din aceste videoclipuri — bifează ce te ajută")}</small></b><i>→</i></a>`
      : f.sec === "couples" ? `<a class="toolban t-couple" href="#/couple"><span>💞</span><b>${L("Questions for us", "Întrebări pentru noi doi")}<small>${L("A card game for the two of you, made from these videos", "Un joc de cărți pentru voi doi, făcut din aceste videoclipuri")}</small></b><i>→</i></a>` : ""}<h2>${L("Topics", "Subiecte")}</h2><div class="hscroll">${cats.map(([c, l]) => coll(link("cat", c), catName(c), l, CAT_ICON[c], l.length, used)).join("")}</div>`;
  }
  const tagMap = {};
  list.forEach((i) => i.tags.forEach((t) => (tagMap[t] ||= []).push(i)));
  const topTags = Object.entries(tagMap).filter(([t, l]) => l.length >= 2 && t !== f.tag && l.length < list.length).sort((a, b) => b[1].length - a[1].length).slice(0, 14);
  const tagRow = topTags.length ? `<div class="chips qchips tagrow">${topTags.map(([t, l]) => `<a class="chip" href="${link("tag", t)}">#${esc(tagName(t))} · ${l.length}</a>`).join("")}<a class="chip soft" href="#/collections">${L("All collections →", "Toate colecțiile →")}</a></div>` : "";

  let askBox = "";
  if (f.q) {
    if (CRISIS.test(fold(f.q))) askBox += crisisBox();
    if (apiKey()) { askBox += `<div id="askBox" class="askbox"></div>`; AFTER.push(() => runAsk(f.q)); }
    else askBox += `<div class="askbox muted">${L("✨ Want a written answer with sources? Get a free Gemini key at " + keyLink() + " and paste it in <a href=\"#/settings\">More → AI answers</a>.",
      "✨ Vrei un răspuns scris, cu surse? Ia o cheie Gemini gratuită de pe " + keyLink() + " și lipește-o în <a href=\"#/settings\">Mai mult → Răspunsuri AI</a>.")}</div>`;
  }
  let authorBar = "";
  if (f.author) {
    const its = ITEMS.filter((i) => i.author === f.author), av = avatar(f.author, its[0]?.platform);
    const prof = its[0] ? profileUrl(f.author, its[0].platform) : "";
    authorBar = `<div class="row creator">${av ? `<img class="av big" src="${esc(av)}" alt="">` : ""}${its[0]?.author_name ? `<b>${esc(its[0].author_name)}</b>` : ""}
      ${prof ? `<a class="btn ghost sm" href="${prof}" target="_blank" rel="noopener">${L("Profile on", "Profil pe")} ${PLAT[its[0].platform]} ↗</a>` : ""}</div>`;
  }
  const catSel = SECTIONS.map((s) => `<optgroup label="${esc(secName(s))}">${Object.keys(CAT).filter((c) => CATSEC[c] === s).map((c) => opt("cat", c, catName(c))).join("")}</optgroup>`).join("");
  return `<h1>${title}</h1>${authorBar}${f.cat && !f.q ? `<p class="muted">${esc(catDesc(f.cat))}</p>` : ""}
  ${askBox}${catRow}
  <details class="filters"><summary><span>⚙️ ${L("Filters", "Filtre")}${active ? ` <b class="fcount">${active}</b>` : ""}</span><span class="muted">${list.length} ${L("videos", "videoclipuri")}</span></summary>
    <div class="row">${sel("sec", SECTIONS.map((s) => opt("sec", s, secName(s))).join(""), L("Section", "Secțiune"))}
    ${sel("cat", catSel, L("Topic", "Subiect"))}
    ${sel("type", Object.entries(TYPE_LABEL).map(([v, l]) => opt("type", v, l)).join(""), L("Type", "Tip"))}
    ${sel("aud", Object.entries(AUD_LABEL).map(([v, l]) => opt("aud", v, l)).join(""), L("For", "Pentru"))}</div>
    <div class="chips qchips">${chip("sort", "useful", L("★ Most useful", "★ Cele mai utile"))}${chip("sort", "new", L("🆕 Newest", "🆕 Cele mai noi"))}${chip("min", "4", L("★4+ only", "Doar ★4+"))}
      ${chip("say", "1", L("💬 Has “say this”", "💬 Cu „spune așa”"))}${chip("ex", "1", L("🧘 Has exercises", "🧘 Cu exerciții"))}${chip("sens", "0", L("🙈 Hide sensitive", "🙈 Ascunde subiectele sensibile"))}${chip("health", "1", L("🩺 Health topics", "🩺 Subiecte de sănătate"))}
      ${chip("lang", "ro", L("🇷🇴 Romanian", "🇷🇴 În română"))}${chip("lang", "en", L("🇬🇧 English", "🇬🇧 În engleză"))}
      ${chip("plat", "instagram", "Instagram")}${chip("plat", "tiktok", "TikTok")}${chip("plat", "facebook", "Facebook")}</div>
  </details>
  ${pills.length ? `<div class="chips fpills">${pills.join("")}${pills.length > 1 ? `<a class="chip" href="#/browse${f.q ? "?q=" + enc(f.q) : ""}">${L("Clear all", "Șterge tot")}</a>` : ""}</div>` : ""}
  ${tagRow}
  ${f.q && apiKey() ? `<h2>${L("Matching videos", "Videoclipuri potrivite")}</h2>` : ""}
  ${paged(list, "browse:" + params)}`;
}

/* ---------- embedded original post (platform player, created only on tap) ---------- */
const postId = (it) => String(it.id || "").replace(/^(tt|ig|fb)_/, "");
function embedSrc(it) {
  if (it.embed) return it.embed;
  const id = postId(it);
  if (it.platform === "tiktok") return `https://www.tiktok.com/embed/v2/${id}`;
  if (it.platform === "instagram") return it.kind === "video" || /\/(reels?|tv)\//.test(it.url) ? `https://www.instagram.com/reel/${id}/embed/` : `https://www.instagram.com/p/${id}/embed/captioned/`;
  if (it.platform === "facebook") return it.kind === "video" || /\/(reel|videos?|watch)\b/.test(it.url)
    ? `https://www.facebook.com/plugins/video.php?href=${enc(it.url)}&show_text=false&autoplay=true`
    : `https://www.facebook.com/plugins/post.php?href=${enc(it.url)}&show_text=true`;
  return "";
}
function embedShape(it, src) {
  if (/instagram\.com/.test(src)) return /\/reel\//.test(src) ? "igr" : "igp";
  if (/tiktok\.com\/embed/.test(src)) return "ttp";
  if (/facebook\.com\/plugins\/post/.test(src)) return "fbp";
  return "v916";
}
const openLabel = (it) => `${L("Open on", "Deschide pe")} ${PLAT[it.platform] || L("the original site", "site-ul original")} ↗`;
function gallery(it) {
  const n = SLIDES[it.id], dots = Array.from({ length: n }, (_, k) => `<i${k ? "" : ' class="on"'}></i>`).join("");
  const imgs = Array.from({ length: n }, (_, k) => `<img loading="${k < 2 ? "eager" : "lazy"}" src="media/slides/${it.id}/${String(k + 1).padStart(2, "0")}.jpg" alt="${k + 1}/${n}">`).join("");
  return `<div class="gal" data-n="${n}"><div class="gtrack">${imgs}</div>
    <button class="gnav prev" type="button" data-gal="-1" aria-label="Previous"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg></button><button class="gnav next" type="button" data-gal="1" aria-label="Next"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg></button>
    <div class="gdots">${dots}</div><span class="gcount">1/${n}</span></div>`;
}
function player(it) {
  if (SLIDES[it.id]) return gallery(it);
  if (HOSTED.has(it.id)) return `<div class="vid"><video controls playsinline preload="none" poster="${esc(thumb(it))}" src="${VIDEO_BASE}${esc(it.id)}.mp4">${
    captions[it.id] ? ["ro", "en"].map(lang => `<track kind="subtitles" srclang="${lang}" label="${lang === "ro" ? "Română" : "English"}" src="data/captions/${enc(it.id)}.${lang}.vtt"${lang === LANG ? " default" : ""}>`).join("") : ""}</video></div>`;
  const src = embedSrc(it);
  if (!src) return `<a class="poster solo" href="${esc(it.url)}" target="_blank" rel="noopener"><img src="${esc(thumb(it))}" alt=""><span class="pbtn">↗</span></a>`;
  return `<div class="emb ${embedShape(it, src)}" data-src="${esc(src)}"><button class="poster" type="button" data-play aria-label="${L("Play", "Redă")}">
    <img src="${esc(thumb(it))}" alt=""><span class="pbtn">▶</span><span class="plab">${esc(PLAT[it.platform] || "")}</span></button></div>`;
}
function playEmbed(box) {
  if (!box || box.querySelector("iframe")) return;
  const f = document.createElement("iframe");
  f.src = box.dataset.src;
  f.title = L("Original post", "Postarea originală");
  f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write";
  f.allowFullscreen = true;
  f.referrerPolicy = "strict-origin-when-cross-origin";
  f.setAttribute("scrolling", "no");
  box.querySelector(".poster")?.remove();
  box.appendChild(f);
  box.classList.add("on");
}
const profileUrl = (a, p) => (p === "tiktok" ? `https://www.tiktok.com/@${enc(a)}` : p === "facebook" ? `https://www.facebook.com/search/top?q=${enc(a)}` : `https://www.instagram.com/${enc(a)}/`);
const REVEALED = new Set();

function relatedOf(it, emb) {
  const pool = ITEMS.filter((o) => o !== it && o.category !== "off-topic");
  let ei = emb && emb.idx[it.id], ev = ei != null ? emb.vecs[ei] : null;
  const scored = pool.map((o) => {
    let s = o.tags.filter((t) => it.tags.includes(t)).length * 2 + (o.category === it.category ? 1 : 0) + (o.dedupe && o.dedupe === it.dedupe ? 5 : 0);
    if (ev) { const j = emb.idx[o.id]; if (j != null) { const v = emb.vecs[j]; let d = 0, a = 0, b = 0; for (let k = 0; k < v.length; k++) { d += ev[k] * v[k]; a += ev[k] * ev[k]; b += v[k] * v[k]; } s += Math.max(0, d / Math.sqrt(a * b || 1) - 0.5) * 12; } }
    return [s, o];
  });
  return scored.filter((x) => x[0] >= 3).sort((a, b) => b[0] - a[0]).slice(0, 6).map((x) => x[1]);
}
function item(id) {
  const it = BY_ID[id];
  if (!it) return `<div class="empty">${L("Not found.", "Nu a fost găsit.")}</div>`;
  const favs = store.get("favs", []), notes = store.get("notes", {}), fb = store.get("feedback", {})[id] || {};
  const list = (arr, fn, cls = "points") => (arr.length ? `<ul class="${cls}">${arr.map(fn).join("")}</ul>` : "");
  const gated = it.sensitive && !REVEALED.has(id);
  AFTER.push(async () => {
    const e = await loadEmb().catch(() => null);
    const box = $("#relBox");
    if (!e || !box || box.dataset.id !== id) return;
    const rel = relatedOf(it, e);
    if (rel.length) box.innerHTML = `<h2>${L("Related", "Similare")}</h2><div class="list">${rel.map((x) => card(x)).join("")}</div>`;
  });
  const related = relatedOf(it, null);
  const res = it.resources.map((x) => {
    const k = libKey(x.name), agg = resAgg().find((r) => r.k === k);
    const kind = x.kind || agg?.kind || "other";
    return `<li class="ritem"><a href="#/res/${enc(k)}">${agg ? resCover(agg, "rcov sm") : `<span class="rcov sm emo">${kindOf(kind)[0]}</span>`}</a><div>
      <div class="rh"><a href="#/res/${enc(k)}"><b>${esc(x.name)}</b></a>${priceBadge(x.price)}</div>
      <small class="muted">${kindOf(kind)[0]} ${esc(kindOf(kind)[2])}${x.author ? " · " + esc(x.author) : ""}</small>
      ${x.why ? `<div>${esc(x.why)}</div>` : ""}${x.free_note ? `<div class="fnote">🆓 ${esc(x.free_note)}</div>` : ""}</div></li>`;
  }).join("");
  const trId = it.transcript || it.onscreen.length;
  const plats = PLAT[it.platform] || "";
  return `<div class="jump"><button class="chip soft" data-jump="sumBox">${L("Summary", "Rezumat")}</button>${it.resources.length ? `<button class="chip soft" data-jump="resBox">${L("Resources", "Resurse")}</button>` : ""}${trId ? `<button class="chip soft" data-jump="trBox">${L("Transcript", "Transcriere")}</button>` : ""}<button class="chip soft" data-jump="fbBox">${L("Feedback", "Feedback")}</button></div>
  ${gated ? `<div class="cw" id="cw"><div class="cwi">⚠️</div><b>${L("Content warning", "Avertisment de conținut")}</b><p>${esc(it.sensitive)}</p>
    <p class="muted small">${L("This video talks about a sensitive subject. Take care of yourself — you can skip it.", "Acest videoclip vorbește despre un subiect sensibil. Ai grijă de tine — poți să-l sari.")}</p>
    <div class="row" style="justify-content:center"><button class="btn" id="reveal">${L("Show anyway", "Arată oricum")}</button><button class="btn ghost" id="back2">${L("← Go back", "← Înapoi")}</button></div></div>` : ""}
  <div class="iwrap" ${gated ? "hidden" : ""} id="gated"><div class="pl">${player(it)}<button class="plfav ${favs.includes(id) ? "on" : ""}" data-plfav aria-label="${L("Save", "Salvează")}">${favs.includes(id) ? "❤️" : "🤍"}</button>
    <a class="openlink" href="${esc(it.url)}" target="_blank" rel="noopener">${esc(openLabel(it))}</a></div><div class="info">
    <div class="ptag"><span class="plat ${esc(it.platform)}">${esc(plats)}</span><a class="chip soft" href="#/browse?sec=${it.section}">${secIcon(it.section)} ${esc(secName(it.section))}</a></div>
    <h1>${esc(it.title)}</h1>
    <div class="muted creator">${avatar(it.author, it.platform) ? `<img class="av" src="${esc(avatar(it.author, it.platform))}" alt="">` : ""}<a href="#/browse?author=${enc(it.author)}">${at(it)}</a>${it.author_name && it.author_name !== it.author ? ` · ${esc(it.author_name)}` : ""}${it.credentials ? ` · <span class="cred">${esc(it.credentials)}</span>` : ""}</div>
    <div class="row" style="margin-top:8px"><button class="btn ghost" id="fav">${favs.includes(id) ? L("❤️ Saved", "❤️ Salvat") : L("🤍 Save", "🤍 Salvează")}</button>
      ${it.author && PLAT[it.platform] ? `<a class="btn follow" href="${profileUrl(it.author, it.platform)}" target="_blank" rel="noopener">${L("➕ Follow on", "➕ Urmărește pe")} ${PLAT[it.platform]}</a>` : ""}
      <a class="btn ghost" href="${esc(it.url)}" target="_blank" rel="noopener">${esc(openLabel(it))}</a></div>
    ${it.sensitive ? `<div class="box sens">⚠️ <b>${L("Sensitive subject", "Subiect sensibil")}:</b> ${esc(it.sensitive)}</div>` : ""}
    ${it.health ? `<div class="box med">🩺 <b>${L("Health topic — this isn't medical advice. Check with a doctor or therapist.", "Subiect de sănătate — nu e un sfat medical. Verifică cu un medic sau terapeut.")}</b>${it.caution ? `<div>${esc(it.caution)}</div>` : ""}</div>`
      : it.caution ? `<div class="box note">💡 ${esc(it.caution)}</div>` : ""}
    <div class="box" id="sumBox"><p style="margin:0">${esc(it.summary)}</p>
      ${it.key_points.length ? `<h3>${L("Key points", "Idei principale")}</h3>${list(it.key_points, (p) => `<li>${esc(p)}</li>`)}` : ""}
      ${it.scripts.length ? `<h3>${L("💬 Say this", "💬 Spune așa")}</h3>${it.scripts.map((s) => `<div class="script">“${esc(s)}”</div>`).join("")}` : ""}
      ${it.exercises.length ? `<h3>${L("🧘 Try this", "🧘 Încearcă asta")}</h3>${list(it.exercises, (p) => `<li>${esc(p)}</li>`, "points ex")}` : ""}</div>
    <div class="chips"><a class="chip soft" href="#/browse?cat=${enc(it.category)}">${CAT_ICON[it.category] || ""} ${esc(catName(it.category))}</a>
      ${it.topics.filter((t) => t !== it.category).map((t) => `<a class="chip" href="#/browse?cat=${enc(t)}">${CAT_ICON[t] || ""} ${esc(catName(t))}</a>`).join("")}
      ${it.type ? `<a class="chip" href="#/browse?type=${enc(it.type)}">${esc(TYPE_LABEL[it.type] || it.type)}</a>` : ""}<span class="chip" title="${L("Usefulness", "Utilitate")}">${"★".repeat(it.useful)}${"☆".repeat(5 - it.useful)}</span></div>
    ${it.ill.length ? `<h2>${L("Images", "Imagini")}</h2><div class="ills">${it.ill.map((i) => `<figure><a href="${esc(i.src)}" target="_blank"><img loading="lazy" src="${esc(i.src)}" alt=""></a><figcaption>${esc(i.caption)}</figcaption></figure>`).join("")}</div>` : ""}
    ${res ? `<div class="box" id="resBox"><h3 style="margin-top:0">${L("📚 Resources mentioned", "📚 Resurse menționate")}</h3><ul class="rlist2">${res}</ul></div>` : ""}
    ${it.people.length ? `<div class="box"><h3 style="margin-top:0">${L("👤 People cited", "👤 Persoane citate")}</h3>${list(it.people, (p) => `<li><a href="#/browse?person=${enc(libKey(p.name))}"><b>${esc(p.name)}</b></a>${p.role ? ` <span class="muted">— ${esc(p.role)}</span>` : ""}</li>`, "points people")}</div>` : ""}
    <div class="chips">${it.tags.map((t) => `<a class="chip" href="#/browse?tag=${enc(t)}">#${esc(tagName(t))}</a>`).join("")}</div>
    <div class="box"><h3 style="margin-top:0">${L("📝 My note", "📝 Notița mea")}</h3><textarea id="note" placeholder="${L("Write a private note for yourself…", "Scrie-ți o notiță personală…")}">${esc(notes[id] || "")}</textarea></div>
    ${it.transcript ? `<details class="box" id="trBox"><summary>${L("Transcript", "Transcriere")} · ${esc(it.lang.toUpperCase())}</summary>
      ${Object.hasOwn(captions, it.id) ? `<p class="small">${L("Automatic translations may contain errors.", "Traducerile automate pot conține greșeli.")} ${captions[it.id] ? L("Subtitles: use the video’s CC menu.", "Subtitrări: folosește meniul CC al clipului.") : ""}</p>
      <div class="row">${["original", "ro", "en"].map(lang => `<button class="chip" data-transcript="${lang}" data-source="${esc(it.id)}" aria-pressed="${lang === "original"}">${lang === "original" ? "Original" : lang.toUpperCase()}</button>`).join("")}</div>` : ""}
      <div class="pre">${esc(it.transcript)}</div></details>` : ""}
    ${it.onscreen.length ? `<details class="box" ${it.transcript ? "" : `id="trBox"`}><summary>${L("Text on screen", "Text pe ecran")}</summary><div class="pre">${esc(it.onscreen.join("\n"))}</div></details>` : ""}
    ${it.caption ? `<details class="box"><summary>${L("Original caption", "Descrierea originală")}</summary><div class="pre">${esc(it.caption)}</div></details>` : ""}
    <details class="box" id="fbBox" ${fb.cat || fb.note || fb.off ? "open" : ""}><summary>${L("💬 Feedback (off-topic? wrong topic?)", "💬 Feedback (nu e la subiect? subiect greșit?)")}</summary>
      <button class="btn ${fb.off ? "" : "soft"}" id="fbOff" style="margin-top:8px" ${fb.off ? "disabled" : ""}>${fb.off ? FB_OFF_DONE() : L("🚫 Not about therapy, ADHD or couples", "🚫 Nu e despre terapie, ADHD sau cupluri")}</button>
      <div class="row" style="margin-top:8px"><select id="fbCat"><option value="">${L("Better topic…", "Subiect mai potrivit…")}</option>${SECTIONS.map((s) => `<optgroup label="${esc(secName(s))}">${Object.keys(CAT).filter((c) => CATSEC[c] === s).map((c) =>
        `<option value="${c}" ${fb.cat === c ? "selected" : ""}>${esc(catName(c))}</option>`).join("")}</optgroup>`).join("")}</select></div>
      <textarea id="fbNote" placeholder="${L("e.g. 'should be its own topic: sleep', 'not useful', 'video doesn't play', 'duplicate of …'", "ex. „ar trebui să fie un subiect separat: somn”, „nu e util”, „videoclipul nu pornește”, „duplicat cu …”")}">${esc(fb.note || "")}</textarea>
      <button class="btn soft" id="fbSend">${L("Send", "Trimite")}</button> <span class="muted" id="fbSent">${fb.sent ? L("✓ Sent", "✓ Trimis") : ""}</span></details>
  </div></div>
  <div id="relBox" data-id="${esc(id)}" ${gated ? "hidden" : ""}>${related.length ? `<h2>${L("Related", "Similare")}</h2><div class="list">${related.map((x) => card(x)).join("")}</div>` : ""}</div>`;
}

function collections() {
  const tagMap = {};
  visible().forEach((i) => i.tags.forEach((t) => (tagMap[t] ||= []).push(i)));
  const all = Object.entries(tagMap).filter(([, l]) => l.length >= 3).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  return `<h1>${L("All collections", "Toate colecțiile")}</h1><p class="muted">${all.length} ${L("collections (tags used on 3+ videos).", "colecții (etichete folosite la 3+ videoclipuri).")}</p>
    ${paged(all, "colls", ([t, l]) => coll(`#/browse?tag=${enc(t)}`, "#" + tagName(t), l), "colls")}`;
}
/* Creators you saved videos from + experts the videos cite (the Parenting Library keeps these in its Library tab). */
function peoplePage(params) {
  const tab = params.get("t") === "people" ? "people" : "creators", agg = {};
  for (const it of visible()) {
    const arr = tab === "creators" ? [{ name: it.author, role: [it.author_name !== it.author ? it.author_name : "", it.credentials].filter(Boolean).join(" · "), plat: it.platform }] : it.people;
    for (const x of arr) {
      if (!x.name) continue;
      const k = tab === "creators" ? x.name : libKey(x.name);
      const r = (agg[k] ||= { k, name: x.name, role: "", plat: x.plat, items: [] });
      if (!r.items.includes(it)) r.items.push(it);
      if (!r.role && x.role) r.role = x.role;
    }
  }
  const rows = Object.values(agg).sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name));
  const pic = (r) => (tab === "creators" && avatar(r.name, r.plat)) || thumb(r.items.slice().sort((a, b) => !!a.sensitive - !!b.sensitive || b.useful - a.useful)[0]);
  const lcard = (r) => `<a class="lcard ${tab === "creators" ? "round" : ""}" href="${tab === "creators" ? `#/browse?author=${enc(r.name)}` : `#/browse?person=${enc(r.k)}`}"><img loading="lazy" src="${esc(pic(r))}" alt="">
    <b>${tab === "creators" && r.plat !== "facebook" ? "@" : ""}${esc(r.name)}</b>${r.role ? `<small>${esc(r.role)}</small>` : ""}<span class="cnt">${nVideos(r.items.length)}</span></a>`;
  return `<h1>${L("👥 Creators & experts", "👥 Creatori și experți")}</h1>
    ${LibraryCore.peopleTabs(tab)}
    <p class="muted small">${rows.length} ${tab === "creators" ? L("creators you saved videos from.", "creatori de la care ai salvat videoclipuri.") : L("therapists, researchers and authors cited in the videos.", "terapeuți, cercetători și autori citați în videoclipuri.")}</p>
    ${paged(rows, "people:" + tab, lcard, "lgrid")}`;
}
function saved() {
  const favs = store.get("favs", []).map((id) => BY_ID[id]).filter(Boolean);
  const notes = Object.keys(store.get("notes", {})).map((id) => BY_ID[id]).filter((it) => it && !favs.includes(it));
  const nm = store.get("moods", []).length, nk = cState().favs.length;
  return `<h1>${L("❤️ Saved", "❤️ Salvate")}</h1>
    <div class="chips"><a class="chip soft" href="#/mood">📔 ${L("Mood journal", "Jurnal de stare")}${nm ? ` · ${nm}` : ""} →</a>${nk ? `<a class="chip soft" href="#/couple" data-qcat-fav>⭐ ${L("Kept questions", "Întrebări păstrate")} · ${nk} →</a>` : ""}</div>
    ${favs.length ? paged(favs, "favs") : `<div class="empty">${L("Nothing saved yet. Tap 🤍 on any video to keep it here.", "Nimic salvat încă. Atinge 🤍 pe orice videoclip ca să-l păstrezi aici.")}</div>`}
    ${notes.length ? `<h2>${L("📝 With notes", "📝 Cu notițe")}</h2>${paged(notes, "notes")}` : ""}`;
}

document.addEventListener("click", async e => {
  const btn = e.target.closest("[data-transcript]");
  if (!btn) return;
  const box = btn.closest("#trBox"), out = box.querySelector(".pre");
  const { transcript: lang, source } = btn.dataset;
  box.querySelectorAll("[data-transcript]").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
  if (lang === "original") { out.textContent = BY_ID[source].transcript; return; }
  out.textContent = "…";
  try {
    const res = await fetch(`data/captions/${enc(source)}.${lang}.txt`);
    if (!res.ok) throw new Error();
    const text = await res.text();
    if (btn.matches('[aria-pressed="true"]')) out.textContent = text;
  } catch {
    if (btn.matches('[aria-pressed="true"]')) out.textContent = L("Unavailable. Try Original.", "Indisponibil. Alege Original.");
  }
});
function settings() {
  const counts = {};
  ITEMS.forEach((it) => { counts[it.category] = (counts[it.category] || 0) + 1; it.topics.forEach((t) => { if (t !== it.category) counts[t] = (counts[t] || 0) + 1; }); });
  const p = prefs(), own = !!p.key, local = !!window.LOCAL_GEMINI_KEY, aiOn = p.ai !== false;
  const keyState = !aiOn ? L("⏸️ AI answers are turned off.", "⏸️ Răspunsurile AI sunt oprite.")
    : own ? `${L("✅ Your key is saved", "✅ Cheia ta este salvată")}: <code>••••${esc(p.key.slice(-4))}</code>`
    : local ? L("✅ Using the key from this computer's local config file (only on this PC).", "✅ Se folosește cheia din fișierul de configurare al acestui calculator (doar pe acest PC).")
    : L("⚪ No key yet.", "⚪ Nicio cheie încă.");
  const books = bookLinks();
  const nFb = Object.keys(store.get("feedback", {})).length;
  return `<h1>${L("More", "Mai mult")}</h1>
    <details class="box learn" id="learnBox"><summary><b>${L("🎓 Help & guided tour", "🎓 Ajutor și tur ghidat")}</b></summary>${learnBtns()}</details>
    <div class="box" id="toolsBox"><h3 style="margin-top:0">🧰 ${L("Tools", "Instrumente")}</h3>${calmBtn()}${toolTiles()}</div>
    <div class="box"><h3 style="margin-top:0">🌍 ${L("Language", "Limba")}</h3>
      <div class="langpick"><button class="btn ${LANG === "en" ? "on" : "ghost"}" data-lang="en">🇬🇧 English</button><button class="btn ${LANG === "ro" ? "on" : "ghost"}" data-lang="ro">🇷🇴 Română</button></div>
      <p class="muted">${L("Translations are automatic. Open Transcript to switch languages or see the original.",
        "Traducerile sunt automate. Deschide Transcriere pentru a schimba limba sau a vedea originalul.")}</p></div>
    ${books ? `<div class="box" id="bookBox"><h3 style="margin-top:0">📖 ${L("The Book", "Cartea")}</h3><p class="muted">${L("All the best ideas from the videos, in one PDF you can read offline.", "Cele mai bune idei din videoclipuri, într-un PDF pe care îl poți citi și offline.")}</p><div class="row">${books}</div></div>` : ""}
    <div class="box about"><h3 style="margin-top:0">🌿 ${L("About this library", "Despre această bibliotecă")}</h3>
      <p>${L("A private collection of saved Instagram, TikTok and Facebook videos about therapy, mental health, ADHD and relationships — each one summarised, with what to say, what to try and the resources it mentions.",
        "O colecție privată de videoclipuri salvate de pe Instagram, TikTok și Facebook despre terapie, sănătate mintală, ADHD și relații — fiecare rezumat, cu ce să spui, ce să încerci și resursele menționate.")}</p>
      <p class="muted">${L("The creators are people from the internet — some therapists and doctors, many sharing their own experience. It's not a replacement for therapy or medical care. Keep what helps you and leave what doesn't. Videos play from their original platform and belong to their creators.",
        "Creatorii sunt oameni de pe internet — unii terapeuți și medici, mulți împărtășindu-și propria experiență. Nu înlocuiește terapia sau îngrijirea medicală. Păstrează ce te ajută și lasă ce nu. Videoclipurile rulează de pe platforma originală și aparțin creatorilor lor.")}</p></div>
    <div class="box"><h3 style="margin-top:0">${L("✨ AI answers (optional)", "✨ Răspunsuri AI (opțional)")}</h3>
      <p class="muted">${L("Type a question in the search bar and get a short answer written only from these videos, with links to the sources. Needs a free Google Gemini key, stored only on this device.",
        "Scrie o întrebare în bara de căutare și primești un răspuns scurt, scris doar din aceste videoclipuri, cu linkuri către surse. Ai nevoie de o cheie Google Gemini gratuită, salvată doar pe acest dispozitiv.")}</p>
      <p><a class="btn ghost keybtn" href="${KEY_URL}" target="_blank" rel="noopener">🔑 ${L("Get a free key", "Cheie gratuită")}: aistudio.google.com/apikey ↗</a></p>
      <p class="keystate">${keyState}</p>
      <label class="toggle"><input type="checkbox" id="aiOn" ${aiOn ? "checked" : ""}> ${L("Use AI answers", "Folosește răspunsurile AI")}</label>
      <div class="row" style="margin-top:8px"><input type="password" id="keyIn" placeholder="${own ? L("Paste a new key to replace it", "Lipește o cheie nouă ca s-o înlocuiești") : L("Paste Gemini API key", "Lipește cheia Gemini API")}" autocomplete="off" style="flex:1">
      <button class="btn" id="keySave">${L("Save & test", "Salvează și testează")}</button></div>
      <div id="keyMsg" class="keymsg"></div>
      ${own ? `<button class="btn ghost danger" id="keyDel">🗑️ ${L("Remove my key from this device", "Șterge cheia mea de pe acest dispozitiv")}</button>` : ""}</div>
    <div class="box"><h3 style="margin-top:0">🆘 ${L("Help lines", "Linii de ajutor")}</h3>
      <label class="muted">${L("Country you live in (emergency number and help lines)", "Țara în care locuiești (numărul de urgență și liniile de ajutor)")}</label>
      <div style="margin:6px 0 10px">${countrySel("homeCountry", HOME())}</div>
      <label class="toggle"><input type="checkbox" id="helpOn" ${p.help !== false ? "checked" : ""}> ${L("Show the help bar at the bottom of every page", "Arată bara de ajutor la finalul fiecărei pagini")}</label>
      <p><a href="#/help">${L("See all help lines →", "Vezi toate liniile de ajutor →")}</a></p></div>
    <div class="box" id="backupBox"><h3 style="margin-top:0">💾 ${L("Backup", "Copie de siguranță")}</h3>
      <p class="muted">${L(`Your saved videos (${store.get("favs", []).length}), notes (${Object.keys(store.get("notes", {})).length}), mood journal (${store.get("moods", []).length}), ADHD tips you ticked and settings live only in this browser. App updates never delete them. You only need a copy in cases like these:`,
        `Videoclipurile salvate (${store.get("favs", []).length}), notițele (${Object.keys(store.get("notes", {})).length}), jurnalul de stare (${store.get("moods", []).length}), trucurile ADHD bifate și setările stau doar în acest browser. Actualizările aplicației nu le șterg niciodată. Ai nevoie de o copie doar în cazuri ca acestea:`)}</p>
      <ul class="bkcases">
        <li>📱 <b>${L("New phone", "Telefon nou")}</b> ${L("or switching to another browser", "sau trecerea pe alt browser")}</li>
        <li>🧹 <b>${L("Clearing browser data", "Ștergerea datelor din browser")}</b> ${L("(history, cookies, “free up space” apps)", "(istoric, cookie-uri, aplicații de „eliberat spațiu”)")}</li>
        <li>🍏 <b>${L("iPhone, not added to the home screen", "iPhone, fără scurtătură pe ecran")}</b> ${L("— Safari may delete it after ~7 days without opening the app", "— Safari o poate șterge după ~7 zile în care nu deschizi aplicația")}</li>
        <li>🕶️ <b>${L("Private / incognito tabs", "File private / incognito")}</b> ${L("— everything is lost when you close them", "— totul se pierde când le închizi")}</li>
      </ul>
      ${own ? `<label class="toggle"><input type="checkbox" id="bkKey"> ${L("Include my AI key (keep the file private)", "Include și cheia AI (păstrează fișierul doar pentru tine)")}</label>` : ""}
      <div class="row" style="margin-top:8px"><button class="btn" id="bkSave">⬇️ ${L("Save a copy", "Salvează o copie")}</button>
      <button class="btn ghost" id="bkLoad">⬆️ ${L("Restore from a copy", "Restaurează dintr-o copie")}</button>
      <input type="file" id="bkFile" accept=".json,application/json" hidden></div>
      <div id="bkMsg" class="keymsg"></div></div>
    <div class="box"><h3 style="margin-top:0">${L("🏷️ Topic feedback", "🏷️ Feedback subiecte")}</h3>
      <p class="muted">${nVideos(nFb)} ${L("with feedback on this device. Feedback is sent when you tap Send on a video's page; you can also copy it from here.", "cu feedback pe acest dispozitiv. Feedback-ul se trimite când apeși Trimite pe pagina videoclipului; îl poți copia și de aici.")}</p>
      <button class="btn" id="exportFb" ${nFb ? "" : "disabled"}>${L("Copy feedback", "Copiază feedback-ul")}</button>
      <button class="btn ghost" id="clearFb" ${nFb ? "" : "disabled"}>${L("Clear", "Șterge")}</button></div>
    <div class="box"><h3 style="margin-top:0">${L("👥 Creators & experts", "👥 Creatori și experți")}</h3>
      <p><a href="#/people">${L("All creators you saved videos from →", "Toți creatorii de la care ai salvat videoclipuri →")}</a><br><a href="#/people?t=people">${L("Experts cited in the videos →", "Experții citați în videoclipuri →")}</a></p></div>
    <div class="box"><h3 style="margin-top:0">${L("📊 Topics overview", "📊 Prezentare subiecte")}</h3>${SECTIONS.map((s) => `<h3>${secIcon(s)} ${esc(secName(s))}</h3><table>${Object.keys(CAT).filter((c) => CATSEC[c] === s).map((c) =>
      `<tr><td>${CAT_ICON[c] || ""} <a href="#/browse?cat=${c}">${esc(catName(c))}</a><div class="muted">${esc(catDesc(c))}</div></td><td>${counts[c] || 0}</td></tr>`).join("")}</table>`).join("")}
      <p><a href="#/collections">${L("All collections (tags) →", "Toate colecțiile (etichete) →")}</a></p></div>`;
}

/* ---------- shared helpers for the tools below ---------- */
const hkey = (s) => { let h = 5381; for (const c of String(s)) h = (h * 33 + c.codePointAt(0)) >>> 0; return h.toString(36); };
const seeded = (seed) => { let h = (Math.abs(seed | 0) % 233280) || 1; return () => (h = (h * 9301 + 49297) % 233280) / 233280; };
const shuffled = (list, seed) => { const a = list.slice(), r = seeded(seed); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const fmtTime = (d) => new Date(d).toLocaleTimeString(LANG === "ro" ? "ro-RO" : "en-GB", { hour: "2-digit", minute: "2-digit" });
const matchTxt = (it) => [it._title, it._tags, it._sum, it._pts, it._rest].join(" ");
// Videos whose title/tags/points match the keywords (or categories/sections); best first. With a seed: a varied pick among the best.
function pickVideos(kw, cats = [], secs = [], n = 6, seed = 0) {
  const scored = visible().filter((i) => !i.sensitive && i.type !== "humor-relatable").map((i) => {
    const t = matchTxt(i);
    let s = kw.reduce((a, k) => a + (k.test(t) ? 2 : 0), 0);
    if (cats.some((c) => inCat(i, c))) s += 3;
    if (secs.some((x) => inSec(i, x))) s += 1;
    return [i, s ? s + i.useful * 0.8 : 0];
  }).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1] || (a[0].id > b[0].id ? 1 : -1)).map((x) => x[0]);
  return seed ? shuffled(scored.slice(0, n * 4), seed).slice(0, n) : scored.slice(0, n);
}
const sugRow = (it) => `<a class="srow" href="#/item/${enc(it.id)}"><img loading="lazy" src="${esc(thumb(it))}" alt=""><span><b>${esc(it.title)}</b><small>${secIcon(it.section)} ${esc(catName(it.category))} · <span class="stars">${"★".repeat(it.useful)}</span></small></span></a>`;
// Small JSON files made by pipeline/extras.py, loaded the first time their page opens.
const lazyJSON = (u, set) => { AFTER.push(async () => { const j = await getJSON(u, []); set(Array.isArray(j) ? j : []); route(true); }); return `<div class="empty">⏳ ${L("Loading…", "Se încarcă…")}</div>`; };

/* ---------- calm now: breathing, 5-4-3-2-1 grounding, calming videos ---------- */
const CALM_KW = [/panic|panica/, /anxi/, /breath|respir/, /grounding|ancorare/, /nervous system|sistem(ul)? nervos|vagus|nervul vag/, /\bcalm|linist/, /regulat|regla/, /overwhelm|coplesi/, /somatic/];
const BREATH = {
  box: { n: L("Box 4-4-4-4", "Pătrat 4-4-4-4"), d: L("Steadies you when you feel tense or scattered.", "Te liniștește când te simți tensionat(ă) sau împrăștiat(ă)."), ph: [["in", 4], ["hold", 4], ["out", 4], ["rest", 4]] },
  "478": { n: "4-7-8", d: L("A long, slow exhale — good when panic rises or before sleep.", "O expirație lungă și lentă — bună când urcă panica sau înainte de somn."), ph: [["in", 4], ["hold", 7], ["out", 8]] },
};
const PHASE = { in: L("Breathe in", "Inspiră"), hold: L("Hold", "Ține"), out: L("Breathe out", "Expiră"), rest: L("Hold", "Ține") };
let BR = null, CALM_TAB = "breathe";
const breathKind = () => (BREATH[store.get("breath", "box")] ? store.get("breath", "box") : "box");
function breathHtml() {
  const k = breathKind();
  return `<div class="breath" id="breath">
    <div class="chips bpick">${Object.entries(BREATH).map(([id, b]) => `<button class="chip ${id === k ? "on" : ""}" data-bkind="${id}">${esc(b.n)}</button>`).join("")}</div>
    <p class="muted small bdesc">${esc(BREATH[k].d)}</p>
    <div class="bstage"><div class="bcircle" id="bCircle"></div><div class="btxt" aria-live="polite"><b id="bPhase">${L("Ready when you are", "Când ești gata")}</b><span id="bCount"></span></div></div>
    <div class="bstats"><span id="bCycles">${L("Cycles", "Cicluri")}: 0</span><span id="bTime">0:00</span></div>
    <div class="bctl"><button class="btn" id="bStart">▶ ${L("Start", "Începe")}</button>
      ${"vibrate" in navigator ? `<label class="toggle small"><input type="checkbox" id="bVib" ${store.get("breathVib", false) ? "checked" : ""}> ${L("Soft vibration", "Vibrație ușoară")}</label>` : ""}</div></div>`;
}
function breathStop() {
  if (BR) clearInterval(BR.timer);
  BR = null;
  const b = $("#bStart"), c = $("#bCircle");
  if (b) b.innerHTML = "▶ " + L("Start again", "Începe din nou");
  if (c) { c.style.transitionDuration = "1.2s"; c.className = "bcircle"; }
  if ($("#bPhase")) $("#bPhase").textContent = L("Well done 🌿", "Bravo 🌿");
  if ($("#bCount")) $("#bCount").textContent = "";
}
function breathStart() {
  if (BR) clearInterval(BR.timer);
  const ph = BREATH[breathKind()].ph, total = ph.reduce((a, p) => a + p[1], 0);
  BR = { t0: Date.now(), last: -1 };
  $("#bStart").innerHTML = "■ " + L("Stop", "Oprește");
  const tick = () => {
    const c = $("#bCircle");
    if (!c || !BR) { if (BR) clearInterval(BR.timer); BR = null; return; }
    const el = (Date.now() - BR.t0) / 1000, cyc = Math.floor(el / total);
    let t = el % total, i = 0;
    while (i < ph.length - 1 && t >= ph[i][1]) { t -= ph[i][1]; i++; }
    const idx = cyc * ph.length + i, [name, sec] = ph[i];
    if (idx !== BR.last) {
      BR.last = idx;
      c.style.transitionDuration = sec + "s";
      c.className = "bcircle run " + name;
      $("#bPhase").textContent = PHASE[name];
      if (idx && store.get("breathVib", false) && navigator.vibrate) navigator.vibrate(name === "in" ? 35 : name === "out" ? [15, 70, 15] : 12);
    }
    $("#bCount").textContent = Math.max(1, Math.ceil(sec - t));
    $("#bCycles").textContent = `${L("Cycles", "Cicluri")}: ${cyc}`;
    const s = Math.floor(el);
    $("#bTime").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
  tick();
  BR.timer = setInterval(tick, 200);
}
const GROUND = [
  [5, "👀", L("5 things you can see", "5 lucruri pe care le vezi"), L("Look around slowly. A colour, a shape, a light, something small you hadn't noticed.", "Privește încet în jur. O culoare, o formă, o lumină, ceva mărunt pe care nu l-ai observat.")],
  [4, "✋", L("4 things you can touch", "4 lucruri pe care le poți atinge"), L("Your feet on the floor, your clothes, something smooth, something rough.", "Tălpile pe podea, hainele, ceva neted, ceva aspru.")],
  [3, "👂", L("3 things you can hear", "3 sunete pe care le auzi"), L("Near and far: your breath, a car outside, the hum of a fridge.", "Aproape și departe: respirația ta, o mașină afară, zumzetul frigiderului.")],
  [2, "👃", L("2 things you can smell", "2 mirosuri pe care le simți"), L("Coffee, soap, fresh air — or remember a smell you love.", "Cafea, săpun, aer curat — sau amintește-ți un miros care îți place.")],
  [1, "👅", L("1 thing you can taste", "1 gust pe care îl simți"), L("Notice the taste in your mouth, or take a slow sip of water.", "Observă gustul din gură sau ia o gură de apă, încet.")],
];
let GR = { i: 0, ticks: [] };
function groundHtml() {
  if (GR.i >= GROUND.length) return `<div class="gcard gdone"><div class="gbig">🌿</div><h2>${L("You did it.", "Ai reușit.")}</h2>
    <p>${L("You're here, in this moment. Notice your breath for a few seconds — is it a little slower now? Be gentle with yourself for the rest of the day.",
      "Ești aici, în acest moment. Observă-ți respirația câteva secunde — e puțin mai lentă acum? Fii blând(ă) cu tine tot restul zilei.")}</p>
    <div class="gctl"><button class="btn ghost" data-ground="restart">↺ ${L("Again", "Încă o dată")}</button><button class="btn" data-calmtab="breathe">🫁 ${L("Now breathe", "Acum respiră")}</button></div></div>`;
  const [n, e, what, hint] = GROUND[GR.i], done = GR.ticks[GR.i] || 0;
  return `<div class="gprog" aria-hidden="true">${GROUND.map((_, k) => `<i class="${k < GR.i ? "done" : k === GR.i ? "on" : ""}"></i>`).join("")}</div>
    <div class="gcard s${n}"><div class="gbig">${e}</div><h2>${esc(what)}</h2><p class="muted">${esc(hint)}</p>
      <div class="grdots">${Array.from({ length: n }, (_, k) => `<button class="gdot ${k < done ? "on" : ""}" data-gdot="${k}" aria-label="${k + 1}" aria-pressed="${k < done}">${k < done ? "✓" : k + 1}</button>`).join("")}</div>
      <small class="muted">${done >= n ? L("Lovely. Ready for the next one?", "Foarte bine. Treci la următorul?") : L("Tap a circle for each one you find.", "Atinge câte un cerc pentru fiecare lucru găsit.")}</small></div>
    <div class="gctl"><button class="btn ghost" data-ground="back" ${GR.i ? "" : "disabled"}>← ${L("Back", "Înapoi")}</button>
      <button class="btn ${done >= n ? "" : "ghost"}" data-ground="next">${GR.i === GROUND.length - 1 ? L("Finish", "Gata") : L("Next", "Înainte")} →</button></div>`;
}
function calmPage() {
  const vids = pickVideos(CALM_KW, ["nervous-system-somatic", "anxiety-overthinking"], [], 6);
  const H = helpSet(), lines = H.lines.filter((l) => l[1] !== H.sos && /🕊️|💬/.test(l[0])).sort((a) => (a[0] === "🕊️" ? -1 : 1)).slice(0, 2);
  const tab = (k, l) => `<button type="button" class="seg-b ${CALM_TAB === k ? "on" : ""}" data-calmtab="${k}">${l}</button>`;
  return `<h1>${L("🫧 Calm now", "🫧 Liniște acum")}</h1>
    <p class="muted calmsub">${L("You're safe here. Let's slow down together, one breath at a time.", "Ești în siguranță aici. Hai să încetinim împreună, câte o respirație.")}</p>
    <div class="seg two calmseg">${tab("breathe", "🫁 " + L("Breathe", "Respiră"))}${tab("ground", "🖐️ 5-4-3-2-1")}</div>
    <div id="calmBody" class="calmbody">${CALM_TAB === "ground" ? groundHtml() : breathHtml()}</div>
    ${vids.length ? `<h2>${L("▶ Videos that may help", "▶ Videoclipuri care te pot ajuta")}</h2><div class="hscroll">${vids.map(mini).join("")}</div>` : ""}
    <div class="box calmhelp"><b>💚 ${L("If it feels like too much, you don't have to carry it alone.", "Dacă e prea mult, nu trebuie să duci totul singur(ă).")}</b>
      <div class="chips">${lines.map(([e, n, d]) => `<a class="chip" href="tel:${n.replace(/[\s-]/g, "")}">${e} <b>${n}</b> · ${esc(d.split(" — ")[0])}</a>`).join("")}
      <a class="chip sos" href="tel:${H.sos}">🚨 <b>${H.sos}</b> · ${L("Emergency", "Urgențe")}</a></div>
      <a class="small" href="#/help">${L("All help lines →", "Toate liniile de ajutor →")}</a></div>`;
}

/* ---------- mood journal (store "moods": [{d: ISO date, m: 1-5, tags, note}], only on this device) ---------- */
const MOODS = [[1, "😣", L("Awful", "Foarte rău")], [2, "😔", L("Low", "Rău")], [3, "😐", L("Okay", "Așa și așa")], [4, "🙂", L("Good", "Bine")], [5, "😄", L("Great", "Foarte bine")]];
const MOOD_COL = ["#f1ebe4", "#e8998a", "#f3c3a8", "#ebe1cf", "#cbb8e6", "#9a7cc9"];
// tag: [emoji, label, keywords, categories, sections] used to suggest videos
const MTAGS = {
  anxious: ["😰", L("Anxious", "Neliniștit(ă)"), [/anxi|panic|panica|overthink|worry|ingrijor/], ["anxiety-overthinking", "nervous-system-somatic"], []],
  stressed: ["😮‍💨", L("Stressed", "Stresat(ă)"), [/stres|burnout|regulat|regla/], ["nervous-system-somatic", "work-burnout"], []],
  tired: ["🥱", L("Tired", "Obosit(ă)"), [/burnout|\brest\b|odihn|tired|obosi|exhaust|sleep|somn/], ["work-burnout", "habits-self-care"], []],
  sad: ["😢", L("Sad", "Trist(ă)"), [/\bsad|trist|depress|low mood|grief|doliu|self.?compassion|compasiune/], ["depression-low-mood", "grief-loss"], []],
  overwhelmed: ["🌊", L("Overwhelmed", "Copleșit(ă)"), [/overwhelm|coplesi|capacity|too much/], ["emotions-regulation", "nervous-system-somatic", "adhd-emotions"], []],
  angry: ["😠", L("Angry", "Furios / furioasă"), [/anger|angry|furie|furios|rage|irritab/], ["emotions-regulation"], []],
  lonely: ["🫂", L("Lonely", "Singur(ă)"), [/lonel|singurat|connection|conexiune|friend|prieten/], ["friendships-social", "emotional-connection"], ["couples"]],
  conflict: ["⚡", L("After a fight", "După o ceartă"), [/fight|cearta|conflict|repair|repar|argument|apolog/], ["conflict-repair", "communication"], ["couples"]],
  unfocused: ["🌫️", L("Unfocused", "Împrăștiat(ă)"), [/focus|concentr|procrastin|amana|dopamin/], ["adhd-executive-function", "adhd-tools-hacks"], ["adhd"]],
  calm: ["😌", L("Calm", "Liniștit(ă)"), [/mindful|gratitud|recunost|growth/], ["mindset-growth", "habits-self-care"], []],
  happy: ["🥰", L("Happy", "Fericit(ă)"), [/\bjoy|bucuri|gratitud|date idea|\bfun\b/], ["date-ideas-fun", "emotional-connection"], []],
};
let MD = { m: 0, tags: [] };
const moodOf = (m) => MOODS[Math.min(5, Math.max(1, m)) - 1];
function moodVideos(x) {
  const keys = x.tags.length ? x.tags.filter((t) => MTAGS[t]) : x.m <= 2 ? ["sad", "overwhelmed"] : x.m === 3 ? ["stressed"] : ["happy"];
  const g = (i) => keys.flatMap((k) => MTAGS[k][i]);
  return pickVideos(g(2), g(3), g(4), 3, Date.parse(x.d) % 99991 + 1);
}
function moodPicker() {
  const ms = store.get("moods", []), today = ms.filter((x) => dayKey(x.d) === dayKey(Date.now())), last = today[today.length - 1];
  return `<div class="moodcard" id="moodCard"><div class="mh"><b>${L("How are you today?", "Cum te simți azi?")}</b>
      <a href="#/mood">📔 ${L("Journal", "Jurnal")}${ms.length ? ` · ${ms.length}` : ""} →</a></div>
    ${last ? `<div class="mtoday">✓ ${L("Today", "Azi")} ${fmtTime(last.d)}: ${moodOf(last.m)[1]} ${esc(moodOf(last.m)[2])}${last.tags.length ? " · " + last.tags.map((t) => esc(MTAGS[t]?.[1] || t)).join(", ") : ""}</div>` : ""}
    <div class="memo" role="group" aria-label="${L("Mood", "Stare")}">${MOODS.map(([m, e, l]) => `<button type="button" class="mbtn ${MD.m === m ? "on" : ""}" data-mood="${m}" aria-pressed="${MD.m === m}"><span>${e}</span><small>${esc(l)}</small></button>`).join("")}</div>
    <div class="mextra" ${MD.m ? "" : "hidden"}>
      <small class="muted">${L("Anything else? (optional)", "Mai e ceva? (opțional)")}</small>
      <div class="chips mtags">${Object.entries(MTAGS).map(([k, [e, l]]) => `<button type="button" class="chip ${MD.tags.includes(k) ? "on" : ""}" data-mtag="${k}">${e} ${esc(l)}</button>`).join("")}</div>
      <div class="mrowin"><input id="mNote" maxlength="200" placeholder="${L("A short note (optional)", "O notiță scurtă (opțional)")}"><button type="button" class="btn" id="mSave">${L("Save", "Salvează")}</button></div>
      <small class="muted">🔒 ${L("Stays only on this device.", "Rămâne doar pe acest dispozitiv.")}</small></div>
    <div id="moodSug"></div></div>`;
}
function moodSave() {
  if (!MD.m) return;
  const x = { d: new Date().toISOString(), m: MD.m, tags: MD.tags.slice(), note: ($("#mNote")?.value || "").trim().slice(0, 200) };
  store.set("moods", [...store.get("moods", []), x]);
  MD = { m: 0, tags: [] };
  if (location.hash.startsWith("#/mood")) route(true); else $("#moodCard").outerHTML = moodPicker();
  const v = moodVideos(x), s = $("#moodSug");
  if (s) s.innerHTML = `<div class="msug"><b>✓ ${L("Saved.", "Salvat.")}</b> ${v.length ? L("Maybe one of these helps right now:", "Poate te ajută unul dintre acestea acum:") : ""}
    ${v.length ? `<div class="sugl">${v.map(sugRow).join("")}</div>` : ""}${x.m <= 2 ? `<a class="chip soft" href="#/calm">🫧 ${L("I need calm now", "Am nevoie acum")} →</a>` : ""}</div>`;
}
function moodPage() {
  const ms = store.get("moods", []), by = {};
  ms.forEach((x) => (by[dayKey(x.d)] ||= []).push(x));
  const now = new Date(), days = [];
  for (let k = 29; k >= 0; k--) { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(now.getDate() - k); days.push(d); }
  const wd = LANG === "ro" ? ["L", "Ma", "Mi", "J", "V", "S", "D"] : ["M", "T", "W", "T", "F", "S", "S"];
  const cells = days.map((d) => {
    const l = by[dayKey(d)] || [], avg = l.length ? Math.round(l.reduce((a, x) => a + x.m, 0) / l.length) : 0;
    const tip = d.toLocaleDateString(LANG === "ro" ? "ro-RO" : "en-GB", { weekday: "short", day: "numeric", month: "short" }) + (avg ? ` · ${moodOf(avg)[2]}` : "");
    return `<div class="mday ${avg ? "has" : ""} ${dayKey(d) === dayKey(now) ? "today" : ""}" style="--c:${MOOD_COL[avg]}" title="${esc(tip)}"><span>${d.getDate()}</span>${avg ? `<i>${moodOf(avg)[1]}</i>` : ""}</div>`;
  });
  const lead = Array.from({ length: (days[0].getDay() + 6) % 7 }, () => `<div class="mday blank"></div>`);
  const recent = ms.filter((x) => Date.now() - Date.parse(x.d) < 30 * 864e5), tc = {};
  recent.forEach((x) => x.tags.forEach((t) => (tc[t] = (tc[t] || 0) + 1)));
  const topT = Object.entries(tc).filter(([t]) => MTAGS[t]).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const row = (x) => { const [, e, l] = moodOf(x.m);
    return `<div class="mrow"><span class="me" style="--c:${MOOD_COL[x.m]}">${e}</span><div class="mb"><b>${esc(l)}</b> <small class="muted">${fmtDay(dayKey(x.d))} · ${fmtTime(x.d)}</small>
      ${x.tags.length ? `<div class="mtl">${x.tags.map((t) => `<span class="chip">${MTAGS[t]?.[0] || ""} ${esc(MTAGS[t]?.[1] || t)}</span>`).join("")}</div>` : ""}
      ${x.note ? `<p>${esc(x.note)}</p>` : ""}</div><button type="button" class="mdel" data-mdel="${esc(x.d)}" aria-label="${L("Delete", "Șterge")}" title="${L("Delete", "Șterge")}">🗑️</button></div>`; };
  return `<h1>${L("📔 Mood journal", "📔 Jurnal de stare")}</h1>
    <p class="muted small">${L("A quick check-in, whenever you like. It stays only on this device (and in your backup).", "Un mic check-in, oricând vrei. Rămâne doar pe acest dispozitiv (și în copia ta de siguranță).")}</p>
    ${moodPicker()}
    <h2>${L("Last 30 days", "Ultimele 30 de zile")}</h2>
    <div class="mcal">${wd.map((w) => `<b>${w}</b>`).join("")}${lead.join("")}${cells.join("")}</div>
    <div class="mlegend">${MOODS.map(([m, e, l]) => `<span><i style="--c:${MOOD_COL[m]}"></i>${e} ${esc(l)}</span>`).join("")}</div>
    ${topT.length ? `<h3>${L("Most often lately", "Cel mai des în ultima vreme")}</h3><div class="chips">${topT.map(([t, n]) => `<span class="chip">${MTAGS[t][0]} ${esc(MTAGS[t][1])} · ${n}</span>`).join("")}</div>` : ""}
    <h2>${L("All check-ins", "Toate înregistrările")} <small class="muted">${ms.length}</small></h2>
    ${ms.length ? paged(ms.slice().reverse(), "moods", row, "mlist") : `<div class="empty">${L("No check-ins yet. Pick a face above to start.", "Nicio înregistrare încă. Alege o față de mai sus ca să începi.")}</div>`}`;
}

/* ---------- couple card game (data/couple_q.json; store "couple": {cat, i, seed, favs}) ---------- */
let CQ = null, AT = null, SWIPED = 0;
const CQ_CATS = { connection: ["🫶", L("Connection", "Conectare")], fun: ["🎈", L("Fun", "Distracție")], deep: ["🌊", L("Deep", "În profunzime")],
  repair: ["🩹", L("Repair after a fight", "Împăcare după ceartă")], future: ["🌅", L("Future", "Viitor")], intimacy: ["💗", L("Intimacy", "Intimitate")] };
const cState = () => ({ cat: "", i: 0, seed: 1, favs: [], ...store.get("couple", {}) });
const cqList = (st) => shuffled(CQ.filter((q) => (st.cat === "fav" ? st.favs.includes(hkey(q.en)) : !st.cat || q.cat === st.cat)), st.seed);
function qCard(dir = 0) {
  const st = cState(), l = cqList(st);
  if (!l.length) return `<div class="empty">${L("No questions here yet.", "Nicio întrebare aici încă.")}</div>`;
  const i = ((st.i % l.length) + l.length) % l.length, q = l[i], [e, n] = CQ_CATS[q.cat] || ["💬", q.cat];
  const src = q.src.map((id) => BY_ID[id]).find(Boolean), fav = st.favs.includes(hkey(q.en));
  return `<div class="qcard c-${esc(q.cat)} ${dir > 0 ? "nx" : dir < 0 ? "pv" : ""}" id="qcard" role="button" tabindex="0" aria-label="${L("Next question", "Următoarea întrebare")}">
      <div class="qtop"><span>${e} ${esc(n)}</span><span>${i + 1} / ${l.length}</span></div>
      <p class="qtext">${esc(LANG === "ro" ? q.ro : q.en)}</p>
      <div class="qhint">${L("tap or swipe for the next one", "atinge sau glisează pentru următoarea")}</div></div>
    <div class="qctl"><button type="button" class="btn ghost" data-qnav="-1">← ${L("Back", "Înapoi")}</button><button type="button" class="btn" data-qnav="1">${L("Next", "Următoarea")} →</button></div>
    <div class="qctl2"><button type="button" class="chip" data-qshuf>🔀 ${L("Shuffle", "Amestecă")}</button><button type="button" class="chip ${fav ? "on" : ""}" data-qfav aria-pressed="${fav}">${fav ? "⭐" : "☆"} ${L("Keep this one", "Păstrează")}</button></div>
    ${shareButton(q[LANG], src ? "#/item/" + enc(src.id) : "#/couple")}
    ${src ? `<a class="qsrc" href="#/item/${enc(src.id)}"><img loading="lazy" src="${esc(thumb(src))}" alt=""><span><small>${L("Inspired by this video →", "Inspirată din acest videoclip →")}</small><b>${esc(src.title)}</b></span></a>` : ""}`;
}
function couplePage() {
  if (!CQ) return lazyJSON("data/couple_q.json", (j) => (CQ = j));
  if (!CQ.length) return `<h1>${L("💞 Questions for us", "💞 Întrebări pentru noi doi")}</h1><div class="empty">${L("No questions yet.", "Nicio întrebare încă.")}</div>`;
  const st = cState();
  const chips = [["", "🃏 " + L("All", "Toate")], ...Object.entries(CQ_CATS).filter(([k]) => CQ.some((q) => q.cat === k)).map(([k, [e, n]]) => [k, `${e} ${n}`]),
    ...(st.favs.length || st.cat === "fav" ? [["fav", `⭐ ${L("Kept", "Păstrate")} · ${st.favs.length}`]] : [])];
  return `<h1>${L("💞 Questions for us", "💞 Întrebări pentru noi doi")}</h1>
    <p class="muted small">${L("Take turns: one reads, the other answers. Listen to understand, not to fix. Skip any card you like.",
      "Pe rând: unul citește, celălalt răspunde. Ascultă ca să înțelegi, nu ca să repari. Poți sări peste orice carte.")}</p>
    <div class="chips qchips">${chips.map(([k, l]) => `<button type="button" class="chip ${st.cat === k ? "on" : ""}" data-qcat="${k}">${esc(l)}</button>`).join("")}</div>
    <div id="qwrap">${qCard()}</div>`;
}
function qGo(d) {
  const st = cState();
  store.set("couple", { ...st, i: st.i + d });
  $("#qwrap").innerHTML = qCard(d);
}

/* ---------- ADHD toolkit (data/adhd_tips.json; store "adhdTips": {tipKey: "try" | "works"}) ---------- */
const AT_GROUPS = { routines: ["🌅", L("Morning & evening", "Dimineața și seara")], focus: ["🎯", L("Focus", "Concentrare")], time: ["⏰", L("Time blindness", "Noțiunea timpului")],
  starting: ["🚀", L("Getting started", "Cum să începi")], emotions: ["💥", L("Emotions", "Emoții")], home: ["🏠", L("Home & organising", "Casă și organizare")], relationships: ["💬", L("Relationships", "Relații")] };
function tipRow(t) {
  const k = hkey(t.en), s = store.get("adhdTips", {})[k] || "", src = t.src.map((id) => BY_ID[id]).find(Boolean);
  return `<div class="tip ${s}" data-tip="${k}"><p>${esc(LANG === "ro" ? t.ro : t.en)}</p><div class="tbtns">
    <button type="button" class="tbtn try ${s === "try" ? "on" : ""}" data-tipset="try" aria-pressed="${s === "try"}">🧪 ${L("Trying this", "Încerc")}</button>
    <button type="button" class="tbtn works ${s === "works" ? "on" : ""}" data-tipset="works" aria-pressed="${s === "works"}">✅ ${L("Works for me", "Mă ajută")}</button>
    ${shareButton(t[LANG], src ? "#/item/" + enc(src.id) : "#/adhd")}
    ${src ? `<a class="tsrc" href="#/item/${enc(src.id)}" title="${esc(src.title)}">▶ ${L("Video", "Video")}</a>` : ""}</div></div>`;
}
function adhdPage(params) {
  if (!AT) return lazyJSON("data/adhd_tips.json", (j) => (AT = j));
  const g = params.get("g") || "", st = store.get("adhdTips", {}), sOf = (t) => st[hkey(t.en)];
  const cnt = (v) => AT.filter((t) => sOf(t) === v).length;
  const list = AT.filter((t) => !g || (g === "try" || g === "works" ? sOf(t) === g : t.group === g));
  const groups = Object.keys(AT_GROUPS).filter((k) => list.some((t) => t.group === k));
  const chip = (k, l) => `<a class="chip ${g === k ? "on" : ""}" href="#/adhd${k ? "?g=" + k : ""}">${l}</a>`;
  return `<h1>${L("🧰 ADHD toolkit", "🧰 Trucuri ADHD")}</h1>
    <p class="muted small">${L(`${AT.length} small, concrete tricks from the ADHD videos. Mark what you're trying and what works for you — it stays on this device.`,
      `${AT.length} trucuri mici și concrete din videoclipurile despre ADHD. Bifează ce încerci și ce te ajută — rămâne doar pe acest dispozitiv.`)}</p>
    <div class="tstats"><a class="${g === "try" ? "on" : ""}" href="#/adhd${g === "try" ? "" : "?g=try"}">🧪 <b id="nTry">${cnt("try")}</b> ${L("trying", "în probă")}</a>
      <a class="${g === "works" ? "on" : ""}" href="#/adhd${g === "works" ? "" : "?g=works"}">✅ <b id="nWorks">${cnt("works")}</b> ${L("work for me", "mă ajută")}</a></div>
    <div class="chips qchips">${chip("", L("All", "Toate"))}${Object.entries(AT_GROUPS).filter(([k]) => AT.some((t) => t.group === k)).map(([k, [e, n]]) => chip(k, `${e} ${esc(n)}`)).join("")}</div>
    ${groups.map((k) => { const l = list.filter((t) => t.group === k);
      return `<h2>${AT_GROUPS[k][0]} ${esc(AT_GROUPS[k][1])} <small class="muted">${l.length}</small></h2><div class="tiplist">${l.map(tipRow).join("")}</div>`; }).join("")
      || `<div class="empty">${g === "try" || g === "works" ? L("Nothing marked yet — tap 🧪 or ✅ on a tip.", "Nimic bifat încă — atinge 🧪 sau ✅ la un truc.") : L("No tips yet.", "Niciun truc încă.")}</div>`}
    <p><a class="chip soft" href="#/browse?sec=adhd">⚡ ${L("All ADHD videos →", "Toate videoclipurile despre ADHD →")}</a></p>`;
}
const toolTiles = () => `<div class="tools3">
  <a class="tool t-couple" href="#/couple"><span>💞</span><b>${L("Questions for us", "Întrebări pentru noi doi")}</b></a>
  <a class="tool t-adhd" href="#/adhd"><span>🧰</span><b>${L("ADHD toolkit", "Trucuri ADHD")}</b></a>
  <a class="tool t-mood" href="#/mood"><span>📔</span><b>${L("Mood journal", "Jurnal de stare")}</b></a></div>`;
const calmBtn = () => `<a class="calmbtn" id="calmBtn" href="#/calm"><span class="cb-ico" aria-hidden="true">🫧</span><span class="cb-t"><b>${L("I need calm now", "Am nevoie acum")}</b>
  <small>${L("Breathe · 5-4-3-2-1 grounding · 2 min", "Respiră · ancorare 5-4-3-2-1 · 2 min")}</small></span><span class="cb-go" aria-hidden="true">→</span></a>`;

document.addEventListener("click", (e) => {
  if (TOUR) return;
  const t = e.target, q = (s) => t.closest(s);
  if (q("[data-qcat-fav]")) { store.set("couple", { ...cState(), cat: "fav", i: 0 }); return; }
  if (q("#bStart")) { BR ? breathStop() : breathStart(); return; }
  const bk = q("[data-bkind]");
  if (bk) { store.set("breath", bk.dataset.bkind); breathStop(); $("#calmBody").innerHTML = breathHtml(); return; }
  const ct = q("[data-calmtab]");
  if (ct) { CALM_TAB = ct.dataset.calmtab; breathStop(); if (CALM_TAB === "ground" && GR.i >= GROUND.length) GR = { i: 0, ticks: [] };
    document.querySelectorAll(".calmseg .seg-b").forEach((b) => b.classList.toggle("on", b.dataset.calmtab === CALM_TAB));
    $("#calmBody").innerHTML = CALM_TAB === "ground" ? groundHtml() : breathHtml(); return; }
  const gd = q("[data-gdot]");
  if (gd) { const k = +gd.dataset.gdot, done = GR.ticks[GR.i] || 0; GR.ticks[GR.i] = k < done ? k : k + 1; $("#calmBody").innerHTML = groundHtml(); return; }
  const gn = q("[data-ground]");
  if (gn) { const a = gn.dataset.ground; a === "restart" ? (GR = { i: 0, ticks: [] }) : (GR.i = Math.max(0, GR.i + (a === "next" ? 1 : -1)));
    $("#calmBody").innerHTML = groundHtml(); $("#calmBody").scrollIntoView({ block: "nearest" }); return; }
  const mb = q("[data-mood]");
  if (mb) { MD.m = +mb.dataset.mood; document.querySelectorAll("[data-mood]").forEach((b) => { const on = b === mb; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    $(".mextra").hidden = false; $("#moodSug").innerHTML = ""; return; }
  const mt = q("[data-mtag]");
  if (mt) { const k = mt.dataset.mtag, i = MD.tags.indexOf(k); i >= 0 ? MD.tags.splice(i, 1) : MD.tags.push(k); mt.classList.toggle("on", i < 0); return; }
  if (q("#mSave")) { moodSave(); return; }
  const md = q("[data-mdel]");
  if (md) { if (confirm(L("Delete this check-in?", "Ștergi această înregistrare?"))) { store.set("moods", store.get("moods", []).filter((x) => x.d !== md.dataset.mdel)); route(true); } return; }
  const qc = q("[data-qcat]");
  if (qc) { store.set("couple", { ...cState(), cat: qc.dataset.qcat, i: 0 }); route(true); return; }
  if (q("[data-qshuf]")) { store.set("couple", { ...cState(), seed: Math.floor(Math.random() * 1e6) + 1, i: 0 }); $("#qwrap").innerHTML = qCard(1); return; }
  if (q("[data-qfav]")) {
    const st = cState(), l = cqList(st), k = hkey(l[((st.i % l.length) + l.length) % l.length].en), i = st.favs.indexOf(k);
    i >= 0 ? st.favs.splice(i, 1) : st.favs.unshift(k);
    store.set("couple", st);
    st.cat === "fav" ? route(true) : ($("#qwrap").innerHTML = qCard());
    return;
  }
  const qn = q("[data-qnav]");
  if (qn) { qGo(+qn.dataset.qnav); return; }
  if (q("#qcard")) { if (Date.now() - SWIPED > 400) qGo(1); return; }
  const ts = q("[data-tipset]");
  if (ts) {
    const row = ts.closest("[data-tip]"), k = row.dataset.tip, v = ts.dataset.tipset, all = store.get("adhdTips", {});
    all[k] === v ? delete all[k] : (all[k] = v);
    store.set("adhdTips", all);
    row.className = "tip " + (all[k] || "");
    row.querySelectorAll("[data-tipset]").forEach((b) => { const on = all[k] === b.dataset.tipset; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    const vals = Object.values(all);
    if ($("#nTry")) $("#nTry").textContent = vals.filter((x) => x === "try").length;
    if ($("#nWorks")) $("#nWorks").textContent = vals.filter((x) => x === "works").length;
  }
});
document.addEventListener("change", (e) => { if (e.target.id === "bVib") { store.set("breathVib", e.target.checked); if (e.target.checked) navigator.vibrate?.(30); } });
let SW_X = null;
document.addEventListener("touchstart", (e) => { SW_X = e.target.closest?.("#qcard") ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
document.addEventListener("touchend", (e) => {
  if (!SW_X || TOUR) return;
  const dx = e.changedTouches[0].clientX - SW_X[0], dy = e.changedTouches[0].clientY - SW_X[1];
  SW_X = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { SWIPED = Date.now(); qGo(dx < 0 ? 1 : -1); }
}, { passive: true });
addEventListener("keydown", (e) => {
  if (TOUR || $(".modal") || !$("#qcard") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")) return;
  if (e.key === "ArrowRight" || ((e.key === "Enter" || e.key === " ") && document.activeElement?.id === "qcard")) { e.preventDefault(); qGo(1); }
  else if (e.key === "ArrowLeft") qGo(-1);
});

/* ---------- guided tour, welcome & modals ---------- */
const learnBtns = () => `<div class="learnrow"><button class="btn" data-tour="quick">${L("🧭 Quick tour", "🧭 Tur rapid")}</button><button class="btn ghost" data-tour="full">${L("🗺️ Full tour", "🗺️ Tur complet")}</button></div>
  ${[LANG, LANG === "ro" ? "en" : "ro"].map(lang => `<div class="row" style="margin-top:10px"><b>${lang.toUpperCase()}</b>
    <a class="chip" href="book/guide-${lang}.mp4" target="_blank" rel="noopener">▶ Video</a>
    <a class="chip" href="book/guide-${lang}.pdf" target="_blank" rel="noopener">${L("Guide", "Ghid")} PDF ↗</a></div>`).join("")}`;
function modal(html, cls = "") {
  closeModal();
  document.body.insertAdjacentHTML("beforeend", `<div class="modal" data-modalbg><div class="modal-card ${cls}" role="dialog" aria-modal="true">
    <button class="modal-x" data-modalclose aria-label="${L("Close", "Închide")}">✕</button>${html}</div></div>`);
}
function closeModal() { const m = $(".modal"); if (m) { m.remove(); store.set("tourSeen", 1); } }
function maybeWelcome() {
  if ($(".factm") || location.hash.startsWith("#/item/")) return;
  if (store.get("tourSeen") || location.href.includes("notour") || TOUR) return;
  modal(`<h2>${L("👋 New here? Want a quick tour?", "👋 Ești nou aici? Vrei un tur rapid?")}</h2>
    <p>${L("I'll show you the most useful parts, one at a time.", "Îți arăt pe rând cele mai utile părți.")}</p>
    <div class="welcome"><button class="btn" data-tour="quick">${L("🧭 Quick tour (1 min)", "🧭 Tur rapid (1 min)")}</button>
      <button class="btn ghost" data-tour="full">${L("🗺️ Full tour (3 min)", "🗺️ Tur complet (3 min)")}</button>
      <button class="btn ghost" data-modalclose>${L("No thanks", "Nu, mulțumesc")}</button></div>
    <p class="muted small">${L("You can start it anytime from 🎓 Guide at the top or from More.", "Îl poți porni oricând din 🎓 Ghid, sus, sau din Mai mult.")}</p>`, "welcome");
}
const tourItem = () => "#/item/" + encodeURIComponent((visible().find((i) => !i.sensitive && i.resources.length && i.scripts.length && i.useful >= 4)
  || visible().find((i) => !i.sensitive) || ITEMS[0] || {}).id);
const boxOf = (s) => () => $(s)?.closest(".box");
const FB_OFF_DONE = () => L("✓ Reported as not about therapy, ADHD or couples. Thank you!", "✓ Raportat ca nefiind despre terapie, ADHD sau cupluri. Mulțumim!");
// q: also in the quick tour; r: route to open first; s: selector or function returning the element; x: text (string or fn(full)); if: only when it returns true.
const TOUR_STEPS = [
  { q: 1, r: "#/", s: "#q", t: L("🔍 Ask or search anything", "🔍 Întreabă sau caută orice"),
    x: () => L("Type a question or just a word here — about anxiety, boundaries, ADHD, arguments, anything. Typos and mixing Romanian with English are fine.",
      "Scrie aici o întrebare sau doar un cuvânt — despre anxietate, limite, ADHD, certuri, orice. Greșelile de scriere și amestecul de română cu engleză sunt în regulă.")
      + " " + (apiKey() ? L("You'll also get a short AI answer with sources, built only from the videos here (not from the internet). Under it you can keep asking follow-up questions, like a chat; conversations are kept on this device.",
        "Primești și un răspuns scurt de la AI, cu surse, făcut doar din videoclipurile de aici (nu de pe internet). Sub el poți continua cu alte întrebări, ca într-un chat; conversațiile rămân salvate pe acest dispozitiv.")
      : L("Want written answers too? Add a free AI key in More.", "Vrei și răspunsuri scrise? Adaugă o cheie AI gratuită în Mai mult.")) },
  { r: "#/", s: ".askcard", t: L("💡 Not sure what to ask?", "💡 Nu știi ce să întrebi?"),
    x: L("Example questions change here every few seconds. Tap one to see how searching works.", "Aici apar pe rând întrebări-exemplu. Atinge una ca să vezi cum funcționează căutarea.") },
  { q: 1, r: "#/", s: ".secgrid", t: L("🧭 Three sections", "🧭 Trei secțiuni"),
    x: L("Everything is split into <b>Therapy & mental health</b>, <b>ADHD</b> and <b>Couples & relationships</b>. Tap a section to see its topics.",
      "Totul e împărțit în <b>Terapie și sănătate mintală</b>, <b>ADHD</b> și <b>Cupluri și relații</b>. Atinge o secțiune ca să-i vezi subiectele.") },
  { q: 1, r: "#/", s: "#calmBtn", t: L("🫧 I need calm now", "🫧 Am nevoie acum"),
    x: L("Feeling anxious or overwhelmed? One tap opens a breathing exercise (box or 4-7-8), the 5-4-3-2-1 grounding technique, calming videos and help lines.",
      "Te simți neliniștit(ă) sau copleșit(ă)? O atingere deschide un exercițiu de respirație (pătrat sau 4-7-8), tehnica de ancorare 5-4-3-2-1, videoclipuri care liniștesc și liniile de ajutor.") },
  { q: 1, r: "#/", s: "#moodCard", t: L("📔 How are you today?", "📔 Cum te simți azi?"),
    x: L("Tap a face (and a few words, if you like) for a quick check-in. You get 3 videos that fit how you feel, and a 30-day mood calendar in the Journal. It stays only on this device.",
      "Atinge o față (și câteva cuvinte, dacă vrei) pentru un check-in rapid. Primești 3 videoclipuri potrivite pentru cum te simți și un calendar al stării pe 30 de zile în Jurnal. Rămâne doar pe acest dispozitiv.") },
  { r: "#/", s: ".chips.quick", t: L("👥 Who it's for", "👥 Pentru cine e"),
    x: L("Shortcuts to videos for women, men, couples or adults with ADHD, plus videos with exact words to say or exercises to try.",
      "Scurtături spre videoclipuri pentru femei, bărbați, cupluri sau adulți cu ADHD, plus videoclipuri cu cuvinte exacte de spus sau exerciții de încercat.") },
  { q: 1, s: ".tabs", t: L("🧭 Main menu", "🧭 Meniul principal"),
    x: L("These buttons are always at the bottom: Home, Browse, Resources, Saved and More.", "Aceste butoane sunt mereu jos: Acasă, Explorează, Resurse, Salvate și Mai mult.") },
  { r: "#/browse?sec=therapy", s: () => { const d = $(".filters"); if (d) d.open = true; return $(".filters .row"); }, t: L("🗂️ Filters", "🗂️ Filtre"),
    x: L("Section, topic, type of video (advice, what to say, exercise…) and who it's for. Use one or combine them.",
      "Secțiune, subiect, tipul videoclipului (sfaturi, ce să spui, exercițiu…) și pentru cine e. Folosește unul sau combină-le.") },
  { r: "#/browse?sec=therapy", s: () => { const d = $(".filters"); if (d) d.open = true; return $(".filters .qchips"); }, t: L("✨ Quick filters", "✨ Filtre rapide"),
    x: L("One tap: most useful, ★4+ only, videos with “say this” or exercises, hide sensitive subjects, health topics, language or platform. Tap again to turn it off.",
      "O singură atingere: cele mai utile, doar ★4+, videoclipuri cu „spune așa” sau exerciții, ascunde subiectele sensibile, subiecte de sănătate, limbă sau platformă. Atinge din nou ca să-l oprești.") },
  { q: 1, r: tourItem, s: ".pl", t: L("▶️ Watch it right here", "▶️ Privește direct aici"),
    x: L("Tap the video to play the original post inside the app. Source opens it on Instagram, TikTok or Facebook.",
      "Atinge videoclipul ca să pornești postarea originală direct în aplicație. Sursa o deschide pe Instagram, TikTok sau Facebook.") },
  { r: tourItem, s: ".jump", t: L("⚡ Jump to what you need", "⚡ Sari direct unde vrei"),
    x: L("These buttons take you straight to the summary, the resources, the transcript or the feedback box.", "Aceste butoane te duc direct la rezumat, la resurse, la transcriere sau la feedback.") },
  { q: 1, r: tourItem, s: "#sumBox", t: L("📝 The summary", "📝 Rezumatul"),
    x: L("Every video comes with a short summary, the key points, and often exactly what to say (💬) or an exercise to try (🧘).",
      "Fiecare videoclip are un rezumat scurt, ideile principale și, de multe ori, exact ce să spui (💬) sau un exercițiu de încercat (🧘).") },
  { q: 1, r: tourItem, s: "#fav", t: L("❤️ Save it", "❤️ Salvează"),
    x: (full) => L("Tap Save (or the heart on the video) to keep it. You'll find everything in the Saved tab.", "Atinge Salvează (sau inima de pe video) ca să-l păstrezi. Le găsești pe toate în fila Salvate.")
      + (full ? " " + L("Follow opens the creator's profile.", "Urmărește deschide profilul creatorului.") : "") },
  { r: tourItem, s: "#resBox", t: L("📚 Books, apps & courses", "📚 Cărți, aplicații și cursuri"),
    x: L("Resources mentioned in the video, each marked free, freemium or paid.", "Resursele menționate în videoclip, fiecare marcată gratuită, freemium sau cu plată.") },
  { r: tourItem, s: "#note", t: L("✏️ My note", "✏️ Notița mea"),
    x: L("Write a private note for yourself. It's saved automatically, only on this device.", "Scrie-ți o notiță personală. Se salvează automat, doar pe acest dispozitiv.") },
  { r: tourItem, s: "#fbBox > summary", t: L("💬 Feedback", "💬 Feedback"),
    x: L("Video not about therapy, ADHD or couples, or in the wrong topic? Tell us here — it's sent automatically.",
      "Videoclipul nu e despre terapie, ADHD sau cupluri, sau e la subiectul greșit? Spune-ne aici — se trimite automat.") },
  { q: 1, r: "#/resources", s: ".seg", t: L("📚 Resources", "📚 Resurse"),
    x: L("All the books, apps, podcasts, courses and tools from the videos. Filter by free 🆓, freemium or paid, by section or by kind.",
      "Toate cărțile, aplicațiile, podcasturile, cursurile și instrumentele din videoclipuri. Filtrează după gratuit 🆓, freemium sau cu plată, după secțiune sau după fel.") },
  { r: "#/couple", s: "#qcard", t: L("💞 Questions for us", "💞 Întrebări pentru noi doi"),
    x: L("A card game for the two of you, made from the couples videos: connection, fun, deep talks, repair after a fight, the future and intimacy. Tap or swipe for the next card; ⭐ keeps your favourites.",
      "Un joc de cărți pentru voi doi, făcut din videoclipurile despre cupluri: conectare, distracție, discuții profunde, împăcare după ceartă, viitor și intimitate. Atinge sau glisează pentru următoarea carte; ⭐ le păstrează pe cele preferate.") },
  { r: "#/adhd", s: () => $(".tip"), t: L("🧰 ADHD toolkit", "🧰 Trucuri ADHD"),
    x: L("Concrete tricks from the ADHD videos, grouped by routines, focus, time, getting started, emotions, home and relationships. Mark 🧪 what you're trying and ✅ what works; ▶ opens the video it comes from.",
      "Trucuri concrete din videoclipurile despre ADHD, grupate pe rutine, concentrare, timp, cum să începi, emoții, casă și relații. Bifează 🧪 ce încerci și ✅ ce te ajută; ▶ deschide videoclipul din care vine.") },
  { r: "#/saved", s: '.tabs a[data-tab="saved"]', t: L("❤️ Saved", "❤️ Salvate"),
    x: L("Everything you save and every note you write ends up here.", "Tot ce salvezi și toate notițele tale ajung aici.") },
  { q: 1, r: "#/", s: () => [...document.querySelectorAll(".tile2")].find((a) => a.href.includes("book/")), if: () => BOOK.en || BOOK.ro, t: L("📖 The Book", "📖 Cartea"),
    x: L("All the best ideas from the videos in one PDF, in English or Romanian. Handy to read offline.", "Cele mai bune idei din videoclipuri într-un singur PDF, în engleză sau română. Util de citit offline.") },
  { q: 1, s: "#langBtn", t: L("🌍 Language", "🌍 Limba"),
    x: L("Switch the whole app between English (EN) and Romanian (RO) with one tap.", "Schimbă toată aplicația între engleză (EN) și română (RO) cu o singură atingere.") },
  { q: 1, r: "#/", s: "#factBtn", t: L("💡 Idea of the day", "💡 Ideea zilei"),
    x: L("Tap the bulb for a new idea from the videos every day. It wiggles until you've read today's.", "Atinge becul pentru o idee nouă din videoclipuri, în fiecare zi. Se mișcă până citești ideea de azi.") },
  { q: 1, s: "#tutBtn", t: L("🎓 Guide", "🎓 Ghid"),
    x: L("The tours are always here, if you want to see something again.", "Tururile sunt mereu aici, dacă vrei să revezi ceva.") },
  { q: 1, r: "#/settings", s: boxOf("#aiOn"), t: L("✨ Ask AI (optional)", "✨ Întreabă AI-ul (opțional)"),
    x: () => L("Get a free Google Gemini key at " + keyLink() + ", tap Create API key, copy it and paste it here. Then you get written answers with sources. It stays only on this device.",
      "Ia o cheie Google Gemini gratuită de pe " + keyLink() + ", apasă Create API key, copiaz-o și lipește-o aici. Apoi primești răspunsuri scrise, cu surse. Rămâne doar pe acest dispozitiv.") },
  { r: "#/settings", s: boxOf("#helpOn"), t: L("🆘 Help lines", "🆘 Linii de ajutor"),
    x: L("Pick the country you live in for the right emergency number and help lines. You can also hide the help bar here.",
      "Alege țara în care locuiești, pentru numărul de urgență și liniile de ajutor potrivite. Tot aici poți ascunde bara de ajutor.") },
  { q: 1, r: "#/settings", s: boxOf("#bkSave"), t: L("💾 Keep a backup", "💾 Păstrează o copie"),
    x: L("Your saved videos, notes and settings live only in this browser. Save a copy now and then, and restore it on a new phone or if the browser data is cleared.",
      "Videoclipurile salvate, notițele și setările stau doar în acest browser. Salvează din când în când o copie și restaureaz-o pe un telefon nou sau dacă se șterg datele browserului.") },
  { q: 1, t: L("📲 Add it to your home screen", "📲 Pune-o pe ecranul telefonului"),
    x: L("So it opens like an app, with one tap:<br><b>iPhone (Safari):</b> Share ⬆️ → Add to Home Screen.<br><b>Android (Chrome):</b> ⋮ → Add to home screen → <b>Create shortcut</b>.<br><b>Computer (Chrome):</b> ⋮ → Cast, save and share → Create shortcut (or Ctrl + D to bookmark it).",
      "Ca să se deschidă ca o aplicație, dintr-o atingere:<br><b>iPhone (Safari):</b> Partajare ⬆️ → Adaugă pe ecranul principal.<br><b>Android (Chrome):</b> ⋮ → Adaugă pe ecranul de pornire → <b>Creează o comandă rapidă</b>.<br><b>Calculator (Chrome):</b> ⋮ → Proiectează, salvează și trimite → Creează o comandă rapidă (sau Ctrl + D ca s-o salvezi).") },
  { q: 1, r: "#/", s: ".helpbar", t: L("🆘 Help is always close", "🆘 Ajutorul e mereu aproape"),
    x: L("At the bottom of every page: the emergency number and help lines. You can restart this tour anytime from 🎓 Guide.",
      "La finalul fiecărei pagini: numărul de urgență și liniile de ajutor. Poți reporni turul oricând din 🎓 Ghid.") },
];
let TOUR = null;
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
function startTour(kind) {
  closeModal(); store.set("tourSeen", 1);
  TOUR?.el.remove();
  const full = kind === "full", el = document.createElement("div");
  el.className = "tour busy";
  el.innerHTML = `<div class="tour-ring"></div><div class="tour-card" role="dialog" aria-modal="true" aria-live="polite"></div>`;
  document.body.append(el);
  TOUR = { full, el, steps: TOUR_STEPS.filter((s) => (full || s.q) && (!s.if || s.if())), i: 0, n: 0, target: null };
  tourGo(0);
}
async function tourGo(i) {
  const T = TOUR;
  if (!T || i < 0) return;
  if (i >= T.steps.length) return endTour();
  const st = T.steps[i], n = ++T.n;
  T.i = i; T.target = null; T.el.classList.add("busy");
  $(".modal")?.remove();
  const r = typeof st.r === "function" ? st.r() : st.r;
  if (r && (location.hash || "#/") !== r) {
    location.hash = r;
    await new Promise((ok) => { addEventListener("hashchange", () => setTimeout(ok), { once: true }); setTimeout(ok, 600); });
  }
  const find = () => { if (!st.s) return null; const e = typeof st.s === "function" ? st.s() : $(st.s); return e && e.getClientRects().length ? e : null; };
  let el = find();
  for (let w = 0; st.s && !el && w < 25; w++) { await sleep(100); el = find(); }
  if (T !== TOUR || n !== T.n) return;
  T.target = el;
  const last = i === T.steps.length - 1, c = $(".tour-card", T.el);
  c.innerHTML = `<button class="tour-x" data-tourend aria-label="${L("Skip the tour", "Sari peste tur")}">✕</button>
    <div class="tour-prog"><span style="width:${((i + 1) / T.steps.length) * 100}%"></span></div><small class="tour-n">${i + 1} / ${T.steps.length}</small>
    <h3>${st.t}</h3><p>${typeof st.x === "function" ? st.x(T.full) : st.x}</p>
    <div class="tour-btns"><button class="tour-skip" data-tourend>${L("Skip", "Sari peste")}</button>
      ${i ? `<button class="btn ghost" data-tourprev>${L("← Back", "← Înapoi")}</button>` : ""}
      <button class="btn" data-tournext>${last ? L("Done ✓", "Gata ✓") : L("Next →", "Înainte →")}</button></div>`;
  if (el && !el.closest(".top,.tabs")) {
    el.scrollIntoView({ block: "center" });
    // If the card fits neither below nor above, scroll the target up (not under the header) to make room below it.
    const r = el.getBoundingClientRect(), ch = c.offsetHeight + 30, minTop = $(".top").offsetHeight + ($(".backbar")?.offsetHeight || 0) + 12;
    if (r.bottom + ch > innerHeight && r.top - ch < 10) scrollBy(0, Math.min(r.bottom + ch - innerHeight, r.top - minTop));
  }
  T.el.classList.remove("busy");
  tourPlace();
  $("[data-tournext]", c).focus({ preventScroll: true });
}
function tourPlace() {
  if (!TOUR) return;
  const ring = $(".tour-ring", TOUR.el), c = $(".tour-card", TOUR.el), el = TOUR.target, vw = innerWidth, vh = innerHeight, m = 10;
  const r = el && el.isConnected ? el.getBoundingClientRect() : null, cw = c.offsetWidth, ch = c.offsetHeight;
  TOUR.el.classList.toggle("nospot", !r);
  if (!r) { c.style.left = (vw - cw) / 2 + "px"; c.style.top = Math.max(m, (vh - ch) / 2) + "px"; return; }
  const x1 = Math.max(3, r.left - 6), y1 = Math.max(3, r.top - 6), x2 = Math.min(vw - 3, r.right + 6), y2 = Math.min(vh - 3, r.bottom + 6);
  Object.assign(ring.style, { left: x1 + "px", top: y1 + "px", width: Math.max(0, x2 - x1) + "px", height: Math.max(0, y2 - y1) + "px" });
  const top = y2 + 12 + ch <= vh - m ? y2 + 12 : y1 - 12 - ch >= m ? y1 - 12 - ch : vh - ch - m;
  c.style.top = Math.max(m, top) + "px";
  c.style.left = Math.max(m, Math.min((x1 + x2 - cw) / 2, vw - cw - m)) + "px";
}
function endTour() {
  if (!TOUR) return;
  TOUR.el.remove(); TOUR = null; $(".modal")?.remove();
  for (const k in SCROLL) delete SCROLL[k];
  (location.hash || "#/") === "#/" ? scrollTo(0, 0) : (location.hash = "#/");
}
addEventListener("resize", tourPlace);
addEventListener("scroll", tourPlace, { passive: true });
// Feedback goes to the same Google Form → private Google Sheet as the Parenting Library, tagged "THERAPY" so the rows can be told apart.
const ADMIN_HASH = "764489e3fd591df44410c8d75100336c18aa393110a566d07db75fdb1b94e479";
const FB_FORM = "https://docs.google.com/forms/d/e/1FAIpQLSc_RvZrau3SGez2IiVUOMJZ-FGIMv3Wkn1B1XBQUb3nZ1gF_w/formResponse";
function sendFb(id, type, note, admin) {
  type = "therapy · " + type;
  if (admin) type = "⭐ BIANCA · " + type;
  const b = new URLSearchParams({ "entry.2021367569": "THERAPY | " + id + " | " + (BY_ID[id]?.title || ""), "entry.1139664319": type, "entry.239655636": note || "" });
  return fetch(FB_FORM, { method: "POST", mode: "no-cors", body: b }).then(() => true, () => false);
}

/* ---------- events ---------- */
document.addEventListener("click", async (e) => {
  const t = e.target;
  const tb = t.closest("[data-tour]");
  if (tb) { startTour(tb.dataset.tour); return; }
  if (t.closest("#tutBtn") && !TOUR) { modal(`<h2>${L("🎓 Guide", "🎓 Ghid")}</h2><p class="muted">${L("Pick a guided tour of the app: the quick one shows the essentials, the full one shows everything.", "Alege un tur ghidat al aplicației: cel rapid arată esențialul, cel complet arată tot.")}</p>${learnBtns()}`); return; }
  if (t.closest("[data-modalclose]") || t.matches("[data-modalbg]")) { closeModal(); return; }
  if (TOUR) {
    e.preventDefault();
    if (t.closest("[data-tournext]")) tourGo(TOUR.i + 1);
    else if (t.closest("[data-tourprev]")) tourGo(TOUR.i - 1);
    else if (t.closest("[data-tourend]")) endTour();
    return;
  }
  if (t.closest("#factBtn")) { store.set("factDay", todayN()); factState(); showFact(); return; }
  if (t.closest("[data-newseen]")) store.set("newSeen", t.closest("[data-newseen]").dataset.newseen);
  if (t.id === "exportFb") {
    const txt = JSON.stringify(store.get("feedback", {}), null, 1);
    try { await navigator.clipboard.writeText(txt); t.textContent = L("Copied ✓", "Copiat ✓"); }
    catch { const w = window.open(); w.document.body.innerText = txt; }
    return;
  }
  if (t.id === "clearFb") { if (confirm(L("Clear all topic feedback on this device?", "Ștergi tot feedback-ul pentru subiecte de pe acest dispozitiv?"))) { store.set("feedback", {}); route(true); } return; }
  if (t.id === "fbLock") { t.hidden = true; $("#fbPw").hidden = false; $("#fbPw").focus(); return; }
  if (t.id === "fbOff" || t.id === "fbSend") {
    const off = t.id === "fbOff";
    if (!off && !$("#fbCat").value && !$("#fbNote").value.trim()) { $("#fbNote").focus(); return; }
    modal(`<h2>${off ? L("Report this video as not about therapy, ADHD or couples?", "Raportezi acest videoclip ca nefiind despre terapie, ADHD sau cupluri?") : L("Send this feedback?", "Trimiți acest feedback?")}</h2>
      <div class="fbconf"><button class="btn ghost" data-modalclose>${L("Cancel", "Anulează")}</button><button class="btn" id="fbGo" data-off="${off ? 1 : ""}">${off ? L("Report", "Raportează") : L("Send", "Trimite")}</button></div>
      <div class="fblock"><input type="password" id="fbPw" inputmode="numeric" autocomplete="off" hidden aria-label="code"><button id="fbLock" aria-label="code">🔒</button><span id="fbPwErr"></span></div>`);
    return;
  }
  if (t.id === "fbGo") {
    const id = decodeURIComponent(location.hash.split("/")[2] || ""), fb = store.get("feedback", {}), cur = fb[id] || { title: BY_ID[id]?.title, was: BY_ID[id]?.category };
    const off = !!t.dataset.off, cat = $("#fbCat").value, note = $("#fbNote").value.trim(), pw = $("#fbPw").value;
    let admin = false;
    if (pw) {
      const hx = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("parenting-lib:" + pw)))].map((b) => b.toString(16).padStart(2, "0")).join("");
      if (hx !== ADMIN_HASH) { $("#fbPwErr").textContent = "✗"; return; }
      admin = true;
    }
    t.disabled = true;
    const ok = await sendFb(id, off ? "not_therapy" : "category: " + (cat || "-"), off ? "" : note, admin);
    $(".modal")?.remove();
    if (!ok) { alert(L("Couldn't send — check your internet and try again.", "Nu s-a putut trimite — verifică internetul și încearcă din nou.")); return; }
    off ? (cur.off = true) : (cur.sent = true);
    fb[id] = cur; store.set("feedback", fb);
    const b = $("#fbOff");
    if (off && b) b.disabled = true, b.textContent = FB_OFF_DONE(), b.classList.remove("soft");
    else if ($("#fbSent")) $("#fbSent").textContent = L("✓ Sent. Thank you!", "✓ Trimis. Mulțumim!");
    return;
  }
  const more = t.closest("[data-more]");
  if (more) { paged.state[more.dataset.more] += 30; route(true); return; }
  if (t.closest("[data-shuffle]")) { e.preventDefault(); BEST_SEED = Math.random(); route(true); return; }
  if (t.closest("[data-ask]")) { runAsk(t.closest("[data-ask]").dataset.ask); return; }
  if (t.closest("[data-askf]")) { const f = t.closest("#askBox")?.querySelector(".follow"); if (f) runAsk(f.dataset.q0, t.closest("[data-askf]").dataset.askf); return; }
  if (t.closest("[data-play]")) { playEmbed(t.closest(".emb")); return; }
  const gb = t.closest("[data-gal]");
  if (gb) { const tr = gb.closest(".gal").querySelector(".gtrack"); tr.scrollBy({ left: tr.clientWidth * +gb.dataset.gal, behavior: "smooth" }); return; }
  if (t.closest(".reminder")) { t.closest(".reminder").classList.toggle("open"); return; }
  const jb = t.closest("[data-jump]");
  if (jb) { const d = document.getElementById(jb.dataset.jump); if (d && !d.closest("[hidden]")) { if (d.tagName === "DETAILS") d.open = true; d.scrollIntoView({ behavior: "smooth", block: "start" }); } return; }
  if (t.closest("#reveal")) {
    const id = decodeURIComponent(location.hash.split("/")[2] || "");
    REVEALED.add(id); $("#cw")?.remove(); $("#gated")?.removeAttribute("hidden"); $("#relBox")?.removeAttribute("hidden"); return;
  }
  const lb = t.closest("[data-lang],#langBtn");
  if (lb) { const v = lb.dataset.lang || (LANG === "ro" ? "en" : "ro"); if (v !== LANG) { setPref("lang", v); location.reload(); } return; }
  if (t.id === "back" || t.id === "back2") { NAV > 0 ? history.back() : (location.hash = "#/browse"); return; }
  if (t.id === "fav" || t.closest("[data-plfav]")) {
    const id = decodeURIComponent(location.hash.split("/")[2]);
    const favs = store.get("favs", []), i = favs.indexOf(id);
    i >= 0 ? favs.splice(i, 1) : favs.unshift(id);
    store.set("favs", favs);
    const fb = $("#fav"), pb = $("[data-plfav]");
    if (fb) fb.textContent = i >= 0 ? L("🤍 Save", "🤍 Salvează") : L("❤️ Saved", "❤️ Salvat");
    if (pb) { pb.textContent = i >= 0 ? "🤍" : "❤️"; pb.classList.toggle("on", i < 0); pb.classList.remove("pop"); void pb.offsetWidth; pb.classList.add("pop"); }
    return;
  }
  if (t.id === "keySave") {
    const v = $("#keyIn").value.trim(), msg = $("#keyMsg");
    if (!v) { msg.className = "keymsg bad"; msg.textContent = L("Paste a key first.", "Lipește mai întâi o cheie."); return; }
    t.disabled = true; msg.className = "keymsg"; msg.textContent = L("Checking the key…", "Verific cheia…");
    try {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": v } });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error?.message || "HTTP " + r.status);
      setPref("key", v); setPref("ai", undefined); route(true);
      const m = $("#keyMsg"); if (m) { m.className = "keymsg ok"; m.textContent = L("✅ Key saved and working! You can now ask questions in the search bar.", "✅ Cheia e salvată și funcționează! Acum poți pune întrebări în bara de căutare."); }
    } catch (err) {
      t.disabled = false; msg.className = "keymsg bad";
      msg.textContent = `❌ ${L("This key didn't work, nothing was saved", "Cheia nu a funcționat, nu s-a salvat nimic")}: ${err.message}`;
    }
    return;
  }
  if (t.id === "keyDel" && confirm(L("Remove your Gemini key from this device?", "Ștergi cheia Gemini de pe acest dispozitiv?"))) {
    setPref("key", undefined); route(true);
    const m = $("#keyMsg"); if (m) { m.className = "keymsg ok"; m.textContent = L("🗑️ Key removed.", "🗑️ Cheia a fost ștearsă."); }
    return;
  }
  if (t.id === "bkSave") {
    const settings = { ...store.get("settings", {}) };
    if (!$("#bkKey")?.checked) delete settings.key;
    const data = { app: "therapy-library", version: 1, saved: new Date().toISOString(), favs: store.get("favs", []), notes: store.get("notes", {}), feedback: store.get("feedback", {}),
      moods: store.get("moods", []), adhdTips: store.get("adhdTips", {}), couple: store.get("couple", {}), askChats: store.get("askChats", {}), settings };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }));
    a.download = `therapy-library-backup-${data.saved.slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    const m = $("#bkMsg"); m.className = "keymsg ok";
    m.textContent = L("✅ Copy saved to your Downloads / Files.", "✅ Copia a fost salvată în Descărcări / Fișiere.");
  }
  if (t.id === "bkLoad") $("#bkFile").click();
});
document.addEventListener("change", async (e) => {
  if (e.target.id === "bkFile" && e.target.files[0]) {
    const m = $("#bkMsg");
    try {
      const d = JSON.parse(await e.target.files[0].text());
      if (d.app !== "therapy-library") throw new Error(L("not a Therapy Library backup", "nu e o copie a Bibliotecii de terapie"));
      const favs = store.get("favs", []);
      (d.favs || []).forEach((id) => favs.includes(id) || favs.push(id));
      store.set("favs", favs);
      store.set("notes", { ...store.get("notes", {}), ...(d.notes || {}) });
      store.set("feedback", { ...(d.feedback || {}), ...store.get("feedback", {}) });
      const moods = store.get("moods", []), have = new Set(moods.map((x) => x.d));
      (Array.isArray(d.moods) ? d.moods : []).forEach((x) => x && x.d && x.m && !have.has(x.d) && moods.push(x));
      store.set("moods", moods.sort((a, b) => a.d.localeCompare(b.d)));
      store.set("adhdTips", { ...(d.adhdTips || {}), ...store.get("adhdTips", {}) });
      store.set("askChats", { ...(d.askChats || {}), ...store.get("askChats", {}) });
      const cp = store.get("couple", {}), bc = d.couple || {};
      store.set("couple", { ...bc, ...cp, favs: [...new Set([...(cp.favs || []), ...(bc.favs || [])])] });
      const s = store.get("settings", {}), bs = d.settings || {};
      store.set("settings", { ...bs, ...s, key: s.key || bs.key });
      route(true);
      const m2 = $("#bkMsg"); m2.className = "keymsg ok";
      m2.textContent = L(`✅ Restored: ${(d.favs || []).length} saved videos, ${Object.keys(d.notes || {}).length} notes, ${(d.moods || []).length} mood check-ins.`,
        `✅ Restaurat: ${(d.favs || []).length} videoclipuri salvate, ${Object.keys(d.notes || {}).length} notițe, ${(d.moods || []).length} înregistrări în jurnalul de stare.`);
    } catch (err) {
      m.className = "keymsg bad";
      m.textContent = `❌ ${L("This file couldn't be restored", "Fișierul nu a putut fi restaurat")}: ${err.message}`;
    }
    e.target.value = "";
    return;
  }
  if (e.target.id === "aiOn") { setPref("ai", e.target.checked ? undefined : false); route(true); return; }
  if (e.target.id === "helpOn") { setPref("help", e.target.checked ? undefined : false); route(true); return; }
  if (e.target.id === "homeCountry") { setPref("home", e.target.value); route(true); return; }
  const s = e.target.closest("select[data-k]");
  if (!s) return;
  const p = new URLSearchParams(location.hash.split("?")[1] || "");
  s.value ? p.set(s.dataset.k, s.value) : p.delete(s.dataset.k);
  location.hash = "#/browse?" + p;
});
document.addEventListener("input", (e) => {
  const id = decodeURIComponent(location.hash.split("/")[2] || "");
  if (e.target.id === "note") { const n = store.get("notes", {}); e.target.value ? (n[id] = e.target.value) : delete n[id]; store.set("notes", n); }
  if (e.target.id === "fbNote" || e.target.id === "fbCat") {
    const fb = store.get("feedback", {}), old = fb[id] || {};
    const cur = { cat: $("#fbCat").value, note: $("#fbNote").value };
    cur.cat || cur.note || old.off ? (fb[id] = { ...old, ...cur, title: BY_ID[id]?.title, was: BY_ID[id]?.category }) : delete fb[id];
    store.set("feedback", fb);
  }
});
addEventListener("keydown", (e) => {
  if (TOUR) {
    if (e.key === "Escape") endTour();
    else if (e.key === "ArrowRight") tourGo(TOUR.i + 1);
    else if (e.key === "ArrowLeft") tourGo(TOUR.i - 1);
    else return;
    e.preventDefault();
  } else if (e.key === "Escape" && $(".modal")) closeModal();
  else if (e.key === "Escape" && document.activeElement?.id === "q") $("#q").blur();
});

/* ---------- router ---------- */
let NAV = 0, LAST_Y = 0;
const SCROLL = {};
addEventListener("scroll", () => { LAST_Y = scrollY; }, { passive: true });
// Dots under horizontally swipeable chip rows, so people see there is more to the right.
function addScrollDots() {
  document.querySelectorAll(".qchips").forEach((el) => {
    if (el.nextElementSibling?.classList.contains("sdots")) return;
    el.insertAdjacentHTML("afterend", '<div class="sdots" aria-hidden="true"></div>');
    updDots(el);
  });
}
function updDots(el) {
  const d = el.nextElementSibling;
  if (!d || !d.classList.contains("sdots")) return;
  const over = el.scrollWidth - el.clientWidth;
  if (over < 4) { d.hidden = true; return; }
  d.hidden = false;
  const n = Math.max(3, Math.ceil(el.scrollWidth / el.clientWidth));
  const on = Math.round((el.scrollLeft / over) * (n - 1));
  d.innerHTML = Array.from({ length: n }, (_, i) => `<i${i === on ? ' class="on"' : ""}></i>`).join("");
}
document.addEventListener("scroll", (e) => { if (e.target.classList?.contains("qchips")) updDots(e.target); }, true);
document.addEventListener("toggle", (e) => e.target.querySelectorAll?.(".qchips").forEach(updDots), true);
addEventListener("resize", () => document.querySelectorAll(".qchips").forEach(updDots));
function route(keepScroll) {
  const [path, qs] = (location.hash.slice(1) || "/").split("?");
  const params = new URLSearchParams(qs || "");
  const parts = path.split("/").filter(Boolean);
  const tab = parts[0] || "home";
  const navTab = tab === "res" || tab === "people" ? "resources" : ["calm", "mood", "couple", "adhd"].includes(tab) ? "home" : tab;
  document.querySelectorAll(".tabs a").forEach((a) => a.classList.toggle("on", a.dataset.tab === navTab));
  $("#q").value = params.get("q") || "";
  AFTER = [];
  const html = tab === "item" ? item(decodeURIComponent(parts[1] || "")) : tab === "browse" ? browse(params) : tab === "resources" ? resources(params)
    : tab === "res" ? resPage(decodeURIComponent(parts[1] || "")) : tab === "collections" ? collections() : tab === "people" ? peoplePage(params) : tab === "saved" ? saved()
    : tab === "settings" ? settings() : tab === "help" ? helpPage() : tab === "calm" ? calmPage() : tab === "mood" ? moodPage()
    : tab === "couple" ? couplePage() : tab === "adhd" ? adhdPage(params) : home();
  if (tab !== "calm") breathStop();
  const y = scrollY;
  const root = ["home", "saved", "settings"].includes(tab) || (tab === "resources" && ![...params.keys()].length) || (tab === "browse" && ![...params.keys()].length);
  const rtxt = L("<b>A gentle reminder:</b> these are ideas from creators online — some professionals, many sharing their own experience. They're not a replacement for therapy or medical care. Take what fits you and leave what doesn't.",
    "<b>Un gând blând:</b> acestea sunt idei de la creatori de pe internet — unii specialiști, mulți împărtășindu-și propria experiență. Nu înlocuiesc terapia sau îngrijirea medicală. Păstrează ce ți se potrivește și lasă ce nu.");
  const reminder = `<button type="button" class="reminder" style="--dur:${Math.round(rtxt.replace(/<[^>]+>/g, "").length / 7)}s" aria-label="${L("A gentle reminder (tap to read)", "Un gând blând (atinge ca să citești)")}">💚<span class="rm-win"><span class="rm-track"><span>${rtxt}</span><span aria-hidden="true">${rtxt}</span></span><span class="rm-full">${rtxt}</span></span></button>`;
  const helpBar = prefs().help === false || tab === "help" ? "" : `<div class="helpbar"><span>🆘 ${L("Need to talk to someone? Emergency", "Ai nevoie să vorbești cu cineva? Urgențe")} <b>${esc(helpSet().sos)}</b></span>
    <a href="#/help">${L("Help lines →", "Linii de ajutor →")}</a></div>`;
  view.innerHTML = (root ? "" : `<div class="backbar"><button class="back" id="back">${L("← Back", "← Înapoi")}</button></div>`) + (tab === "home" ? reminder : "") + html + helpBar;
  scrollTo(0, keepScroll === true ? y : tab !== "item" && SCROLL[location.hash] ? SCROLL[location.hash] : 0);
  AFTER.forEach((f) => f());
  addScrollDots();
  LibraryCore.mount(tab);
}
addEventListener("hashchange", (e) => {
  SCROLL["#" + (e.oldURL.split("#")[1] || "")] = LAST_Y;
  NAV++;
  route();
});
$("#searchForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = $("#q").value.trim();
  location.hash = q ? "#/browse?q=" + enc(q) : "#/browse";
  $("#q").blur();
});
function shellText() {
  document.documentElement.lang = LANG;
  $("#langBtn").innerHTML = `<span class="${LANG === "en" ? "on" : ""}">EN</span><span class="${LANG === "ro" ? "on" : ""}">RO</span>`;
  $("#langBtn").setAttribute("aria-label", LANG === "ro" ? "Switch to English" : "Schimbă în română");
  if (LANG !== "ro") return;
  $(".brand span").textContent = "Biblioteca de terapie";
  document.title = "Biblioteca de terapie";
  $("#q").placeholder = "Întreabă sau caută orice…";
  if ($("#tutBtn span")) $("#tutBtn span").textContent = "Ghid";
  $("#tutBtn")?.setAttribute("aria-label", "Ghid și tur");
  const tabs = { home: "Acasă", browse: "Explorează", resources: "Resurse", saved: "Salvate", settings: "Mai mult" };
  document.querySelectorAll(".tabs a").forEach((a) => { const s = a.querySelector("span"); if (s) s.textContent = tabs[a.dataset.tab]; });
}
shellText();
load().then(maybeWelcome);
