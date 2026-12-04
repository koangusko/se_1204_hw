import { api } from "../api.js";
import { esc, formatPrice } from "../dom.js";
import { addToDraft, onChange, removeFromDraft, store } from "../store.js";

export async function renderProducts(view, _params, ctx) {
  view.innerHTML = `
    <section class="page-head">
      <p class="eyebrow">Jack · 產品展示</p>
      <h1>Aero 新品規格與篩選</h1>
    </section>

    <section class="panel">
      <div class="toolbar">
        <label class="field">
          <span>分類</span>
          <select id="category-select"><option value="全部">全部</option></select>
        </label>
        <label class="field grow">
          <span>關鍵字</span>
          <input type="search" id="keyword-input" placeholder="輸入產品名稱、編號或規格" />
        </label>
      </div>
      <p id="result-count" class="muted small" aria-live="polite"></p>
      <div id="product-grid" class="product-grid"><p class="muted">載入中...</p></div>
    </section>

    <section class="panel">
      <h2>詢價暫存清單</h2>
      <p class="muted small">切換到其他頁面後清單仍會保留，關閉分頁才會清空。</p>
      <ul id="draft-list" class="draft-list"></ul>
    </section>
  `;

  const grid = view.querySelector("#product-grid");
  const select = view.querySelector("#category-select");
  const keywordInput = view.querySelector("#keyword-input");
  const countEl = view.querySelector("#result-count");
  let products = [];

  function renderGrid() {
    const { category, keyword } = store.filters;
    const kw = keyword.trim().toLowerCase();
    const list = products.filter((p) => {
      if (category !== "全部" && p.category !== category) return false;
      if (!kw) return true;
      return [p.id, p.name, p.specs].some((text) => text.toLowerCase().includes(kw));
    });

    countEl.textContent = `共 ${list.length} 項產品`;
    if (!list.length) {
      grid.innerHTML = '<p class="muted">找不到符合條件的產品。</p>';
      return;
    }
    grid.innerHTML = list
      .map(
        (p) => `
        <article class="product-card">
          <img src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy" />
          <div class="product-body">
            <div class="product-meta"><span class="tag">${esc(p.category)}</span><span>${esc(p.id)}</span></div>
            <h3>${esc(p.name)}</h3>
            <p class="specs">${esc(p.specs)}</p>
            <div class="price">${formatPrice(p.price)}</div>
            <div class="card-actions">
              <button type="button" class="btn btn-ghost" data-add="${esc(p.id)}">加入暫存清單</button>
              <a class="btn" href="/inquiry?product=${encodeURIComponent(p.id)}" data-link>立即詢價</a>
            </div>
          </div>
        </article>`
      )
      .join("");
  }

  function renderDraft() {
    const ul = view.querySelector("#draft-list");
    if (!store.draft.length) {
      ul.innerHTML = '<li class="muted">尚未加入任何產品</li>';
      return;
    }
    ul.innerHTML = store.draft
      .map(
        (item) => `
        <li>
          <span><strong>${esc(item.name)}</strong> <span class="muted">(${esc(item.id)})</span> x ${item.qty}</span>
          <span class="draft-actions">
            <span>${formatPrice(item.price * item.qty)}</span>
            <a href="/inquiry?product=${encodeURIComponent(item.id)}&qty=${item.qty}" data-link>詢價</a>
            <button type="button" class="link-btn" data-remove="${esc(item.id)}">移除</button>
          </span>
        </li>`
      )
      .join("");
  }

  // 事件委派：卡片與清單是動態產生的，統一在容器上監聽
  const onClick = (event) => {
    const addBtn = event.target.closest("[data-add]");
    if (addBtn) {
      const product = products.find((p) => p.id === addBtn.dataset.add);
      if (product) addToDraft(product);
      return;
    }
    const removeBtn = event.target.closest("[data-remove]");
    if (removeBtn) removeFromDraft(removeBtn.dataset.remove);
  };
  view.addEventListener("click", onClick);

  select.addEventListener("change", () => {
    store.filters.category = select.value;
    renderGrid();
  });
  keywordInput.value = store.filters.keyword;
  keywordInput.addEventListener("input", () => {
    store.filters.keyword = keywordInput.value;
    renderGrid();
  });

  const offDraft = onChange((what) => what === "draft" && renderDraft());
  renderDraft();

  try {
    products = await api("/api/products?active_only=true");
    if (!ctx.alive()) return () => {};
    const categories = [...new Set(products.map((p) => p.category))];
    select.innerHTML = ["全部", ...categories]
      .map((c) => `<option value="${esc(c)}">${esc(c)}</option>`)
      .join("");
    // 之前選的分類若已不存在（例如該分類商品全部下架），回到「全部」
    if (!["全部", ...categories].includes(store.filters.category)) store.filters.category = "全部";
    select.value = store.filters.category;
    renderGrid();
  } catch (err) {
    if (ctx.alive()) grid.innerHTML = `<p class="error">載入產品失敗：${esc(err.message)}</p>`;
  }

  return () => {
    view.removeEventListener("click", onClick);
    offDraft();
  };
}
