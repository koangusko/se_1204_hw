import { api } from "./api.js";
import { esc } from "./dom.js";
import { defineRoute, renderRoute, startRouter } from "./router.js";
import { onChange, setSession, store } from "./store.js";
import { renderProducts } from "./views/products.js";
import { renderInquiry } from "./views/inquiry.js";
import { renderAdmin } from "./views/admin.js";

defineRoute("/", { title: "產品展示", render: renderProducts });
defineRoute("/inquiry", { title: "客戶詢價", render: renderInquiry });
defineRoute("/admin", { title: "後台管理", render: renderAdmin });

function renderUserPanel() {
  const panel = document.getElementById("user-panel");
  const user = store.session;

  if (user) {
    panel.innerHTML = `
      <span class="user-name">${esc(user.display_name)}</span>
      <span class="role-tag">${user.role === "admin" ? "管理員" : "客戶"}</span>
      <button type="button" class="btn btn-ghost" id="btn-logout">登出</button>
    `;
    panel.querySelector("#btn-logout").addEventListener("click", () => setSession(null));
    return;
  }

  panel.innerHTML = `
    <form id="login-form" class="login-form">
      <input name="username" placeholder="帳號" autocomplete="username" required aria-label="帳號" />
      <input name="password" type="password" placeholder="密碼" autocomplete="current-password" required aria-label="密碼" />
      <button type="submit" class="btn">登入</button>
      <span id="login-msg" class="login-msg" role="status"></span>
    </form>
  `;
  const form = panel.querySelector("#login-form");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const msg = panel.querySelector("#login-msg");
    msg.textContent = "登入中...";
    try {
      // 修正：欄位名稱與後端 LoginRequest 一致（username / password），原本誤寫為 account 導致 422
      const session = await api("/api/auth/login", {
        method: "POST",
        body: { username: form.username.value.trim(), password: form.password.value },
      });
      setSession(session);
    } catch (err) {
      msg.textContent = err.message;
    }
  });
}

async function verifySession() {
  if (!store.session?.token) return;
  try {
    await api("/api/auth/me");
  } catch {
    // api() 遇到 401 會自動清除登入狀態
  }
}

async function showDbMode() {
  try {
    const health = await api("/api/health");
    document.getElementById("db-mode").textContent =
      health.database_mode === "postgresql" ? "資料庫：PostgreSQL（Neon）" : "資料庫：記憶體暫存模式";
  } catch {
    document.getElementById("db-mode").textContent = "API 無法連線";
  }
}

// 登入／登出時：更新 User Panel，並重新渲染目前畫面（權限可能改變）
onChange((what) => {
  if (what === "session") {
    renderUserPanel();
    renderRoute();
  }
});

renderUserPanel();
verifySession();
showDbMode();
startRouter();
