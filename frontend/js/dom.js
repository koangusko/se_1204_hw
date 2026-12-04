// 跳脫 HTML 特殊字元：所有來自 API 或使用者輸入的文字，放進 innerHTML 前都要經過這裡（防 XSS）
const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

export function formatPrice(n) {
  return `NT$ ${Number(n).toLocaleString("zh-TW")}`;
}

// 在指定區塊顯示操作結果，取代原本會卡住畫面的 alert()
export function flash(el, message, type = "ok") {
  if (!el) return;
  el.textContent = message;
  el.className = `flash flash-${type}`;
  clearTimeout(el._timer);
  el._timer = setTimeout(() => {
    el.textContent = "";
    el.className = "flash";
  }, 4000);
}
