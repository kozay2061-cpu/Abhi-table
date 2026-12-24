// အင်္ဂလိပ်ဂဏန်း (0-9) ကို မြန်မာဂဏန်း (၀-၉) ပြောင်းပေးသည့် function
function toMyanmarDigits(str) {
  if (str === null || str === undefined) return '';
  const map = {
    '0': '၀', '1': '၁', '2': '၂', '3': '၃', '4': '၄',
    '5': '၅', '6': '၆', '7': '၇', '8': '၈', '9': '၉'
  };
  return String(str).replace(/[0-9]/g, d => map[d]);
}

// မျက်နှာပြင် (UI) အတွင်းရှိ အရေအတွက် ဂဏန်းများကို မြန်မာဂဏန်း ပြောင်းခြင်း
// input, textarea, select, code, pre တို့ကို ချန်လှပ်ထားသည်
function convertVisibleNumbersToMyanmar(root = document.body) {
  if (!root) return;
  const skipTags = new Set(['SCRIPT', 'STYLE', 'INPUT', 'TEXTAREA', 'SELECT', 'OPTION', 'CODE', 'PRE']);

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (skipTags.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
      if (parent.closest('[contenteditable="true"], .no-mm-num')) return NodeFilter.FILTER_REJECT;
      if (!/[0-9]/.test(node.nodeValue)) return NodeFilter.FILTER_SKIP;
      return NodeFilter.FILTER_ACCEPT;
    }
  });

  const textNodes = [];
  while (walker.nextNode()) {
    textNodes.push(walker.currentNode);
  }
  for (const node of textNodes) {
    node.nodeValue = toMyanmarDigits(node.nodeValue);
  }
}

// စာမျက်နှာ load ပြီးချိန်နှင့် UI ပြောင်းလဲမှုများအတွက် စောင့်ကြည့်ခြင်း
window.addEventListener('DOMContentLoaded', () => {
  convertVisibleNumbersToMyanmar();

  let timer = null;
  const observer = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => convertVisibleNumbersToMyanmar(), 30);
  });

  observer.observe(document.body, {
    childList: true,
    characterData: true,
    subtree: true
  });
});
// ===== အဘိဓမ္မာ အဘိဓာန် Search & Filter Logic =====
const DICT_LETTERS = ["အားလုံး","က","ခ","ဂ","ဃ","င","စ","ဆ","ဇ","ဈ","ည","ဋ","ဌ","ဍ","ဎ","ဏ","တ","ထ","ဒ","ဓ","န","ပ","ဖ","ဗ","ဘ","မ","ယ","ရ","လ","ဝ","သ","ဟ","ဠ","အ"];
const DICT_ST = { q: "", topic: "အားလုံး", letter: "အားလုံး" };
let EXTRA_DICT = [];

function getAllDictItems() {
  const base = GL.map((g, idx) => ({
    word: g[0],
    topic: g[1],
    meaning: g[2],
    glIndex: idx
  }));
  const extra = EXTRA_DICT.map(d => ({
    word: d.word || "",
    topic: d.topic || "📖 အဘိဓမ္မာအဘိဓာန်",
    meaning: d.meaning || "",
    glIndex: -1
  }));
  return [...base, ...extra];
}

function getDictTopics(items) {
  const topics = ["အားလုံး"];
  items.forEach(it => {
    if (it.topic && !topics.includes(it.topic)) topics.push(it.topic);
  });
  return topics;
}

function getMyanmarFirstConsonant(str) {
  const s = (str || "").trim();
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (DICT_LETTERS.includes(ch) && ch !== "အားလုံး") return ch;
  }
  return "";
}

let EXTERNAL_DICT_ITEMS = [];

function detectGnmTopic(word = "", meaning = "") {
  const text = `${word} ${meaning}`;
  if (text.includes("စိတ်") || text.includes("ဝိညာဏ်")) return "စိတ်";
  if (text.includes("စေတသိက်")) return "စေတသိက်";
  if (text.includes("ရုပ်")) return "ရုပ်";
  if (text.includes("နိဗ္ဗာန်")) return "နိဗ္ဗာန်";
  return "အခြား";
}

function renderDictResults() {
  const resEl = document.getElementById("gnmResultsList");
  const topicEl = document.getElementById("gnmTopicTabs");
  const letterEl = document.getElementById("gnmLetterTabs");
  if (!resEl || !topicEl || !letterEl) return;

  const baseAll = typeof getAllDictItems === "function" ? getAllDictItems() : [];
  const extItems = Array.isArray(typeof EXTERNAL_DICT_ITEMS !== "undefined" ? EXTERNAL_DICT_ITEMS : null)
    ? EXTERNAL_DICT_ITEMS
    : [];
  const all = [...baseAll, ...extItems];

  const topics = typeof getDictTopics === "function"
    ? getDictTopics(all)
    : ["အားလုံး", ...new Set(all.map(x => x.topic).filter(Boolean))];

  topicEl.innerHTML = topics.map(tp =>
    `<button type="button" class="dict-chip ${DICT_ST.topic === tp ? "active" : ""}" data-dtopic="${esc(tp)}">${esc(tp)}</button>`
  ).join("");

  letterEl.innerHTML = DICT_LETTERS.map(lt =>
    `<button type="button" class="dict-chip ${DICT_ST.letter === lt ? "active" : ""}" data-dletter="${esc(lt)}">${esc(lt)}</button>`
  ).join("");

  const kw = (DICT_ST.q || "").trim().toLowerCase();
  const filtered = all.filter(it => {
    const word = String(it.word || "");
    const meaning = String(it.meaning || "");
    const topic = String(it.topic || "အခြား");
    const firstCh = typeof getMyanmarFirstConsonant === "function"
      ? getMyanmarFirstConsonant(word)
      : word.trim().charAt(0);

    const okTopic = DICT_ST.topic === "အားလုံး" || topic === DICT_ST.topic;
    const okLetter = DICT_ST.letter === "အားလုံး" || firstCh === DICT_ST.letter;
    const okQ = !kw || word.toLowerCase().includes(kw) || meaning.toLowerCase().includes(kw);
    return okTopic && okLetter && okQ;
  });

  if (!filtered.length) {
    resEl.innerHTML = `<div class="note">ရှာဖွေမှုနှင့် ကိုက်ညီသော အဓိပ္ပာယ် မတွေ့ပါ။</div>`;
    return;
  }

  resEl.innerHTML = filtered.map(it => {
    const word = String(it.word || "");
    const meaning = String(it.meaning || "");
    const topic = String(it.topic || "အခြား");
    const gi = typeof it.glIndex === "number" ? it.glIndex : -1;
    return `
      <div class="dict-item-card" ${gi >= 0 ? `data-dgi="${gi}" style="cursor:pointer"` : ""}>
        <div class="dict-item-head">
          <span class="dict-item-word">${esc(word)}</span>
          <span class="dict-item-tag">${esc(topic)}</span>
        </div>
        <div class="dict-item-meaning">${esc(meaning)}</div>
      </div>
    `;
  }).join("");
}

function bindDictEventsOnce() {
  const appEl = document.getElementById("app") || document;
  if (appEl.dataset.gnmDictBound === "1") return;
  appEl.dataset.gnmDictBound = "1";

  appEl.addEventListener("input", (e) => {
    if (e.target && e.target.id === "gnmSearchInput") {
      DICT_ST.q = e.target.value || "";
      renderDictResults();
    }
  });

  appEl.addEventListener("click", (e) => {
    const dgiCard = e.target.closest("[data-dgi]");
    if (dgiCard) {
      st.push({ g: +dgiCard.dataset.dgi });
      render();
    }
  });

  appEl.addEventListener("click", (e) => {
    const clearBtn = e.target.closest("#gnmClearBtn");
    if (clearBtn) {
      DICT_ST.q = "";
      DICT_ST.topic = "အားလုံး";
      DICT_ST.letter = "အားလုံး";
      const inp = document.getElementById("gnmSearchInput");
      if (inp) inp.value = "";
      renderDictResults();
      return;
    }

    const tpBtn = e.target.closest("[data-dtopic]");
    if (tpBtn) {
      DICT_ST.topic = tpBtn.dataset.dtopic || "အားလုံး";
      renderDictResults();
      return;
    }

    const ltBtn = e.target.closest("[data-dletter]");
    if (ltBtn) {
      DICT_ST.letter = ltBtn.dataset.dletter || "အားလုံး";
      renderDictResults();
      return;
    }

    const card = e.target.closest("#gnmResultsList [data-gi]");
    if (card) {
      const gi = Number(card.dataset.gi);
      if (!Number.isNaN(gi) && typeof openGlossaryItem === "function") {
        openGlossaryItem(gi);
      }
    }
  });
}

async function loadExternalDhammaDict() {
  const dictUrl = encodeURI("./dhamma_dictionary.json");
  const excludedWords = new Set([
    "ကျွန်ုပ်တို့အကြောင်း",
    "အကြောင်းအရာ",
    "ဆက်သွယ်ရန်"
  ]);

  try {
    const res = await fetch(dictUrl);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    if (Array.isArray(data)) {
      EXTERNAL_DICT_ITEMS = data
        .map(item => {
          const word = String(item.word || item.term || "").trim();
          const meaning = String(item.meaning || "").trim();
          if (!meaning) return null;
          if (excludedWords.has(word)) return null;
          return {
            word,
            meaning,
            topic: String(item.topic || item.category || detectGnmTopic(word, meaning)).trim(),
            glIndex: -1
          };
        })
        .filter(Boolean);
      renderDictResults();
    }
  } catch (err) {
    console.error("dhamma_dictionary load error:", err);
  }
}

bindDictEventsOnce();
if (typeof render === "function") render();
renderDictResults();
loadExternalDhammaDict();

// 1. API Config (လိုအပ်သလို URL / Key ပြောင်းသုံးနိုင်ပါတယ်)
const API_CONFIG = {
  dictUrl: "",        // ဥပမာ: "https://your-worker-or-script-url/dict"
  examUrl: "",        // ဥပမာ: "https://your-worker-or-script-url/exams"
  syncUrl: "",        // ဥပမာ: "https://your-worker-or-script-url/sync"
  aiProxyUrl: "https://summer-wood-41b4.sback0065.workers.dev/ask-ai",
  geminiApiKey: "",
  timeoutMs: 8000
};


function getYoutubeId(url) {
  const s = String(url || "").trim();
  const m = s.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : "";
}

