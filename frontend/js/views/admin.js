import { api } from "../api.js";
import { esc, flash, formatPrice } from "../dom.js";
import { isAdmin, store } from "../store.js";

const STATUSES = ["待處理", "報價中", "已回覆", "已結案"];

export async function renderAdmin(view, _params, ctx) {
  if (!isAdmin()) {
    view.innerHTML = `
      <section class="page-head">
        <p class="eyebrow">共用 · 後台管理</p>
        <h1>需要管理員權限</h1>
      </section>
      <section class="panel">
        <p>${store.session ? "目前登入的帳號沒有管理權限。" : "請先在右上角登入管理員帳號。"}</p>
        <p class="muted small">後台的修改定價、上下架與回覆詢價都需要管理員身分，後端 API 也會檢查。</p>
      </section>`;
    return;
  }

  view.innerHTML = `
    <section class="page-head">
      <p class="eyebrow">共用 · 後台管理</p>
      <h1>商品與詢價單管理</h1>
    </section>

    <section class="panel">
      <div class="panel-head">
        <h2>商品定價與上下架</h2>
        <span id="product-flash" class="flash" role="status"></span>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>編號</th><th>產品名稱</th><th>分類</th><th>狀態</th><th>定價 (NT$)</th><th>操作</th></tr></thead>
          <tbody id="admin-products"><tr><td colspan="6" class="muted">載入中...</td></tr></tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <div class="panel-head">
        <h2>客戶詢價單</h2>
        <span id="inquiry-flash" class="flash" role="status"></span>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>單號</th><th>客戶 / 單位</th><th>產品 / 數量</th><th>預估總金額</th><th>狀態</th><th>回覆內容</th><th></th></tr></thead>
          <tbody id="admin-inquiries"><tr><td colspan="7" class="muted">載入中...</td></tr></tbody>
        </table>
      </div>
    </section>
  `;

  const productBody = view.querySelector("#admin-products");
  const inquiryBody = view.querySelector("#admin-inquiries");
  const productFlash = view.querySelector("#product-flash");
  const inquiryFlash = view.querySelector("#inquiry-flash");

  async function loadProducts() {
    try {
      const products = await api("/api/products?active_only=false");
      if (!ctx.alive()) return;
      productBody.innerHTML = products
        .map(
          (p) => `
          <tr data-id="${esc(p.id)}">
            <td>${esc(p.id)}</td>
            <td>${esc(p.name)}</td>
            <td>${esc(p.category)}</td>
            <td>${p.is_active ? '<span class="badge-on">上架中</span>' : '<span class="badge-off">已下架</span>'}</td>
            <td><input type="number" class="price-input" min="0" step="1" value="${esc(p.price)}" aria-label="${esc(p.name)} 定價" /></td>
            <td class="nowrap">
              <button type="button" class="btn btn-small" data-action="price">更新定價</button>
              <button type="button" class="btn btn-small btn-ghost" data-action="toggle" data-next="${!p.is_active}">
                ${p.is_active ? "設為下架" : "重新上架"}
              </button>
            </td>
          </tr>`
        )
        .join("");
    } catch (err) {
      if (ctx.alive()) productBody.innerHTML = `<tr><td colspan="6" class="error">${esc(err.message)}</td></tr>`;
    }
  }

  async function loadInquiries() {
    try {
      const rows = await api("/api/inquiries");
      if (!ctx.alive()) return;
      inquiryBody.innerHTML = rows.length
        ? rows
            .map(
              (r) => `
            <tr data-id="${esc(r.id)}">
              <td>#${esc(r.id)}<br /><span class="muted small nowrap">${esc(r.created_at)}</span></td>
              <td>${esc(r.customer_name)}<br /><span class="muted">${esc(r.company)}</span><br /><span class="muted">${esc(r.email)}</span></td>
              <td>${esc(r.product_name)}<br />數量：${esc(r.quantity)}${r.notes ? `<br /><span class="muted">備註：${esc(r.notes)}</span>` : ""}</td>
              <td>${formatPrice(r.estimated_total)}</td>
              <td>
                <select class="status-select" aria-label="詢價單 ${esc(r.id)} 狀態">
                  ${STATUSES.map((s) => `<option value="${s}" ${s === r.status ? "selected" : ""}>${s}</option>`).join("")}
                </select>
              </td>
              <td><textarea class="reply-input" rows="2" maxlength="2000" aria-label="詢價單 ${esc(r.id)} 回覆">${esc(r.admin_reply)}</textarea></td>
              <td><button type="button" class="btn btn-small" data-action="reply">儲存回覆</button></td>
            </tr>`
            )
            .join("")
        : '<tr><td colspan="7" class="muted">目前沒有詢價單。</td></tr>';
    } catch (err) {
      if (ctx.alive()) inquiryBody.innerHTML = `<tr><td colspan="7" class="error">${esc(err.message)}</td></tr>`;
    }
  }

  productBody.addEventListener("click", async (event) => {
    const btn = event.target.closest("button[data-action]");
    if (!btn) return;
    const row = btn.closest("tr");
    const id = row.dataset.id;
    btn.disabled = true;
    try {
      if (btn.dataset.action === "price") {
        const price = Number.parseInt(row.querySelector(".price-input").value, 10);
        if (!Number.isFinite(price) || price < 0) throw new Error("定價必須是 0 以上的整數");
        await api(`/api/products/${encodeURIComponent(id)}`, { method: "PATCH", body: { price } });
        flash(productFlash, `已更新 ${id} 定價為 ${formatPrice(price)}`);
      } else {
        const next = btn.dataset.next === "true";
        await api(`/api/products/${encodeURIComponent(id)}`, { method: "PATCH", body: { is_active: next } });
        flash(productFlash, `已將 ${id} ${next ? "重新上架" : "下架"}`);
      }
      await loadProducts();
    } catch (err) {
      flash(productFlash, err.message, "error");
      btn.disabled = false;
    }
  });

  inquiryBody.addEventListener("click", async (event) => {
    const btn = event.target.closest("button[data-action='reply']");
    if (!btn) return;
    const row = btn.closest("tr");
    btn.disabled = true;
    try {
      await api(`/api/inquiries/${row.dataset.id}`, {
        method: "PATCH",
        body: {
          status: row.querySelector(".status-select").value,
          admin_reply: row.querySelector(".reply-input").value.trim(),
        },
      });
      flash(inquiryFlash, `已更新詢價單 #${row.dataset.id}`);
      await loadInquiries();
    } catch (err) {
      flash(inquiryFlash, err.message, "error");
      btn.disabled = false;
    }
  });

  await Promise.all([loadProducts(), loadInquiries()]);
}
