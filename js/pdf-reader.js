const DB_NAME = "wonders-g2-pdfs-v1";
const STORE = "pdfs";
const PDFJS_VERSION = "3.11.174";
const PDFJS_BASE = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}`;

let pdfjsLib = null;

export function parseWorkshopPages(workshopPages) {
  if (!workshopPages) return null;
  const m = workshopPages.match(/Unit\s*(\d)\s*Student Book\s*(\d+)\s*[–—-]\s*(\d+)/i);
  if (!m) return null;
  return { unit: Number(m[1]), start: Number(m[2]), end: Number(m[3]) };
}

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE);
    };
  });
}

export async function savePdf(key, arrayBuffer) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(arrayBuffer, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadPdfBytes(key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function hasPdf(key) {
  const buf = await loadPdfBytes(key);
  return Boolean(buf);
}

export async function listPdfKeys() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAllKeys();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function ensurePdfJs() {
  if (pdfjsLib) return pdfjsLib;
  const mod = await import(`${PDFJS_BASE}/pdf.min.mjs`);
  pdfjsLib = mod;
  pdfjsLib.GlobalWorkerOptions.workerSrc = `${PDFJS_BASE}/pdf.worker.min.js`;
  return pdfjsLib;
}

export async function renderPdfPage(canvas, key, pageNumber, scale = 1.35) {
  const bytes = await loadPdfBytes(key);
  if (!bytes) return false;
  const lib = await ensurePdfJs();
  const doc = await lib.getDocument({ data: bytes }).promise;
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const ctx = canvas.getContext("2d");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvasContext: ctx, viewport }).promise;
  return true;
}

export function pdfKeyRww(unitId) {
  return `rww-u${unitId}`;
}

export function pdfKeyLa() {
  return "la-g2";
}

export async function fetchPassages(unitId, weekInUnit) {
  const path = `data/passages/u${unitId}-w${weekInUnit}.json`;
  try {
    const res = await fetch(path, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function passageHtml(data) {
  if (!data?.readings?.length) return "";
  return data.readings
    .map((r) => {
      const paras = (r.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join("");
      const src = r.source ? `<p class="meta">来源：${escapeHtml(r.source)}</p>` : "";
      return `<article class="passage-block">
        <h4>${escapeHtml(r.title || r.kind)}</h4>
        ${src}
        <div class="passage-body">${paras}</div>
      </article>`;
    })
    .join("");
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function mountWeekTextPanel(root, { unitId, weekInUnit, workshopPages, texts }) {
  const pages = parseWorkshopPages(workshopPages);
  const key = pdfKeyRww(unitId);
  const has = await hasPdf(key);
  const passages = await fetchPassages(unitId, weekInUnit);
  const passageBlock = passageHtml(passages);

  root.innerHTML = `
    <h3>课文原文</h3>
    <p class="meta">方式一：站点内置 JSON 正文（<code>data/passages/</code>，可用脚本从你的正版 PDF 生成）。方式二：在下方绑定学生书 PDF，按页码阅读（保存在本机浏览器，不上传服务器）。</p>
    <div class="reader-tabs">
      <button type="button" class="day-tab reader-tab active" data-reader-tab="text">文字版</button>
      <button type="button" class="day-tab reader-tab" data-reader-tab="pdf">PDF 按页</button>
    </div>
    <div id="reader-pane-text" class="reader-pane">
      ${passageBlock || `<p class="disclaimer" style="margin:0">本周尚无文字原文。请运行 <code>scripts/extract_passages.py</code> 生成后推送到仓库，或在「教材 PDF」页绑定 Unit ${unitId} 学生书。</p>`}
      ${texts?.length ? `<p class="meta">课目标题：${texts.map(escapeHtml).join(" · ")}</p>` : ""}
    </div>
    <div id="reader-pane-pdf" class="reader-pane hidden">
      ${
        pages
          ? `<p class="meta">Reading/Writing Workshop · Unit ${pages.unit} · 书内页 ${pages.start}–${pages.end}</p>`
          : `<p class="meta">无法解析页码，请对照教参。</p>`
      }
      <div class="pdf-toolbar">
        <button type="button" class="btn" id="pdf-prev">上一页</button>
        <span id="pdf-page-label">—</span>
        <button type="button" class="btn" id="pdf-next">下一页</button>
        <button type="button" class="btn" id="pdf-bind">绑定 Unit ${unitId} 学生书 PDF</button>
        <input type="file" id="pdf-file" accept="application/pdf,.pdf" class="hidden" />
      </div>
      <p id="pdf-status" class="meta">${has ? "已绑定 PDF，可直接翻页。" : "尚未绑定 PDF。"}</p>
      <div class="pdf-canvas-wrap"><canvas id="pdf-canvas"></canvas></div>
    </div>
  `;

  const textPane = root.querySelector("#reader-pane-text");
  const pdfPane = root.querySelector("#reader-pane-pdf");
  root.querySelectorAll("[data-reader-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      root.querySelectorAll(".reader-tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const tab = btn.dataset.readerTab;
      textPane.classList.toggle("hidden", tab !== "text");
      pdfPane.classList.toggle("hidden", tab !== "pdf");
      if (tab === "pdf") drawCurrent();
    });
  });

  if (!pages) return;

  let current = pages.start;
  const canvas = root.querySelector("#pdf-canvas");
  const label = root.querySelector("#pdf-page-label");
  const status = root.querySelector("#pdf-status");

  async function drawCurrent() {
    label.textContent = `第 ${current} 页（范围 ${pages.start}–${pages.end}）`;
    const ok = await renderPdfPage(canvas, key, current);
    if (!ok) status.textContent = "请绑定与本站页码一致的 Reading/Writing Workshop PDF（Unit " + unitId + "）。";
  }

  root.querySelector("#pdf-prev")?.addEventListener("click", () => {
    if (current > pages.start) {
      current -= 1;
      drawCurrent();
    }
  });
  root.querySelector("#pdf-next")?.addEventListener("click", () => {
    if (current < pages.end) {
      current += 1;
      drawCurrent();
    }
  });

  const fileInput = root.querySelector("#pdf-file");
  root.querySelector("#pdf-bind")?.addEventListener("click", () => fileInput.click());
  fileInput?.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    await savePdf(key, buf);
    status.textContent = `已保存：${file.name}（仅本浏览器）`;
    current = pages.start;
    await drawCurrent();
  });

  if (has) drawCurrent();
}

export async function mountTextbooksAdmin(root) {
  const keys = await listPdfKeys();
  let rows = "";
  for (let u = 1; u <= 6; u += 1) {
    const k = pdfKeyRww(u);
    const on = keys.includes(k);
    rows += `<tr>
      <td>Unit ${u} · Reading/Writing Workshop</td>
      <td>${on ? "已绑定（本机）" : "未绑定"}</td>
      <td><button type="button" class="btn bind-rww" data-unit="${u}">选择 PDF</button>
      <input type="file" class="hidden rww-file" data-unit="${u}" accept="application/pdf,.pdf" /></td>
    </tr>`;
  }
  const laOn = keys.includes(pdfKeyLa());
  rows += `<tr>
    <td>Literature Anthology（整册 G2）</td>
    <td>${laOn ? "已绑定（本机）" : "未绑定"}</td>
    <td><button type="button" class="btn bind-la">选择 PDF</button>
    <input type="file" class="hidden" id="la-file" accept="application/pdf,.pdf" /></td>
  </tr>`;

  root.innerHTML = `
    <h3>教材 PDF（本机）</h3>
    <p class="meta">PDF 存入浏览器 IndexedDB，不会上传到 GitHub。适合教师自己备课；若要让访客在公网直接看全文，请用下方脚本生成 <code>data/passages</code> 并确认你有权公开发布。</p>
    <table class="pdf-admin-table">
      <thead><tr><th>书目</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p class="disclaimer">公开页面请勿上传未获授权的全文至仓库。McGraw Hill 教材受版权保护。</p>
  `;

  root.querySelectorAll(".bind-rww").forEach((btn) => {
    btn.addEventListener("click", () => {
      root.querySelector(`.rww-file[data-unit="${btn.dataset.unit}"]`)?.click();
    });
  });
  root.querySelectorAll(".rww-file").forEach((input) => {
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      await savePdf(pdfKeyRww(Number(input.dataset.unit)), await file.arrayBuffer());
      mountTextbooksAdmin(root);
    });
  });
  root.querySelector(".bind-la")?.addEventListener("click", () => root.querySelector("#la-file")?.click());
  root.querySelector("#la-file")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await savePdf(pdfKeyLa(), await file.arrayBuffer());
    mountTextbooksAdmin(root);
  });
}