function isFacebookVideoUrl(url) {
  try {
    const u = new URL(String(url || "").trim());
    const host = u.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
    if (host === "fb.watch") return true;
    if (!/(^|\.)facebook\.com$/.test(host)) return false;
    return /\/(?:watch\/?|videos\/|reel\/|posts\/|share\/(?:v|r|p)\/|permalink\.php)/i.test(u.pathname) || (u.pathname === "/" && u.searchParams.has("v")) || u.searchParams.has("story_fbid") || u.searchParams.has("fbid");
  } catch (_) { return false; }
}

function getFacebookVideoEmbedUrl(url) {
  return "https://www.facebook.com/plugins/video.php?href=" + encodeURIComponent(String(url || "").trim()) + "&show_text=0";
}

function getUploadArchiveEndpoint() {
  const base = (API_CONFIG && API_CONFIG.aiProxyUrl) ? API_CONFIG.aiProxyUrl.replace(/\/ask-ai\/?$/, "") : "";
  return base ? `${base}/upload-archive` : "";
}

async function uploadArchiveFile(file, speaker, title) {
  const endpoint = getUploadArchiveEndpoint();
  if (!endpoint) return { error: "Worker URL မရှိပါ။" };
  const fd = new FormData();
  fd.append("file", file);
  fd.append("speaker", speaker || "");
  fd.append("title", title || "");
  const res = await fetch(endpoint, { method: "POST", body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    return { error: data?.error || `Upload မအောင်မြင်ပါ (HTTP ${res.status})` };
  }
  if (Array.isArray(data.pdfs)) PDF_STATE.sharedItems = data.pdfs;
  if (Array.isArray(data.media)) MEDIA_STATE.sharedItems = data.media;
  return data;
}

function getMediaDownloadHref(url) {
  const s = String(url || "").trim();
  const base = (typeof API_CONFIG !== "undefined" && API_CONFIG && API_CONFIG.aiProxyUrl)
    ? API_CONFIG.aiProxyUrl.replace(/\/ask-ai\/?$/, "")
    : "";
  if (base && /^https:\/\/([^/]*\.)?(dhammadownload\.com|archive\.org)\//i.test(s)) {
    return `${base}/download?url=${encodeURIComponent(s)}`;
  }
  return s;
}

function getSharedLinksEndpoint() {
  const base = (API_CONFIG && API_CONFIG.aiProxyUrl) ? API_CONFIG.aiProxyUrl.replace(/\/ask-ai\/?$/, "") : "";
  return base ? `${base}/shared-links` : "";
}

async function loadSharedLinks(forceRender) {
  const endpoint = getSharedLinksEndpoint();
  if (!endpoint) return;
  try {
    const data = await fetchJsonWithTimeout(endpoint, { method: "GET" }, 8000);
    if (data && data.ok) {
      if (Array.isArray(data.pdfs)) PDF_STATE.sharedItems = data.pdfs;
      if (Array.isArray(data.media)) MEDIA_STATE.sharedItems = data.media;
      if (forceRender || (typeof tab !== "undefined" && (tab === "pdf" || tab === "media"))) {
        if (typeof render === "function") render();
      }
    }
  } catch (_) {}
}

async function postSharedLink(payload) {
  const endpoint = getSharedLinksEndpoint();
  if (!endpoint) return null;
  try {
    const data = await fetchJsonWithTimeout(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }, 10000);
    if (data && data.ok) {
      if (Array.isArray(data.pdfs)) PDF_STATE.sharedItems = data.pdfs;
      if (Array.isArray(data.media)) MEDIA_STATE.sharedItems = data.media;
      return data;
    }
    return null;
  } catch (_) {
    return null;
  }
}

