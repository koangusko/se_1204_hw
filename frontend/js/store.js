// 前端共用狀態：切換畫面時不會遺失（MPA 版每次換頁都會整頁重載、狀態歸零）
const SESSION_KEY = "aero_session";
const DRAFT_KEY = "aero_draft";

function readJSON(storage, key, fallback) {
  try {
    return JSON.parse(storage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

const listeners = new Set();

export const store = {
  // 登入資訊（含 token）存在 localStorage，重新整理後仍保持登入
  session: readJSON(localStorage, SESSION_KEY, null),
  // 詢價暫存清單存在 sessionStorage：切換頁面、重新整理都還在，關閉分頁才清空
  draft: readJSON(sessionStorage, DRAFT_KEY, []),
  // 產品篩選條件只放記憶體：切換到其他畫面再回來時保留
  filters: { category: "全部", keyword: "" },
};

export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit(what) {
  listeners.forEach((fn) => fn(what));
}

export function setSession(session) {
  store.session = session;
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(SESSION_KEY);
  emit("session");
}

export function isAdmin() {
  return store.session?.role === "admin";
}

function saveDraft() {
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(store.draft));
  emit("draft");
}

export function addToDraft(product) {
  const found = store.draft.find((item) => item.id === product.id);
  if (found) found.qty += 1;
  else store.draft.push({ id: product.id, name: product.name, price: product.price, qty: 1 });
  saveDraft();
}

export function removeFromDraft(id) {
  store.draft = store.draft.filter((item) => item.id !== id);
  saveDraft();
}
