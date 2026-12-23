// ===== မေးခွန်းဟောင်း: သိမ်းဆည်းခြင်းနှင့် လေ့လာမှုပြီးစီးမှု =====
const PAST_TRACK_KEY = "abhi-past-question-track-v1";
let PAST_TRACK = {};
try { PAST_TRACK = JSON.parse(localStorage.getItem(PAST_TRACK_KEY) || "{}") || {}; } catch (_) { PAST_TRACK = {}; }
function pastQuestionKey(item) {
  return [item.level || "", item.sec || "", item.year || "", item.q || ""].join("::");
}
function savePastTrack() {
  try { localStorage.setItem(PAST_TRACK_KEY, JSON.stringify(PAST_TRACK)); } catch (_) {}
}
function refreshPastList() {
  const el = document.getElementById("pastList");
  if (el) el.innerHTML = renderPastListHtml();
  const summary = document.querySelector(".past-progress-box .row2 .sub");
  if (summary) {
    const saved = Object.values(PAST_TRACK).filter(x => x && x.saved).length;
    const done = Object.values(PAST_TRACK).filter(x => x && x.done).length;
    summary.textContent = `${toMyanmarDigits(done)} ပုဒ် ပြီး · ${toMyanmarDigits(saved)} ပုဒ် သိမ်း`;
  }
}
document.addEventListener("click", function (e) {
  const saveBtn = e.target.closest && e.target.closest("[data-past-save]");
  if (saveBtn) {
    const key = decodeURIComponent(saveBtn.getAttribute("data-past-save") || "");
    PAST_TRACK[key] = PAST_TRACK[key] || {};
    PAST_TRACK[key].saved = !PAST_TRACK[key].saved;
    if (!PAST_TRACK[key].saved && !PAST_TRACK[key].done) delete PAST_TRACK[key];
    savePastTrack(); refreshPastList(); return;
  }
  const doneBtn = e.target.closest && e.target.closest("[data-past-done]");
  if (doneBtn) {
    const key = decodeURIComponent(doneBtn.getAttribute("data-past-done") || "");
    PAST_TRACK[key] = PAST_TRACK[key] || {};
    PAST_TRACK[key].done = !PAST_TRACK[key].done;
    if (!PAST_TRACK[key].saved && !PAST_TRACK[key].done) delete PAST_TRACK[key];
    savePastTrack(); refreshPastList(); return;
  }
  if (e.target.closest && e.target.closest("[data-past-saved-toggle]")) {
    PAST_STATE.savedOnly = !PAST_STATE.savedOnly;
    const root = document.getElementById("app");
    if (root && typeof render === "function") render();
    return;
  }
  if (e.target.closest && e.target.closest("[data-past-reset]")) {
    if (!window.confirm("မေးခွန်းဟောင်း လေ့လာမှုမှတ်တမ်းအားလုံးကို ရှင်းမလား။")) return;
    PAST_TRACK = {}; savePastTrack();
    if (typeof render === "function") render();
  }
});