async function deleteSharedLink(kind, id) {
  const endpoint = getSharedLinksEndpoint();
  if (!endpoint) return;
  const pin = window.prompt("မျှဝေထားသော လင့်ကို ဖျက်ရန် Admin PIN ထည့်ပါ (မသတ်မှတ်ထားပါက OK နှိပ်ပါ):", "");
  if (pin === null) return;
  try {
    const res = await fetch(`${endpoint}?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: pin ? { "X-Admin-Pin": pin } : {}
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      window.alert(data?.error || "ဖျက်၍မရပါ။");
      return;
    }
    if (Array.isArray(data.pdfs)) PDF_STATE.sharedItems = data.pdfs;
    if (Array.isArray(data.media)) MEDIA_STATE.sharedItems = data.media;
    PDF_STATE.delConfirmId = null;
    MEDIA_STATE.delConfirmId = null;
    if (typeof render === "function") render();
  } catch (_) {
    window.alert("ချိတ်ဆက်မှု မအောင်မြင်ပါ။");
  }
}

loadSharedLinks(false);


// Timeout ပါတဲ့ safe fetch helper
async function fetchJsonWithTimeout(url, options = {}, timeoutMs = API_CONFIG.timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// 2. အဘိဓာန် API ကနေ ဒေတာဆွဲယူပြီး EXTRA_DICT / EXTERNAL_DICT_ITEMS ထဲ ပေါင်းထည့်ခြင်း
async function syncDictionaryFromApi() {
  if (!API_CONFIG.dictUrl) return;
  try {
    const data = await fetchJsonWithTimeout(API_CONFIG.dictUrl);
    const items = Array.isArray(data) ? data : (data.items || []);
    if (!items.length) return;

    // Cache သိမ်းထားခြင်း (offline ပြန်သုံးရန်)
    localStorage.setItem("abhi_api_dict_cache", JSON.stringify(items));
    mergeApiDictItems(items);
  } catch (err) {
    const cached = localStorage.getItem("abhi_api_dict_cache");
    if (cached) {
      try { mergeApiDictItems(JSON.parse(cached)); } catch (_) {}
    }
    console.warn("Dict API fallback used:", err.message);
  }
}

function mergeApiDictItems(items) {
  if (typeof EXTERNAL_DICT_ITEMS !== "undefined" && Array.isArray(EXTERNAL_DICT_ITEMS)) {
    const existingKeys = new Set(EXTERNAL_DICT_ITEMS.map(x => `${x.term || ""}__${x.category || ""}`));
    for (const item of items) {
      const key = `${item.term || ""}__${item.category || ""}`;
      if (!existingKeys.has(key)) {
        EXTERNAL_DICT_ITEMS.push(item);
        existingKeys.add(key);
      }
    }
  }
  if (typeof renderDictResults === "function") {
    try { renderDictResults(); } catch (_) {}
  }
}

// 3. မေးခွန်းဘဏ် (EXAM_BANK) API ကနေ မေးခွန်းအသစ် ထည့်ခြင်း
async function syncExamBankFromApi() {
  if (!API_CONFIG.examUrl || typeof EXAM_BANK === "undefined") return;
  try {
    const data = await fetchJsonWithTimeout(API_CONFIG.examUrl);
    const questions = Array.isArray(data) ? data : (data.questions || []);
    if (!questions.length) return;

    localStorage.setItem("abhi_api_exam_cache", JSON.stringify(questions));
    mergeApiQuestions(questions);
  } catch (err) {
    const cached = localStorage.getItem("abhi_api_exam_cache");
    if (cached) {
      try { mergeApiQuestions(JSON.parse(cached)); } catch (_) {}
    }
    console.warn("Exam API fallback used:", err.message);
  }
}

function mergeApiQuestions(questions) {
  const existingQ = new Set(EXAM_BANK.map(q => q.q || q.question));
  for (const q of questions) {
    const title = q.q || q.question;
    if (title && !existingQ.has(title)) {
      EXAM_BANK.push(q);
      existingQ.add(title);
    }
  }
}

// 4. မှတ်စု / တိုးတက်မှု Cloud Sync (Push & Pull)
async function pushProgressToApi(payload) {
  if (!API_CONFIG.syncUrl) return false;
  try {
    await fetchJsonWithTimeout(API_CONFIG.syncUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    return true;
  } catch (err) {
    console.warn("Sync push failed:", err.message);
    return false;
  }
}

// 5. App ထဲရှိဒေတာမှ မေးခွန်းနှင့်သက်ဆိုင်ရာ အချက်အလက်များကို စုစည်းခြင်း
// မြန်မာ/အင်္ဂလိပ် ဂဏန်း ညှိပေးခြင်းနှင့် မေးခွန်းစကားလုံး ခွဲထုတ်ခြင်း
const MM_DIGITS = "၀၁၂၃၄၅၆၇၈၉";
function normAbhiQuery(str) {
  let s = String(str || "").toLowerCase().trim();
  const toAr = s.replace(/[၀-၉]/g, ch => String(MM_DIGITS.indexOf(ch)));
  const toMm = s.replace(/[0-9]/g, ch => MM_DIGITS[Number(ch)]);
  return { raw: s, ar: toAr, mm: toMm };
}

function extractAbhiSearchTerms(question) {
  const { raw, mm, ar } = normAbhiQuery(question);
  const stopRe = /(ဆိုတာဘာလဲ|ဆိုသည်မှာ|ဘာလဲ|အဘယ်နည်း|ဘယ်နှပါး|ဘယ်နှခု|မည်မျှ|အကြောင်း|ရှင်းပြပါ|ဖော်ပြပါ|ရေတွက်ပြပါ|ခွဲခြားပြပါ|ပြောပြပါ|သိချင်ပါတယ်|သိလိုပါသည်|ဖြစ်သနည်း|ရှိသနည်း|ပါသလဲ|သလဲ|လဲ|နည်း|ဟူသည်|များ|တို့|ကို|မှာ|တွင်|၌|၏|နှင့်|သည်|မှ|သို့|ဖြင့်|။|၊|\?|!)/g;
  const cleanedMm = mm.replace(stopRe, " ").replace(/\s+/g, " ").trim();
  const cleanedAr = ar.replace(stopRe, " ").replace(/\s+/g, " ").trim();

  const terms = new Set();
  for (const part of (cleanedMm + " " + cleanedAr + " " + raw).split(/[\s၊။/(),.]+/)) {
    if (part.length >= 2) terms.add(part);
  }

  const checkSources = [];
  if (typeof GL !== "undefined") GL.forEach(g => checkSources.push(g[0]));
  if (typeof R !== "undefined") R.forEach(r => checkSources.push(r.n));
  if (typeof VV !== "undefined") VV.forEach(v => checkSources.push(v.n));
  if (typeof T !== "undefined") T.forEach(c => { checkSources.push(c.g); checkSources.push(c.n); });
  if (typeof LIVE_SANGAHA_DATA !== "undefined") LIVE_SANGAHA_DATA.forEach(c => {
    checkSources.push(c.myanmar_title);
    (c.topics || []).forEach(tp => checkSources.push(tp.topic_title));
  });

  const qAll = raw + " " + mm;
  for (const term of checkSources) {
    if (!term) continue;
    for (const sub of String(term).toLowerCase().split(/[\s/()\-၊]+/)) {
      if (sub.length >= 2 && qAll.includes(sub)) {
        terms.add(sub);
      }
    }
  }

  const compact = cleanedMm.replace(/\s+/g, "");
  if (compact.length >= 2) {
    for (let len = 2; len <= 4; len++) {
      for (let i = 0; i <= compact.length - len; i++) {
        const gram = compact.slice(i, i + len);
        if (!/^[0-9၀-၉]+$/.test(gram) || gram.length >= 2) {
          terms.add(gram);
        }
      }
    }
  }

  return [...terms].filter(t => t.length >= 2).slice(0, 60);
}

function scoreAbhiText(text, terms, fullClean) {
  const hay = String(text || "").toLowerCase();
  if (!hay) return 0;
  let sc = 0;
  if (fullClean && fullClean.length >= 2 && hay.includes(fullClean)) {
    sc += 25;
  }
  for (const term of terms) {
    if (hay.includes(term)) {
      sc += term.length >= 5 ? 8 : term.length >= 3 ? 4 : 1;
    }
  }
  return sc;
}

function searchLocalAbhidhamma(question) {
  const { mm } = normAbhiQuery(question);
  const fullClean = mm.replace(/(ဆိုတာဘာလဲ|ဆိုသည်မှာ|ဘာလဲ|အဘယ်နည်း|ဘယ်နှပါး|မည်မျှ|အကြောင်း|ရှင်းပြပါ|ဖော်ပြပါ|သလဲ|လဲ|။|၊|\?)/g, "").trim();
  const terms = extractAbhiSearchTerms(question);
  const hits = [];

  if (typeof GL !== "undefined" && Array.isArray(GL)) {
    for (let i = 0; i < GL.length; i++) {
      const item = GL[i];
      if (!Array.isArray(item)) continue;
      const titleScore = scoreAbhiText(item[0], terms, fullClean) * 2.5;
      const bodyScore = scoreAbhiText(`${item[1] || ""} ${item[2] || ""}`, terms, fullClean);
      const sc = titleScore + bodyScore;
      if (sc >= 4) {
        hits.push({
          source: "အဘိဓာန်",
          title: item[0],
          subtitle: item[1],
          body: item[2],
          score: sc,
          ctx: `အဘိဓာန် — ${item[0]} (${item[1]}): ${String(item[2] || "").slice(0, 700)}`
        });
      }
    }
  }

  if (typeof PAST_EXAMS !== "undefined" && Array.isArray(PAST_EXAMS)) {
    for (const pe of PAST_EXAMS) {
      const lvl = pe.levelName ? `${pe.levelName} · ` : "";
      const sc = scoreAbhiText(`${pe.q} ${pe.a} ${pe.secName} ${pe.year} ${pe.levelName || ""}`, terms, fullClean);
      if (sc >= 5) {
        hits.push({
          source: `မေးခွန်းဟောင်း (${lvl}${pe.secName} · ${pe.year})`,
          title: pe.q.slice(0, 90) + (pe.q.length > 90 ? "..." : ""),
          subtitle: `${lvl}${pe.year}`,
          body: pe.a,
          score: sc * 1.15,
          ctx: `မေးခွန်းဟောင်း (${lvl}${pe.year} - ${pe.secName})\nမေး: ${pe.q}\nဖြေ: ${pe.a.slice(0, 650)}`
        });
      }
    }
  }

  if (typeof LIVE_SANGAHA_DATA !== "undefined" && Array.isArray(LIVE_SANGAHA_DATA)) {
    for (const ch of LIVE_SANGAHA_DATA) {
      const ovScore = scoreAbhiText(`${ch.myanmar_title} ${ch.pali_title} ${ch.overview}`, terms, fullClean);
      if (ovScore >= 6) {
        hits.push({
          source: `ရှင်းလင်းချက် (အခန်း ${ch.chapter_number})`,
          title: `${ch.myanmar_title} (${ch.pali_title})`,
          subtitle: "အနှစ်ချုပ်",
          body: ch.overview,
          score: ovScore * 1.4,
          ctx: `ရှင်းလင်းချက် — ${ch.myanmar_title}: ${ch.overview}`
        });
      }
      for (const tp of (ch.topics || [])) {
        const tpScore = scoreAbhiText(tp.topic_title, terms, fullClean) * 2 + scoreAbhiText(tp.explanation, terms, fullClean);
        if (tpScore >= 6) {
          hits.push({
            source: `ရှင်းလင်းချက် (${ch.myanmar_title})`,
            title: tp.topic_title,
            subtitle: ch.pali_title,
            body: tp.explanation,
            score: tpScore,
            ctx: `ရှင်းလင်းချက် — ${tp.topic_title}: ${tp.explanation}`
          });
        }
      }
    }
  }

  if (typeof SB !== "undefined" && Array.isArray(SB)) {
    for (const item of SB) {
      const sc = scoreAbhiText(`${item[0]} ${item[1]}`, terms, fullClean) * 1.4;
      if (sc >= 5) {
        hits.push({
          source: "အခြေခံအုပ်စု",
          title: item[0],
          subtitle: "အကျဉ်းချုပ်",
          body: item[1],
          score: sc,
          ctx: `အခြေခံ — ${item[0]}: ${item[1]}`
        });
      }
    }
  }

  if (typeof R !== "undefined" && Array.isArray(R)) {
    for (let i = 0; i < R.length; i++) {
      const r = R[i];
      const titleScore = scoreAbhiText(r.n, terms, fullClean) * 2.5;
      const bodyScore = scoreAbhiText(`${r.g} ${r.m} ${(r.sm || []).join(" ")}`, terms, fullClean);
      const sc = titleScore + bodyScore;
      if (sc >= 5) {
        const smTxt = (r.sm && r.sm.length) ? r.sm.join("၊ ") : "ဖြစ်ကြောင်း ၄ ပါး မရှိ";
        const detail = `${r.m} (အုပ်စု: ${r.g} · ဖြစ်ကြောင်း: ${smTxt})`;
        hits.push({
          source: "ရုပ် ၂၈",
          title: r.n,
          subtitle: r.g,
          body: detail,
          score: sc,
          ctx: `ရုပ် — ${r.n} (${r.g}): ${detail}`
        });
      }
    }
  }

  if (typeof VV !== "undefined" && Array.isArray(VV)) {
    for (const v of VV) {
      const seq = v.s.map(x => x[0] + (x[1] > 1 ? " ×" + x[1] : "")).join(" › ");
      const sc = scoreAbhiText(`${v.n} ${v.m} ${seq}`, terms, fullClean) * 1.3;
      if (sc >= 6) {
        hits.push({
          source: "ဝီထိ",
          title: v.n,
          subtitle: "စိတ်အစဉ်",
          body: `${seq}\n${v.m}`,
          score: sc,
          ctx: `ဝီထိ — ${v.n}: ${seq} (${v.m})`
        });
      }
    }
  }

  if (typeof T !== "undefined" && Array.isArray(T)) {
    for (const item of T) {
      const titleScore = scoreAbhiText(`${item.g || ""} ${item.n || ""}`, terms, fullClean) * 2;
      const fields = [
        item.s, item.pl, item.j, item.ve,
        ...(item.hetu || []), ...(item.dv || []), ...(item.kc || []),
        ...(item.ar || []), item.an,
        ...(item.ce || []).flatMap(group => [group[0], ...(group[1] || [])])
      ].filter(Boolean).join(" ");
      const sc = titleScore + scoreAbhiText(fields, terms, fullClean);
      if (sc >= 8) {
        const ceSum = (item.ce || []).map(g => `${g[0]} (${g[1].length})`).join("၊ ");
        const totalCe = (item.ce || []).reduce((s, g) => s + g[1].length, 0);
        const body = `${item.s} · ဇာတိ: ${item.j} · ဝေဒနာ: ${item.ve} · ဟေတု: ${(item.hetu || []).join("၊ ") || "အဟေတုက"} · စေတသိက် ${totalCe} ပါး [${ceSum}] · ကိစ္စ: ${(item.kc || []).join("၊ ")}`;
        hits.push({
          source: "စိတ်",
          title: item.n,
          subtitle: item.g,
          body,
          score: sc,
          ctx: `စိတ် — ${item.n} (${item.g}): ${body}`
        });
      }
    }
  }

  if (typeof EXAM_BANK !== "undefined" && Array.isArray(EXAM_BANK)) {
    for (const q of EXAM_BANK) {
      const sc = scoreAbhiText(`${q.t} ${q.q} ${q.a}`, terms, fullClean) * 1.1;
      if (sc >= 8) {
        hits.push({
          source: `မေးခွန်း (${q.t})`,
          title: q.q,
          subtitle: "အဖြေမှန်",
          body: q.a,
          score: sc,
          ctx: `မေးခွန်း (${q.t}) — ${q.q} => အဖြေ: ${q.a}`
        });
      }
    }
  }

  if (typeof EXTERNAL_DICT_ITEMS !== "undefined" && Array.isArray(EXTERNAL_DICT_ITEMS)) {
    for (const item of EXTERNAL_DICT_ITEMS) {
      const sc = scoreAbhiText(item.word, terms, fullClean) * 2 + scoreAbhiText(item.meaning, terms, fullClean);
      if (sc >= 6) {
        hits.push({
          source: "ပြင်ပအဘိဓာန်",
          title: item.word || "",
          subtitle: item.topic || "",
          body: item.meaning || "",
          score: sc,
          ctx: `ပြင်ပအဘိဓာန် — ${item.word || ""}: ${String(item.meaning || "").slice(0, 500)}`
        });
      }
    }
  }

  hits.sort((a, b) => b.score - a.score);
  const seen = new Set();
  const unique = [];
  for (const h of hits) {
    const key = `${h.title}__${h.source}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(h);
    }
    if (unique.length >= 8) break;
  }
  return unique;
}

