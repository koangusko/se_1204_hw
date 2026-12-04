import { store, setSession } from "./store.js";

// 所有 API 呼叫都經過這裡：自動帶上登入 token、統一處理錯誤訊息
export async function api(path, { method = "GET", body } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (store.session?.token) headers.Authorization = `Bearer ${store.session.token}`;

  const res = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    // token 過期或無效：清除登入狀態，讓畫面回到未登入
    if (res.status === 401 && store.session) setSession(null);
    throw new Error(describeError(res.status, data));
  }
  return data;
}

function describeError(status, data) {
  const detail = data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    // FastAPI 422 驗證錯誤：列出欄位名稱
    return "資料格式錯誤：" + detail.map((d) => d.loc?.slice(-1)[0] ?? "欄位").join("、");
  }
  return `伺服器錯誤（${status}）`;
}
