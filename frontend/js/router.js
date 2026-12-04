// 簡易 SPA Router：攔截站內連結、用 History API 換網址，只重新渲染 <main> 的內容
const routes = new Map();
let currentCleanup = null;
let renderId = 0;

export function defineRoute(path, { title, render }) {
  routes.set(path, { title, render });
}

export function navigate(url, { replace = false } = {}) {
  const target = new URL(url, location.origin);
  if (target.pathname + target.search === location.pathname + location.search) return;
  if (replace) history.replaceState(null, "", target);
  else history.pushState(null, "", target);
  renderRoute();
}

export async function renderRoute() {
  const view = document.getElementById("view");
  const route = routes.get(location.pathname) ?? routes.get("/");

  // 離開上一個畫面時，讓它清除自己註冊的事件
  if (typeof currentCleanup === "function") currentCleanup();
  currentCleanup = null;

  document.title = `${route.title} | Aero 產品平台`;
  document.querySelectorAll("[data-route]").forEach((a) => {
    const active = a.dataset.route === location.pathname;
    a.classList.toggle("active", active);
    if (active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });

  // 快速連續切換時，較早的畫面可能晚一點才拿到 API 資料；
  // 用 alive() 讓畫面在 await 之後確認自己仍是目前畫面，避免舊資料蓋掉新畫面
  const id = ++renderId;
  const ctx = { alive: () => id === renderId };
  const cleanup = await route.render(view, new URLSearchParams(location.search), ctx);
  if (ctx.alive()) currentCleanup = cleanup;
  else if (typeof cleanup === "function") cleanup();
}

export function startRouter() {
  // 攔截所有 data-link 連結（包含之後動態產生的），改由前端切換畫面
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-link]");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || link.target === "_blank") return;
    event.preventDefault();
    navigate(link.getAttribute("href"));
  });
  // 瀏覽器上一頁／下一頁
  window.addEventListener("popstate", renderRoute);
  renderRoute();
}