function buildAbhiContext(question) {
  const hits = searchLocalAbhidhamma(question);
  if (!hits.length) {
    return "မေးခွန်းနှင့် တိုက်ရိုက်ကိုက်ညီသော App ဒေတာကို မတွေ့ပါ။";
  }
  return hits.map(h => h.ctx).join("\n\n").slice(0, 6000);
}

const AI_CACHE_KEY = "abhi-ai-cache-v1";
const AIH_KEY = "abhi-ai-history-v1";
let AIH = [];
try { AIH = JSON.parse(localStorage.getItem(AIH_KEY) || "[]"); } catch (_) {}
const AI_MEM_CACHE = new Map();

function getCachedAiReply(question) {
  const key = normAbhiQuery(question).mm;
  if (AI_MEM_CACHE.has(key)) return AI_MEM_CACHE.get(key);
  try {
    const store = JSON.parse(localStorage.getItem(AI_CACHE_KEY) || "{}");
    if (store[key]) {
      AI_MEM_CACHE.set(key, store[key]);
      return store[key];
    }
  } catch (_) {}
  return null;
}

function saveCachedAiReply(question, result) {
  const key = normAbhiQuery(question).mm;
  AI_MEM_CACHE.set(key, result);
  try {
    const store = JSON.parse(localStorage.getItem(AI_CACHE_KEY) || "{}");
    const keys = Object.keys(store);
    if (keys.length >= 40) delete store[keys[0]];
    store[key] = result;
    localStorage.setItem(AI_CACHE_KEY, JSON.stringify(store));
  } catch (_) {}
}

function saveAiHistory(question, result) {
  try {
    AIH = AIH.filter(x => x.q !== question);
    AIH.unshift({
      id: Date.now(),
      ts: new Date().toISOString(),
      q: question,
      a: result.reply,
      src: result.sources || [],
      sq: result.searchQueries || []
    });
    AIH = AIH.slice(0, 50);
    localStorage.setItem(AIH_KEY, JSON.stringify(AIH));
  } catch (_) {}
}

// Worker Proxy သို့သာ မေးခွန်းနှင့် App ဒေတာကို ပို့သည်။ Browser ထဲတွင် API Key မသိမ်းပါ။
async function askAbhiAi(promptText) {
  if (!API_CONFIG.aiProxyUrl || API_CONFIG.aiProxyUrl.includes("YOUR-ABHIDHAMMA-WORKER")) {
    throw new Error("Worker URL ကို API_CONFIG.aiProxyUrl ထဲတွင် အရင်ထည့်ပေးပါ။");
  }

  const cached = getCachedAiReply(promptText);
  if (cached) return cached;

  const context = buildAbhiContext(promptText);
  const res = await fetchJsonWithTimeout(API_CONFIG.aiProxyUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: promptText, context })
  }, 45000);

  if (res.error) throw new Error(res.error);
  const result = {
    reply: res.reply || res.text || "အဖြေ ပြန်မရရှိပါ။",
    sources: Array.isArray(res.sources) ? res.sources : [],
    searchQueries: Array.isArray(res.searchQueries) ? res.searchQueries : []
  };
  saveCachedAiReply(promptText, result);
  return result;
}

const AI_QUICK_SAMPLES = [
  "လောဘမူ ၈ ပါး",
  "စေတသိက် ၅၂ ပါး",
  "ရုပ် ၂၈ ပါး",
  "ပဋိစ္စသမုပ္ပါဒ်",
  "ပဋ္ဌာန်း ၂၄ ပစ္စည်း",
  "ဝီထိစိတ်အစဉ်",
  "ဘုံ ၃၁ ပါး",
  "ကမ္မဋ္ဌာန်း ၄၀"
];

function aiHome() {
  const recentHtml = AIH.length
    ? `<div class="note" style="margin-top:12px;font-weight:700">🕘 မကြာသေးမီက မေးခဲ့သည်များ</div><div class="chips" style="margin-top:4px">${AIH.slice(0, 5).map(h => `<button type="button" class="chip" data-ai-sample="${esc(h.q)}">${esc(h.q.slice(0, 28))}${h.q.length > 28 ? "…" : ""}</button>`).join("")}</div>`
    : "";
  return `
<div class="box">
  <h3>AI အဘိဓမ္မာ မေး/ဖြေ</h3>
  <textarea id="aiPromptInput" class="fm" rows="3" placeholder="အဘိဓမ္မာနှင့်ပတ်သက်၍ မေးလိုသည်ကို ရေးပါ... (ဥပမာ - လောဘမူစိတ်၊ နီဝရဏ ၆ ပါး၊ ဝိသုဒ္ဓိ ၇ ပါး)"></textarea>
  <div class="chips" style="margin:6px 0 8px">
    ${AI_QUICK_SAMPLES.map(s => `<button type="button" class="chip" data-ai-sample="${esc(s)}">${esc(s)}</button>`).join("")}
  </div>
  <button id="getAiBtn" class="chip on" type="button">မေးခွန်းမေးရန်</button>
  <div id="aiLocalBox" style="margin-top:12px"></div>
  <div id="aiOutput" class="note" style="margin-top: 10px; white-space: pre-line; color: var(--ink);"></div>
  <div id="aiSources" class="note" style="margin-top: 6px;"></div>
  ${recentHtml}
  <div class="note">အက်ပ်အတွင်းရှိ အဘိဓမ္မာဒေတာမှ ချက်ချင်းရှာဖွေပြသပြီး AI မှ ထပ်ဆင့်ရှင်းလင်းပေးပါသည်။</div>
  <div class="note" style="margin-top:12px; padding:10px 12px; border:1px solid var(--line, rgba(128,128,128,.25)); border-radius:10px; line-height:1.65;">
    <div style="font-weight:700; margin-bottom:4px;">📖 AI အသုံးပြုနည်းနှင့် မေးခွန်းမေးမြန်းရန် အကြံပြုချက်များ</div>
    <div>• <b>အကျယ်အသေးစိတ် သိလိုလျှင်:</b> ခေါင်းစဉ်ကို တိုက်ရိုက်ရိုက်မေးရုံဖြင့် ပါဠိ/အနက်၊ သင်္ဂြိုဟ်ရေတွက်ပုံ၊ ဥပမာနှင့် အနှစ်ချုပ်တို့ပါ ဖြေကြားပေးပါသည်။ ပိုမိုအသေးစိတ်လိုလျှင် <i>“ဥပမာနှင့်တကွ အကျယ်ရှင်းပြပါ”</i> ဟု ထည့်မေးနိုင်ပါသည်။</div>
    <div>• <b>နှိုင်းယှဉ်လေ့လာလိုလျှင်:</b> <i>“သောမနဿနှင့် သုခ ခြားနားချက်ကို ဇယားဖြင့် နှိုင်းယှဉ်ပြပါ”</i> ကဲ့သို့ မေးနိုင်ပါသည်။</div>
    <div>• <b>စာမေးပွဲအတွက် ပြင်ဆင်လိုလျှင်:</b> <i>“ပထမဆင့် စာမေးပွဲအဖြေပုံစံဖြင့် တိတိကျကျ ရေးပြပါ”</i> ဟု မေးနိုင်ပါသည်။</div>
    <div>• <b>အတိုချုံးသိလိုလျှင်:</b> မေးခွန်းအဆုံးတွင် <i>“အကျဉ်းချုပ် ၃ ချက်ဖြင့် ဖြေပါ”</i> ဟု ထည့်မေးနိုင်ပါသည်။</div>
  </div>
</div>`;
}

function renderLocalAiHits(hits) {
  const box = document.getElementById("aiLocalBox");
  if (!box) return;
  if (!hits || !hits.length) {
    box.innerHTML = `<div class="note">အက်ပ်အတွင်း တိုက်ရိုက်ကိုက်ညီသော ခေါင်းစဉ် မတွေ့သေးပါ — AI ဆာဗာမှ ထပ်မံရှာဖွေနေပါသည်။</div>`;
    return;
  }
  box.innerHTML = `<div class="note" style="font-weight:700;color:var(--ac);margin-bottom:6px">⚡ အက်ပ်အတွင်းမှ ချက်ချင်းတွေ့ရှိချက် (${bm(hits.length)} ခု)</div>` +
    hits.slice(0, 5).map(h => `
      <div class="dict-item-card" style="margin-bottom:8px">
        <div class="dict-item-head">
          <span class="dict-item-word">${esc(h.title)}</span>
          <span class="dict-item-tag">${esc(h.source)}</span>
        </div>
        <div class="dict-item-meaning">${esc(h.body)}</div>
      </div>
    `).join("");
}

function renderAiSources(sources, searchQueries) {
  const box = document.getElementById("aiSources");
  if (!box) return;
  box.replaceChildren();

  const validSources = (sources || []).map(source => {
    if (typeof source === "string") {
      return { title: source, url: source };
    }
    return {
      title: source.title || source.name || source.label || source.url || source.uri || "ရင်းမြစ်",
      url: source.url || source.uri || source.link || source.href || ""
    };
  }).filter(source => {
    try {
      const u = new URL(source.url);
      return u.protocol === "https:" || u.protocol === "http:";
    } catch (_) {
      return false;
    }
  });

  if (validSources.length) {
    const heading = document.createElement("strong");
    heading.textContent = "ကိုးကားရင်းမြစ်များ";
    box.appendChild(heading);

    const list = document.createElement("ol");
    list.style.paddingLeft = "22px";
    for (const source of validSources) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = source.url;
      a.textContent = source.title;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.style.color = "var(--ac)";
      a.style.wordBreak = "break-word";
      li.appendChild(a);
      list.appendChild(li);
    }
    box.appendChild(list);
  }

  if (searchQueries && searchQueries.length) {
    const qTitle = document.createElement("div");
    qTitle.style.marginTop = "8px";
    qTitle.style.fontWeight = "600";
    qTitle.textContent = "ရှာဖွေခဲ့သော စကားလုံးများ";
    box.appendChild(qTitle);

    const qText = document.createElement("div");
    qText.textContent = searchQueries.join(" · ");
    box.appendChild(qText);
  }
}

