import { api } from "../api.js";
import { esc, formatPrice } from "../dom.js";

const SHIPPING_FEE = 150; // 與後端 inquiry_service.SHIPPING_FEE 相同；前端只做即時試算，送出後以後端計算為準

export async function renderInquiry(view, params, ctx) {
  view.innerHTML = `
    <section class="page-head">
      <p class="eyebrow">Merry · 客戶詢價</p>
      <h1>產品詢價單與數量試算</h1>
    </section>

    <section class="panel">
      <form id="inquiry-form" class="form-grid" novalidate>
        <label class="field"><span>聯絡人姓名</span>
          <input id="customer-name" name="customer_name" required maxlength="100" placeholder="例如：王大明" /></label>
        <label class="field"><span>公司 / 學校單位</span>
          <input id="company" name="company" required maxlength="120" placeholder="例如：暨大資工系" /></label>
        <label class="field"><span>聯絡 Email</span>
          <input id="email" name="email" type="email" required maxlength="120" placeholder="name@example.com" /></label>
        <label class="field"><span>詢價產品</span>
          <select id="product-select" name="product_id" required><option>載入中...</option></select></label>
        <label class="field"><span>採購數量</span>
          <input id="quantity" name="quantity" type="number" min="1" max="10000" step="1" value="2" required /></label>
        <label class="field span-2"><span>備註需求</span>
          <textarea id="notes" name="notes" rows="3" maxlength="1000" placeholder="例如：交期需求、開立統編..."></textarea></label>

        <div class="estimate span-2" aria-live="polite">
          <div>單價：<span id="unit-price">-</span> x <span id="qty-echo">-</span></div>
          <div>固定物流處理費：${formatPrice(SHIPPING_FEE)}</div>
          <div class="estimate-total">預估總金額（含運）：<strong id="estimated-total">-</strong></div>
        </div>

        <div class="span-2 form-actions">
          <button type="submit" class="btn">送出詢價單</button>
          <span id="form-message" class="flash" role="status"></span>
        </div>
      </form>
    </section>

    <section class="panel">
      <h2>詢價單狀態追蹤</h2>
      <p class="muted small">公開清單不顯示客戶 Email。</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>單號</th><th>客戶 / 單位</th><th>產品</th><th>數量</th><th>預估總金額</th><th>狀態</th><th>業務回覆</th><th>建立時間</th></tr></thead>
          <tbody id="inquiry-tbody"><tr><td colspan="8" class="muted">載入中...</td></tr></tbody>
        </table>
      </div>
    </section>
  `;

  const form = view.querySelector("#inquiry-form");
  const select = view.querySelector("#product-select");
  const qtyInput = view.querySelector("#quantity");
  const msg = view.querySelector("#form-message");
  let productList = [];

  function readQuantity() {
    // 修正 Bug #1 的根本原因：input 的 value 永遠是字串，必須先轉成整數再計算，
    // 否則 "2" + 150 會變成字串串接 "2150"
    const qty = Number.parseInt(qtyInput.value, 10);
    return Number.isFinite(qty) && qty >= 1 ? qty : null;
  }

  function updateEstimate() {
    const product = productList.find((p) => p.id === select.value);
    const qty = readQuantity();
    view.querySelector("#unit-price").textContent = product ? formatPrice(product.price) : "-";
    view.querySelector("#qty-echo").textContent = qty ?? "-";
    view.querySelector("#estimated-total").textContent =
      product && qty ? formatPrice(Number(product.price) * qty + SHIPPING_FEE) : "-";
  }

  async function loadInquiries() {
    const tbody = view.querySelector("#inquiry-tbody");
    try {
      const rows = await api("/api/inquiries");
      if (!ctx.alive()) return;
      tbody.innerHTML = rows.length
        ? rows
            .map(
              (r) => `
            <tr>
              <td>#${esc(r.id)}</td>
              <td>${esc(r.customer_name)}<br /><span class="muted">${esc(r.company)}</span></td>
              <td>${esc(r.product_name)} <span class="muted">(${esc(r.product_id)})</span></td>
              <td>${esc(r.quantity)}</td>
              <td>${formatPrice(r.estimated_total)}</td>
              <td><span class="status status-${esc(r.status)}">${esc(r.status)}</span></td>
              <td>${r.admin_reply ? esc(r.admin_reply) : '<span class="muted">尚未回覆</span>'}</td>
              <td class="nowrap">${esc(r.created_at)}</td>
            </tr>`
            )
            .join("")
        : '<tr><td colspan="8" class="muted">目前沒有詢價紀錄。</td></tr>';
    } catch (err) {
      if (ctx.alive()) tbody.innerHTML = `<tr><td colspan="8" class="error">${esc(err.message)}</td></tr>`;
    }
  }

  select.addEventListener("change", updateEstimate);
  qtyInput.addEventListener("input", updateEstimate);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const qty = readQuantity();
    if (!qty) {
      msg.textContent = "請輸入正確的採購數量";
      msg.className = "flash flash-error";
      return;
    }
    msg.textContent = "送出中...";
    msg.className = "flash";
    try {
      // estimated_total 不再由前端送出，後端依資料庫定價重新計算
      const created = await api("/api/inquiries", {
        method: "POST",
        body: {
          customer_name: form.customer_name.value.trim(),
          company: form.company.value.trim(),
          email: form.email.value.trim(),
          product_id: select.value,
          quantity: qty,
          notes: form.notes.value.trim(),
        },
      });
      if (!ctx.alive()) return;
      msg.textContent = `詢價單 #${created.id} 已送出，總金額 ${formatPrice(created.estimated_total)}，我們將盡快與您聯繫。`;
      msg.className = "flash flash-ok";
      const keepProduct = select.value;
      form.reset();
      select.value = keepProduct;
      qtyInput.value = "2";
      updateEstimate();
      loadInquiries();
    } catch (err) {
      if (!ctx.alive()) return;
      msg.textContent = `送出失敗：${err.message}`;
      msg.className = "flash flash-error";
    }
  });

  loadInquiries();

  try {
    productList = await api("/api/products?active_only=true");
    if (!ctx.alive()) return;
    select.innerHTML = productList
      .map((p) => `<option value="${esc(p.id)}">${esc(p.id)} - ${esc(p.name)}（${formatPrice(p.price)}）</option>`)
      .join("");
    const preselected = params.get("product");
    if (preselected && productList.some((p) => p.id === preselected)) select.value = preselected;
    const presetQty = Number.parseInt(params.get("qty") ?? "", 10);
    if (Number.isFinite(presetQty) && presetQty >= 1) qtyInput.value = String(presetQty);
    updateEstimate();
  } catch (err) {
    if (ctx.alive()) select.innerHTML = `<option value="">載入產品失敗：${esc(err.message)}</option>`;
  }
}