async function handleAiAsk(button) {
  const promptEl = document.getElementById("aiPromptInput");
  const output = document.getElementById("aiOutput");
  const sourcesBox = document.getElementById("aiSources");
  const question = (promptEl?.value || "").trim();

  if (!output) return;
  if (!question) {
    output.innerText = "မေးခွန်းတစ်ခု အရင်ရေးပေးပါ။";
    promptEl?.focus();
    return;
  }

  let localHits = [];
  try { localHits = searchLocalAbhidhamma(question); } catch (e) { console.error(e); }
  renderLocalAiHits(localHits);

  button.disabled = true;
  button.textContent = "AI ရှာဖွေနေသည်...";
  output.innerText = "AI မှ ထပ်ဆင့် ရှင်းလင်းချက် ရှာဖွေနေပါသည်...";

  try {
    if (sourcesBox) sourcesBox.replaceChildren();
    const result = await askAbhiAi(question);
    const cleanedReply = String(result.reply || "").replace(
      /မှတ်ချက်\s*[—–-]\s*Google Search quota ပြည့်နေသဖြင့် ဤအဖြေကို App ဒေတာအပေါ်သာ အခြေခံထားပါသည်။\s*/g,
      ""
    );
    saveAiHistory(question, { ...result, reply: cleanedReply });
    output.innerText = "🤖 AI ရှင်းလင်းချက်\n" + cleanedReply.replace(/\*\*/g, "").replace(/^#{1,6}\s*/gm, "");
    renderAiSources(result.sources, result.searchQueries);
  } catch (error) {
    if (localHits.length) {
      output.innerText = "ℹ️ AI ဆာဗာ ချိတ်ဆက်မှု နှောင့်နှေးနေသဖြင့် အထက်ပါ အက်ပ်အတွင်း အဘိဓမ္မာဒေတာ အဖြေများကိုသာ ပြသထားပါသည်။ (" + (error?.message || "timeout") + ")";
    } else {
      output.innerText = "AI ချိတ်ဆက်မရပါ။ (" + (error?.message || "အမှားတစ်ခု ဖြစ်ပေါ်ခဲ့သည်") + ")\nအခြား အဘိဓမ္မာ စကားလုံးတိုများဖြင့် ထပ်မံရှာကြည့်ပါ။";
    }
  } finally {
    button.disabled = false;
    button.textContent = "မေးခွန်းမေးရန်";
  }
}

document.addEventListener("click", (e) => {
  const sampleBtn = e.target.closest("[data-ai-sample]");
  if (sampleBtn) {
    const inp = document.getElementById("aiPromptInput");
    const askBtn = document.getElementById("getAiBtn");
    if (inp) {
      inp.value = sampleBtn.dataset.aiSample || "";
      if (askBtn) handleAiAsk(askBtn);
    }
  }
});

document.addEventListener("keydown", (e) => {
  if (e.target && e.target.id === "aiPromptInput" && e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    const askBtn = document.getElementById("getAiBtn");
    if (askBtn && !askBtn.disabled) handleAiAsk(askBtn);
  }
});

// App စတင်ချိန်မှာ background sync ခေါ်ရန်
window.addEventListener("DOMContentLoaded", () => {
  syncDictionaryFromApi();
  syncExamBankFromApi();
});

// ၁။ အရန်သိမ်းထားသော ဒေတာ (အင်တာနက်မရှိချိန် သို့မဟုတ် JSON မတင်ရသေးချိန်တွင် ပြရန်)
const SANGAHA_DATA = [
  {
    chapter_number: "၁",
    myanmar_title: "စိတ်ပိုင်း",
    pali_title: "စိတ္တပရိစ္ဆေဒ",
    overview: "အာရုံကို သိတတ်သော သဘောတရား (စိတ်အကျဉ်း ၈၉ ပါး / ဈာန်ခွဲ အကျယ် ၁၂၁ ပါး) တို့ကို ဘူမိ ၄ ပါး၊ ဇာတိ ၄ ပါး၊ ဝေဒနာ၊ ဟေတု၊ သင်္ခါရတို့ဖြင့် ခွဲခြမ်းစိတ်ဖြာ ပြဆိုသော အပိုင်းဖြစ်သည်။",
    topics: [
      { topic_title: "၁။ အကုသိုလ်စိတ် (၁၂) ပါး", explanation: "အကုသိုလ်ဟေတု (လောဘ၊ ဒေါသ၊ မောဟ) တို့ကြောင့် ဖြစ်သော စိတ် ၁၂ ပါး — လောဘမူစိတ် ၈ ပါး (သောမနဿ ၄ + ဥပေက္ခာ ၄၊ ဒိဋ္ဌိသမ္ပယုတ် ၄ + ဝိပ္ပယုတ် ၄)၊ ဒေါသမူစိတ် ၂ ပါး (ဒေါမနဿ ၂)၊ မောဟမူစိတ် ၂ ပါး (ဝိစိကိစ္ဆာ ၁ + ဥဒ္ဓစ္စ ၁)။" },
      { topic_title: "၂။ အဟိတ်စိတ် (၁၈) ပါး", explanation: "ဟေတု (အမြစ်) လုံးဝမပါသော စိတ် ၁၈ ပါး — အကုသလဝိပါက် ၇ ပါး (ဒွေပဉ္စ ၅ + သမ္ပဋိစ္ဆိုင်း ၁ + သန္တီရဏ ၁)၊ အဟိတ်ကုသလဝိပါက် ၈ ပါး (ဒွေပဉ္စ ၅ + သမ္ပဋိစ္ဆိုင်းင်း ၁ + သန္တီရဏ ၂)၊ အဟိတ်ကြိယာ ၃ ပါး (ပဉ္စဒွါရာဝဇ္ဇန်း၊ မနောဒွါရာဝဇ္ဇန်း၊ ဟသိတုပ္ပါဒ်)။" },
      { topic_title: "၃။ ကာမသောဘနစိတ် (၂၄) ပါး", explanation: "ကာမဘုံ၌ ဖြစ်သော တင့်တယ်သည့် စိတ် ၂၄ ပါး — မဟာကုသိုလ် ၈ ပါး၊ မဟာဝိပါက် ၈ ပါး၊ မဟာကြိယာ ၈ ပါး။ တစ်စုစီတွင် သောမနဿ ၄ + ဥပေက္ခာ ၄၊ ဉာဏသမ္ပယုတ် ၄ + ဝိပ္ပယုတ် ၄၊ အသင်္ခါရိက ၄ + သသင်္ခါရိက ၄ ဟု ခွဲသည်။ (ကာမစိတ် ပေါင်း ၅၄ ပါး)။" },
      { topic_title: "၄။ မဟဂ္ဂုတ်စိတ် (၂၇) ပါး — ရူပ ၁၅ + အရူပ ၁၂", explanation: "ရူပါဝစရစိတ် ၁၅ ပါး (ကုသိုလ် ၅၊ ဝိပါက် ၅၊ ကြိယာ ၅ — ပထမဈာန်မှ ပဉ္စမဈာန်အထိ ဈာန်အင်္ဂါ ၅-၄-၃-၂-၂) နှင့် အရူပါဝစရစိတ် ၁၂ ပါး (အာကာသာနဉ္စာယတန၊ ဝိညာဏဉ္စာယတန၊ အာကိဉ္စညာယတန၊ နေဝသညာနာသညာယတန ကုသိုလ်-ဝိပါက်-ကြိယာ ၄ စီ)။ အရူပစိတ် ၁၂ ပါးလုံးသည် ပဉ္စမဈာန်အဆင့်၌ ပါဝင်သည်။" },
      { topic_title: "၅။ လောကုတ္တရာစိတ် (၈ / ၄၀) ပါး", explanation: "နိဗ္ဗာန်ကို အာရုံပြု၍ လောကမှ ထွက်မြောက်သော မဂ်စိတ် ၄ ပါး (သောတာပတ္တိ၊ သကဒါဂါမိ၊ အနာဂါမိ၊ အရဟတ္တမဂ်) နှင့် ဖိုလ်စိတ် ၄ ပါး = အကျဉ်း ၈ ပါး။ ဈာန် ၅ ပါးဖြင့် ခွဲလျှင် မဂ် ၂၀ + ဖိုလ် ၂၀ = အကျယ် ၄၀ ပါး ဖြစ်၍ စိတ်အကျယ် ၁၂၁ ပါး ဖြစ်သည်။" }
    ]
  },
  {
    chapter_number: "၂",
    myanmar_title: "စေတသိက်ပိုင်း",
    pali_title: "စေတသိကပရိစ္ဆေဒ",
    overview: "စိတ်နှင့် အတူဖြစ် (ဧကုပ္ပါဒ)၊ အတူချုပ် (ဧကနိရောဓ)၊ အာရုံတူ (ဧကာလမ္ဗဏ)၊ ဝတ္ထုတူ (ဧကဝတ္ထုက) ဖြစ်သော စေတသိက် (၅၂) ပါးနှင့် သမ္ပယောဂ/သင်္ဂဟနည်းတို့ကို ပြဆိုသည်။",
    topics: [
      { topic_title: "၁။ အညသမာန်းစေတသိက် (၁၃) ပါး", explanation: "ကုသိုလ်၊ အကုသိုလ် နှစ်မျိုးလုံးနှင့် ယှဉ်နိုင်သော စေတသိက် ၁၃ ပါး — သဗ္ဗစိတ္တသာဓာရဏ ၇ ပါး (ဖဿ၊ ဝေဒနာ၊ သညာ၊ စေတနာ၊ ဧကဂ္ဂတာ၊ ဇီဝိတိန္ဒြေ၊ မနသိကာရ) နှင့် ပကိဏ်း ၆ ပါး (ဝိတက်၊ ဝိစာရ၊ အဓိမောက္ခ၊ ဝီရိယ၊ ပီတိ၊ ဆန္ဒ)။" },
      { topic_title: "၂။ အကုသိုလ်စေတသိက် (၁၄) ပါး", explanation: "အကုသိုလ်စိတ်တို့၌သာ ယှဉ်သော စေတသိက် ၁၄ ပါး — မောစတုက် ၄ (မောဟ၊ အဟိရိက၊ အနောတ္တပ္ပ၊ ဥဒ္ဓစ္စ)၊ လောတြိက် ၃ (လောဘ၊ ဒိဋ္ဌိ၊ မာန)၊ ဒေါစတုက် ၄ (ဒေါသ၊ ဣဿာ၊ မစ္ဆရိယ၊ ကုက္ကုစ္စ)၊ ထိဒုက် ၂ (ထိန၊ မိဒ္ဓ)၊ ဝိစိကိစ္ဆာ ၁။" },
      { topic_title: "၃။ သောဘနစေတသိက် (၂၅) ပါး", explanation: "တင့်တယ်သော စိတ် ၅၉/၉၁ ပါး၌ ယှဉ်သော စေတသိက် ၂၅ ပါး — သောဘနသာဓာရဏ ၁၉ ပါး (သဒ္ဓါ၊ သတိ၊ ဟိရီ၊ ဩတ္တပ္ပ၊ အလောဘ၊ အဒေါသ၊ တတြမဇ္ဈတ္တတာ နှင့် ကာယ-စိတ္တ ၆ စုံ ၁၂)၊ ဝိရတီ ၃ ပါး (သမ္မာဝါစာ၊ ကမ္မန္တ၊ အာဇီဝ)၊ အပ္ပမညာ ၂ ပါး (ကရုဏာ၊ မုဒိတာ)၊ ပညိန္ဒြေ ၁ ပါး။" },
      { topic_title: "၄။ နိယတယောဂီ (၄၁) နှင့် အနိယတယောဂီ (၁၁)", explanation: "နိယတယောဂီ ၄၁ ပါးသည် ယှဉ်ခွင့်ရရာ စိတ်တိုင်း၌ အမြဲယှဉ်သည်။ အနိယတယောဂီ ၁၁ ပါးသည် တစ်ခါတစ်ရံသာ ယှဉ်သည် — သဟ ကဒါစိ ၂ (ထိန၊ မိဒ္ဓ)၊ နာနာ ကဒါစိ ၈ (ဣဿာ၊ မစ္ဆရိယ၊ ကုက္ကုစ္စ၊ လောကီဝိရတီ ၃၊ အပ္ပမညာ ၂)၊ ယထာရဟံ ၁ (မာန)။" },
      { topic_title: "၅။ သမ္ပယောဂနည်း နှင့် သင်္ဂဟနည်း", explanation: "စေတသိက်တစ်ပါးစီသည် မည်သည့်စိတ်တို့၌ ယှဉ်သည်ကို ပြခြင်းမှာ သမ္ပယောဂနည်း (အကျဉ်း ၄ / အကျယ် ၁၆) ဖြစ်ပြီး၊ စိတ်တစ်ခုစီ၌ စေတသိက်မည်မျှ ယှဉ်သည်ကို ရေတွက်ပြခြင်းမှာ သင်္ဂဟနည်း (အကျဉ်း ၅ / အကျယ် ၃၃) ဖြစ်သည်။" }
    ]
  },
  {
    chapter_number: "၃",
    myanmar_title: "ပကိဏ်းပိုင်း",
    pali_title: "ပကိဏ္ဏကပရိစ္ဆေဒ",
    overview: "စိတ်နှင့် စေတသိက် နာမ်တရား (၅၃) ပါးတို့ကို ဝေဒနာ၊ ဟိတ်၊ ကိစ္စ၊ ဒွါရ၊ အာရုံ၊ ဝတ္ထု ဟူသော အပြား (၆) ပါးဖြင့် ဝေဖန်ပြဆိုသော အပိုင်းဖြစ်သည်။",
    topics: [
      { topic_title: "၁။ ဝေဒနာသင်္ဂဟ (ဝေဒနာ ၃ / ၅ ပါး)", explanation: "သုခ (၁ ပါး)၊ ဒုက္ခ (၁ ပါး)၊ သောမနဿ (၆၂ ပါး)၊ ဒေါမနဿ (၂ ပါး)၊ ဥပေက္ခာ (၅၅ ပါး) — စိတ် ၁၂၁ အလိုက် ခွဲခြားပြသည်။ အနုဘဝနနည်းအရ သုခ ၆၃၊ ဒုက္ခ ၃၊ အဒုက္ခမသုခ ၅၅ ဟု ၃ မျိုးခွဲသည်။" },
      { topic_title: "၂။ ဟေတုသင်္ဂဟ (ဟိတ် ၆ ပါး)", explanation: "အကုသိုလ်ဟိတ် ၃ (လောဘ၊ ဒေါသ၊ မောဟ) နှင့် ကုသိုလ်/အဗျာကတဟိတ် ၃ (အလောဘ၊ အဒေါသ၊ အမောဟ)။ စိတ် ၈၉ အလိုက် အဟေတုက ၁၈၊ ဧကဟေတုက ၂ (မောဟမူ)၊ ဒွိဟေတုက ၂၂၊ တိဟေတုက ၄၇ ဟု ခွဲသည်။" },
      { topic_title: "၃။ ကိစ္စသင်္ဂဟ (ကိစ္စ ၁၄ / ဌာန ၁၀)", explanation: "ပဋိသန္ဓေ (၁၉)၊ ဘဝင် (၁၉)၊ အာဝဇ္ဇန်း (၂)၊ ဒဿန-သဝန-ဃာယန-သာယန-ဖုသန (၁၀)၊ သမ္ပဋိစ္ဆိုင်း (၂)၊ သန္တီရဏ (၃)၊ ဝုဋ္ဌော (၁)၊ ဇော (၅၅)၊ တဒါရုံ (၁၁)၊ စုတိ (၁၉) ဟူ၍ ကိစ္စ ၁၄ ပါး၊ တည်ရာ ဌာန ၁၀ ပါး ရှိသည်။" },
      { topic_title: "၄။ ဒွါရသင်္ဂဟ (ဒွါရ ၆ ပါး)", explanation: "စက္ခု၊ သောတ၊ ဃာန၊ ဇိဝှါ၊ ကာယ (ပသာဒ ၅) နှင့် မနောဒွါရ (ဘဝင်စိတ်)။ ဧကဒွါရိကစိတ် ၃၆ ပါး၊ ပဉ္စဒွါရိက ၃ ပါး၊ ဆဒွါရိက ၃၁ ပါး၊ ဒွါရဝိမုတ် ၁၉ ပါး (မဟဂ္ဂုတ်ဝိပါက် ၉ ပါးသည် အခါခပ်သိမ်း ဒွါရဝိမုတ်) ဖြစ်သည်။" },
      { topic_title: "၅။ အာလမ္ဗဏ နှင့် ဝတ္ထုသင်္ဂဟ", explanation: "အာရုံ ၆ ပါး (ရူပါရုံမှ ဓမ္မာရုံ) နှင့် ဝတ္ထုရုပ် ၆ ပါး (ပသာဒ ၅ + ဟဒယဝတ္ထု ၁)။ ဒွေပဉ္စဝိညာဏ် ၁၀ သည် ပသာဒ ၅ ကို မှီ၍ ကျန်စိတ် ၇၅ ပါးသည် ဟဒယဝတ္ထုကို မှီသည်။ အရူပဝိပါက် ၄ ပါးသည် ဝတ္ထုမမှီပါ။" }
    ]
  },
  {
    chapter_number: "၄",
    myanmar_title: "ဝီထိပိုင်း",
    pali_title: "ဝီထိပရိစ္ဆေဒ",
    overview: "ဘဝင်အစဉ်မှ ထ၍ အာရုံကို သိသော စိတ်အစဉ် (ဝီထိ) ဖြစ်ပုံ၊ တဒါရမ္မဏနိယမ၊ ဇဝနနိယမ၊ ပုဂ္ဂိုလ် (၁၂) ယောက်နှင့် ဘုံအလိုက် စိတ်ဖြစ်ပုံတို့ကို ပြဆိုသည်။",
    topics: [
      { topic_title: "၁။ ပဉ္စဒွါရဝီထိ (၄) မျိုး", explanation: "ရုပ်တစ်ခု၏ အသက် စိတ်ခဏ ၁၇ ခုအတွင်း အာရုံအင်အားအလိုက် — အတိမဟန္တာရုံ (တဒါရုံဝါရ - ဇော ၇ + တဒါရုံ ၂)၊ မဟန္တာရုံ (ဇောဝါရ - ဇော ၇ ပြီး ဘဝင်ကျ)၊ ပရိတ္တာရုံ (ဝုဋ္ဌောဝါရ - ဝုဋ္ဌော ၂-၃ ကြိမ်)၊ အတိပရိတ္တာရုံ (မောဃဝါရ - ဘဝင်စလှုပ်ရုံသာ)။" },
      { topic_title: "၂။ မနောဒွါရဝီထိ နှင့် တဒါရမ္မဏနိယမ", explanation: "မနောဒွါရ၌ ဝိဘူတာရုံ (တဒါရုံ ၂ ကြိမ်ပါ) နှင့် အဝိဘူတာရုံ (ဇောပြီး ဘဝင်ကျ) ဖြစ်သည်။ တဒါရုံ ဖြစ်ရန် (၁) ကာမဇောဖြစ်ခြင်း၊ (၂) ကာမာရုံဖြစ်ခြင်း၊ (၃) ကာမသတ္တဝါဖြစ်ခြင်း ဟူသော အင်္ဂါ ၃ ပါး ပြည့်စုံရမည်။" },
      { topic_title: "၃။ အပ္ပနာဇောဝီထိ (ဈာန်နှင့် မဂ်/ဖိုလ်)", explanation: "မနောဒွါရာဝဇ္ဇန်းနောက် ပရိကမ္မ၊ ဥပစာရ၊ အနုလုံ၊ ဂေါတြဘူ (အရိယမဂ်၌ ဝေါဒါန်) ပြီးလျှင် အပ္ပနာဇော (ဈာန် သို့မဟုတ် မဂ်) ၁ ကြိမ် ဖြစ်သည်။ မဂ္ဂဝီထိ၌ မဂ် ၁ ကြိမ်နောက် ဖိုလ် ၂ ကြိမ် (ဉာဏ်နုံ့) သို့မဟုတ် ၃ ကြိမ် (ဉာဏ်ထက်) ဖြစ်သည်။" },
      { topic_title: "၄။ ပုဂ္ဂိုလ် (၁၂) ယောက် နှင့် ဘုံအလိုက် ဖြစ်ပုံ", explanation: "ပုထုဇဉ် ၄ ယောက် (ဒုဂ္ဂတိအဟိတ်၊ သုဂတိအဟိတ်၊ ဒွိဟိတ်၊ တိဟိတ်) နှင့် အရိယာ ၈ ယောက် (မဂ္ဂဋ္ဌာန် ၄ + ဖလဋ္ဌာန် ၄)။ သောတာပန်/သကဒါဂါမ်တို့၌ ဒိဋ္ဌိယှဉ် ၄ + ဝိစိကိစ္ဆာ ၁ ပယ်ပြီး၊ အနာဂါမ်၌ ဒေါသ ၂ ပါ ပယ်ပြီး၊ ရဟန္တာ၌ အကုသိုလ် ၁၂ လုံး ပယ်ပြီး ကြိယာဇောသာ ဖြစ်သည်။" }
    ]
  },
  {
    chapter_number: "၅",
    myanmar_title: "ဝီထိမုတ်ပိုင်း",
    pali_title: "ဝီထိမုတ္တပရိစ္ဆေဒ",
    overview: "ဝီထိမှ လွတ်သော ပဋိသန္ဓေ၊ ဘဝင်၊ စုတိစိတ် (၁၉) ပါး၊ ဘုံ (၃၁) ပါး၊ ကံ (၁၆) မျိုး၊ သေခြင်း (၄) မျိုးနှင့် ပဋိသန္ဓေစဉ်ဆက်ပုံတို့ကို ပြဆိုသည်။",
    topics: [
      { topic_title: "၁။ ဘုံ (၃၁) ပါး", explanation: "အပါယ် ၄ ဘုံ (ငရဲ၊ တိရစ္ဆာန်၊ ပြိတ္တာ၊ အသုရကာယ်)၊ ကာမသုဂတိ ၇ ဘုံ (လူ ၁ + နတ် ၆)၊ ရူပဗြဟ္မာ ၁၆ ဘုံ (ပထမဈာန် ၃၊ ဒုတိယ ၃၊ တတိယ ၃၊ စတုတ္ထ ၇ — ဝေဟပ္ဖိုလ်၊ အသညသတ်၊ သုဒ္ဓါဝါသ ၅)၊ အရူပ ၄ ဘုံ (အာကာသာနဉ္စာယတန စသည်)။" },
      { topic_title: "၂။ ပဋိသန္ဓေ (၄) မျိုး နှင့် ယောနိ/ဂတိ", explanation: "အပါယပဋိသန္ဓေ (၁)၊ ကာမသုဂတိပဋိသန္ဓေ (၉ — ဥပေက္ခာသန္တီရဏ ၁ + မဟာဝိပါက် ၈)၊ ရူပါဝစရပဋိသန္ဓေ (၅)၊ အရူပါဝစရပဋိသန္ဓေ (၄) — ပေါင်း ၁၉ ပါး။ ယောနိ ၄ မျိုး (အဏ္ဍဇ၊ ဇလာဗုဇ၊ သံသေဒဇ၊ ဥပပါတိက) နှင့် ဂတိ ၅ ပါး ရှိသည်။" },
      { topic_title: "၃။ ကံ (၁၆) မျိုး (စတုက္က ၄ စု)", explanation: "ကိစ္စစတုက္က (ဇနက၊ ဥပတ္ထမ္ဘက၊ ဥပပီဠက၊ ဥပဃာတက)၊ ပါကဒါနပရိယာယစတုက္က (ဂရုက၊ အာသန္န၊ အာစိဏ္ဏ၊ ကဋတ္တာ)၊ ပါကကာလစတုက္က (ဒိဋ္ဌဓမ္မ၊ ဥပပဇ္ဇ၊ အပရာပရိယ၊ အဟောသိကံ)၊ ပါကဌာနစတုက္က (အကုသိုလ်၊ ကာမ၊ ရူပ၊ အရူပကုသိုလ်)။" },
      { topic_title: "၄။ သေခြင်း (၄) မျိုး နှင့် မရဏာသန္နအာရုံ (၃) ပါး", explanation: "မရဏုပ္ပတ္တိ ၄ မျိုး — အာယုက္ခယ (သက်တမ်းကုန်)၊ ကမ္မက္ခယ (ကံကုန်)၊ ဥဘယက္ခယ (နှစ်မျိုးကုန်)၊ ဥပစ္ဆေဒက (ကံဖြတ်တောက်)။ သေခါနီး၌ ကမ္မ၊ ကမ္မနိမိတ်၊ ဂတိနိမိတ် ၃ မျိုးအနက် တစ်ခုခု ထင်လာ၍ စုတိပြီး ပဋိသန္ဓေသစ် ဆက်သည်။" }
    ]
  },
  {
    chapter_number: "၆",
    myanmar_title: "ရုပ်ပိုင်း",
    pali_title: "ရူပပရိစ္ဆေဒ",
    overview: "ဖောက်ပြန်ပျက်စီးတတ်သော ရုပ် (၂၈) ပါး၊ ရုပ်ဖြစ်ကြောင်း (၄) ပါး၊ ရုပ်ကလာပ် (၂၁) ပါး၊ ဘုံအလိုက် ရုပ်ဖြစ်ပုံနှင့် အသင်္ခတ နိဗ္ဗာန်တို့ကို ပြဆိုသည်။",
    topics: [
      { topic_title: "၁။ ရုပ် (၂၈) ပါး — မဟာဘုတ် ၄ + ဥပါဒါရုပ် ၂၄", explanation: "မဟာဘုတ် ၄ (ပထဝီ၊ အာပေါ၊ တေဇော၊ ဝါယော) နှင့် ဥပါဒါရုပ် ၂၄ (ပသာဒ ၅၊ ဂေါစရ ၄၊ ဘာဝ ၂၊ ဟဒယ ၁၊ ဇီဝိတ ၁၊ အာဟာရ ၁၊ ပရိစ္ဆေဒ ၁၊ ဝိညတ် ၂၊ ဝိကာရ ၃၊ လက္ခဏ ၄)။ နိပ္ဖန္နရုပ် ၁၈ + အနိပ္ဖန္နရုပ် ၁၀၊ ဩဠာရိက ၁၂ + သုခုမ ၁၆ ဟု ခွဲသည်။" },
      { topic_title: "၂။ ရုပ်ဖြစ်ကြောင်း (၄) ပါး", explanation: "၁။ ကံ (ကမ္မဇရုပ် ၁၈ — ပသာဒ ၅၊ ဘာဝ ၂၊ ဟဒယ၊ ဇီဝိတ စသည်)၊ ၂။ စိတ် (စိတ္တဇရုပ် ၁၅ — ဝိညတ် ၂ စသည်)၊ ၃။ ဥတု / တေဇော (ဥတုဇရုပ် ၁၃ — သဒ္ဒါ စသည်)၊ ၄။ အာဟာရ / ဩဇာ (အာဟာရဇရုပ် ၁၂)။" },
      { topic_title: "၃။ ရုပ်ကလာပ် (၂၁) ပါး", explanation: "အဝိနိဗ္ဘောဂရုပ် ၈ ပါး (သုဒ္ဓဋ္ဌကကလာပ်) ကို အခြေခံ၍ ကမ္မဇကလာပ် ၉ စည်း၊ စိတ္တဇကလာပ် ၆ စည်း၊ ဥတုဇကလာပ် ၄ စည်း၊ အာဟာရဇကလာပ် ၂ စည်း = စုစုပေါင်း ၂၁ စည်း ရှိသည်။" },
      { topic_title: "၄။ နိဗ္ဗာန် (အသင်္ခတဓာတ်)", explanation: "တဏှာကိလေသာတို့မှ ထွက်မြောက်ရာ၊ အကြောင်းတရားတို့ မပြုပြင်အပ်သော (အသင်္ခတ) ပရမတ္ထတရား။ သဘာဝအားဖြင့် တစ်ပါးတည်းဖြစ်သော်လည်း ဥပါဒိအကြွင်းအလိုက် သဥပါဒိသေသနိဗ္ဗာန် နှင့် အနုပါဒိသေသနိဗ္ဗာန် ဟု ၂ မျိုး ခေါ်သည်။" }
    ]
  },
  {
    chapter_number: "၇",
    myanmar_title: "သမုစ္စည်းပိုင်း",
    pali_title: "သမုစ္စယပရိစ္ဆေဒ",
    overview: "ပရမတ္ထတရားတို့ကို အကုသိုလ်သင်္ဂဟ၊ မိဿကသင်္ဂဟ၊ ဗောဓိပက္ခိယသင်္ဂဟ၊ သဗ္ဗသင်္ဂဟ ဟူ၍ အစုလိုက် စုပေါင်းပြဆိုသော အပိုင်းဖြစ်သည်။",
    topics: [
      { topic_title: "၁။ အကုသိုလ်သင်္ဂဟ (၉ စု)", explanation: "အာသဝ ၄၊ ဩဃ ၄၊ ယောဂ ၄ (ကာမ၊ ဘဝ၊ ဒိဋ္ဌိ၊ အဝိဇ္ဇာ)၊ ဂန္ထ ၄၊ ဥပါဒါန် ၄၊ နီဝရဏ ၆ (ကာမစ္ဆန္ဒ၊ ဗျာပါဒ၊ ထိနမိဒ္ဓ၊ ဥဒ္ဓစ္စကုက္ကုစ္စ၊ ဝိစိကိစ္ဆာ၊ အဝိဇ္ဇာ)၊ အနုသယ ၇၊ သံယောဇဉ် ၁၀၊ ကိလေသာ ၁၀ တို့ ဖြစ်သည်။" },
      { topic_title: "၂။ မိဿကသင်္ဂဟ (၇ စု)", explanation: "ကုသိုလ်၊ အကုသိုလ်၊ အဗျာကတ ရောနှောသော တရားစု — ဟိတ် ၆ ပါး၊ ဈာနင်္ဂ ၇ ပါး၊ မဂ္ဂင်္ဂ ၁၂ ပါး (သမ္မာ ၈ + မိစ္ဆာ ၄)၊ ဣန္ဒြေ ၂၂ ပါး၊ ဗလ ၉ ပါး၊ အဓိပတိ ၄ ပါး (ဆန္ဒ၊ ဝီရိယ၊ စိတ္တ၊ ဝီမံသ)၊ အာဟာရ ၄ ပါး။" },
      { topic_title: "၃။ ဗောဓိပက္ခိယသင်္ဂဟ (၃၇) ပါး", explanation: "မဂ်ဉာဏ်၏ အသင်းအပင်း တရား ၃၇ ပါး — သတိပဋ္ဌာန် ၄၊ သမ္မပ္ပဓာန် ၄၊ ဣဒ္ဓိပါဒ် ၄၊ ဣန္ဒြေ ၅၊ ဗိုလ် ၅၊ ဗောဇ္ဈင် ၇၊ အရိယမဂ္ဂင် ၈ ပါး။" },
      { topic_title: "၄။ သဗ္ဗသင်္ဂဟ (ခန္ဓာ ၅၊ အာယတန ၁၂၊ ဓာတ် ၁၈၊ သစ္စာ ၄)", explanation: "ခန္ဓာ ၅ ပါး (ရူပ၊ ဝေဒနာ၊ သညာ၊ သင်္ခါရ၊ ဝိညာဏက္ခန္ဓာ)၊ အာယတန ၁၂ ပါး (အဇ္ဈတ္တိက ၆ + ဗာဟိရ ၆)၊ ဓာတ် ၁၈ ပါး (ဝတ္ထု ၅ + အာရုံ ၅ + ဝိညာဏ် ၅ + မနောဓာတ် + ဓမ္မဓာတ် + မနောဝိညာဏဓာတ်)၊ အရိယသစ္စာ ၄ ပါး။" }
    ]
  },
  {
    chapter_number: "၈",
    myanmar_title: "ပစ္စည်းပိုင်း",
    pali_title: "ပစ္စယပရိစ္ဆေဒ",
    overview: "အကြောင်းအကျိုး ဆက်စပ်ပုံ ပဋိစ္စသမုပ္ပါဒ် (၁၂) ပါး၊ ပဋ္ဌာန်းပစ္စည်း (၂၄) ပါး နှင့် ပညတ်တရားတို့ကို ပြဆိုသော အပိုင်းဖြစ်သည်။",
    topics: [
      { topic_title: "၁။ ပဋိစ္စသမုပ္ပါဒ် (၁၂) ပါး နှင့် ဝဋ် (၃) ပါး", explanation: "အဝိဇ္ဇာမှ ဇရာမရဏအထိ အင်္ဂါ ၁၂ ပါး (အတိတ်အကြောင်း ၂၊ ပစ္စုပ္ပန်အကျိုး ၅၊ ပစ္စုပ္ပန်အကြောင်း ၃၊ အနာဂတ်အကျိုး ၂) နှင့် ကိလေသဝဋ် (၃)၊ ကမ္မဝဋ် (၂)၊ ဝိပါကဝဋ် (၇) ဟူသော ဝဋ် ၃ ပါး။" },
      { topic_title: "၂။ ပဋ္ဌာန်းပစ္စည်း (၂၄) ပါး", explanation: "ဟေတု၊ အာရမ္မဏ၊ အဓိပတိ၊ အနန္တရ၊ သမနန္တရ၊ သဟဇာတ၊ အညမည၊ နိဿယ၊ ဥပနိဿယ၊ ပုရေဇာတ၊ ပစ္ဆာဇာတ၊ အာသေဝန၊ ကမ္မ၊ ဝိပါက၊ အာဟာရ၊ ဣန္ဒြိယ၊ ဈာန၊ မဂ္ဂ၊ သမ္ပယုတ္တ၊ ဝိပ္ပယုတ္တ၊ အတ္ထိ၊ နတ္ထိ၊ ဝိဂတ၊ အဝိဂတ — ချုံ့လျှင် အာရမ္မဏ၊ ဥပနိဿယ၊ ကမ္မ၊ အတ္ထိ ၄ မျိုး။" },
      { topic_title: "၃။ ပညတ် (အတ္ထပညတ် နှင့် သဒ္ဒပညတ်)", explanation: "ပရမတ္ထတရားတို့၏ အမည်နာမနှင့် သဏ္ဌာန်အဖြစ် သတ်မှတ်ခေါ်ဝေါ်အပ်သော ပညတ် — အနက်အဓိပ္ပာယ်အားဖြင့် သိအပ်သော အတ္ထပညတ် (သဏ္ဌာန်၊ သမူဟ၊ သတ္တဝါ စသည်) နှင့် အသံနာမည်အားဖြင့် ခေါ်ဆိုသော သဒ္ဒပညတ် ၂ မျိုး ရှိသည်။" }
    ]
  },
  {
    chapter_number: "၉",
    myanmar_title: "ကမ္မဋ္ဌာန်းပိုင်း",
    pali_title: "ကမ္မဋ္ဌာနပရိစ္ဆေဒ",
    overview: "သမထကမ္မဋ္ဌာန်း (၄၀) ပါး၊ စရိုက် (၆) ပါး၊ ဝိသုဒ္ဓိ (၇) ပါး၊ ဝိပဿနာဉာဏ် (၁၀/၁၆) ပါးနှင့် မဂ်ဖိုလ်နိဗ္ဗာန်သို့ ရောက်ကြောင်း ကျင့်စဉ်ကို ပြဆိုသည်။",
    topics: [
      { topic_title: "၁။ သမထကမ္မဋ္ဌာန်း (၄၀) ပါး နှင့် စရိုက် (၆) ပါး", explanation: "ကသိုဏ်း ၁၀၊ အသုဘ ၁၀၊ အနုဿတိ ၁၀၊ ဗြဟ္မဝိဟာရ ၄၊ အရူပ ၄၊ အာဟာရေပဋိကူလ ၁၊ စတုဓာတုဝဝတ္ထာန် ၁ = ၄၀ ပါး။ ပုဂ္ဂိုလ်တို့၏ ရာဂ၊ ဒေါသ၊ မောဟ၊ သဒ္ဓါ၊ ဗုဒ္ဓိ၊ ဝိတက် စရိုက် ၆ ပါးနှင့် လျော်ညီစွာ ရွေးချယ်ကျင့်ရသည်။" },
      { topic_title: "၂။ နိမိတ် (၃) ပါး နှင့် ဘာဝနာ (၃) ပါး", explanation: "ပရိကမ္မဘာဝနာ (ပရိကမ္မနိမိတ်)၊ ဥပစာရဘာဝနာ (ဥဂ္ဂဟနိမိတ်/ပဋိဘာဂနိမိတ်)၊ အပ္ပနာဘာဝနာ (ပဋိဘာဂနိမိတ်၌ ဈာန်ဝင်စားခြင်း) ဟူ၍ သမထအဆင့် ၃ ဆင့် ရှိသည်။" },
      { topic_title: "၃။ ဝိသုဒ္ဓိ (၇) ပါး", explanation: "၁။ သီလဝိသုဒ္ဓိ၊ ၂။ စိတ္တဝိသုဒ္ဓိ၊ ၃။ ဒိဋ္ဌိဝိသုဒ္ဓိ၊ ၄။ ကင်္ခါဝိတရဏဝိသုဒ္ဓိ၊ ၅။ မဂ္ဂါမဂ္ဂဉာဏဒဿနဝိသုဒ္ဓိ၊ ၆။ ပဋိပဒါဉာဏဒဿနဝိသုဒ္ဓိ၊ ၇။ ဉာဏဒဿနဝိသုဒ္ဓိ။" },
      { topic_title: "၄။ ဝိပဿနာဉာဏ် (၁၀/၁၆) ပါး၊ အနုပဿနာ ၃ နှင့် ဝိမောက္ခ ၃", explanation: "သမ္မသနဉာဏ်မှ အနုလောမဉာဏ်အထိ ဝိပဿနာဉာဏ် ၁၀ ပါး (အပြည့်အစုံ ၁၆ ဉာဏ်)။ အနိစ္စ-ဒုက္ခ-အနတ္တ အနုပဿနာ ၃ ပါးကို ရှု၍ အနိမိတ္တ၊ အပ္ပဏိဟိတ၊ သုညတ ဝိမောက္ခ ၃ ပါးဖြင့် မဂ်ဖိုလ်နိဗ္ဗာန်သို့ ဆိုက်ရောက်သည်။" }
    ]
  }
];

// ၂။ GitHub ပေါ်ရှိ JSON ဖိုင် URL လိပ်စာ (သင်တင်ထားသော ဖိုင်အမည်အတိုင်း ထားပါ)
const SANGAHA_JSON_URL = "./abhidhammattha_sangaha_chapters.json";

let LIVE_SANGAHA_DATA = [...SANGAHA_DATA];
let isJsonLoaded = false;
let expChapIdx = 0;

// ၃။ URL မှ JSON ဖိုင်ကို အလိုအလျောက် လှမ်းယူခြင်း
fetch(SANGAHA_JSON_URL)
  .then(res => {
    if (!res.ok) throw new Error("JSON ဖိုင် ရှာမတွေ့ပါ");
    return res.json();
  })
  .then(data => {
    if (data && Array.isArray(data.chapters)) {
      LIVE_SANGAHA_DATA = data.chapters;
      isJsonLoaded = true;
      if (typeof tab !== "undefined" && tab === "exp") {
        render(); // ရှင်းလင်းချက် စာမျက်နှာ ဖွင့်ထားပါက ချက်ချင်း အသစ်ပြောင်းပြမည်
      }
    }
  })
  .catch(() => {
    console.log("Using offline fallback data");
  });

function setExpChap(val) {
  expChapIdx = Number(val);
  render();
}

function renderSangahaBox() {
  const chap = LIVE_SANGAHA_DATA[expChapIdx] || LIVE_SANGAHA_DATA[0];
  
  let opts = LIVE_SANGAHA_DATA.map((c, i) => 
    `<option value="${i}" ${i === expChapIdx ? "selected" : ""}>အခန်း (${c.chapter_number}) - ${c.myanmar_title} (${c.pali_title})</option>`
  ).join("");

  let topics = (chap.topics || []).map(t => `
    <details class="ce-group">
      <summary style="padding:4px 2px; font-size:0.92rem;">${t.topic_title}</summary>
      <div class="note" style="color:var(--ink); font-size:0.9rem; white-space:pre-line; padding-top:6px; border-top:1px dashed var(--ln);">${t.explanation}</div>
    </details>
  `).join("");

  return `
    <div class="box">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <span class="note" style="margin:0;">သင်္ဂြိုဟ် (၉) ပိုင်း ရှင်းလင်းချက်</span>
        <span class="bdg" style="font-size:0.72rem;">${isJsonLoaded ? "Online" : "Offline Data"}</span>
      </div>
      <select class="fm" onchange="setExpChap(this.value)">${opts}</select>
      <div class="citta-main-group" style="margin-top:10px;">
        <div class="citta-main-title" style="color:var(--gold);">
          <span>${chap.myanmar_title}</span>
          <span class="bdg">${chap.pali_title}</span>
        </div>
        <p class="sub" style="margin:0 0 10px 0; color:var(--ink);">
          <strong>အနှစ်ချုပ်-</strong> ${chap.overview}
        </p>
        ${topics}
      </div>
    </div>
  `;
}
