import { mountTextbooksAdmin, mountWeekTextPanel } from "./pdf-reader.js";
import {
  getUnitEnrichmentBlock,
  getWeekEnrichment,
  loadGuide,
  loadUnitEnrichment,
  renderGuideHtml,
  renderUnitEnrichmentHtml,
  renderWeekEnrichmentHtml,
} from "./enrichment.js";

const UNIT_COLORS = ["#2563eb", "#7c3aed", "#059669", "#d97706", "#dc2626", "#0891b2"];

let curriculum = null;
let state = {
  view: "home",
  unitId: null,
  weekKey: null,
  search: "",
  dayTab: 1,
};

function weekKey(unitId, weekInUnit) {
  return `u${unitId}-w${weekInUnit}`;
}

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, "") || "home";
  const parts = raw.split("/");
  if (parts[0] === "unit" && parts[1]) {
    state.view = "unit";
    state.unitId = Number(parts[1]);
    state.weekKey = null;
  } else if (parts[0] === "week" && parts[1] && parts[2]) {
    state.view = "week";
    state.unitId = Number(parts[1]);
    state.weekKey = weekKey(Number(parts[1]), Number(parts[2]));
  } else if (parts[0] === "resources") {
    state.view = "resources";
  } else if (parts[0] === "template") {
    state.view = "template";
  } else if (parts[0] === "materials") {
    state.view = "materials";
  } else if (parts[0] === "textbooks") {
    state.view = "textbooks";
  } else if (parts[0] === "guide") {
    state.view = "guide";
  } else {
    state.view = "home";
  }
}

function setHash(path) {
  location.hash = path.startsWith("#") ? path : `#/${path}`;
}

function getUnit(id) {
  return curriculum.units.find((u) => u.id === id);
}

function getWeek(unitId, weekInUnit) {
  const unit = getUnit(unitId);
  return unit?.weeks.find((w) => w.weekInUnit === weekInUnit);
}

function notesStorageKey() {
  return `wonders-g2-notes-${state.weekKey}`;
}

function loadNotes() {
  try {
    return localStorage.getItem(notesStorageKey()) || "";
  } catch {
    return "";
  }
}

function saveNotes(text) {
  try {
    localStorage.setItem(notesStorageKey(), text);
  } catch {
    /* ignore */
  }
}

function filterWeeks() {
  const q = state.search.trim().toLowerCase();
  if (!q) return null;
  const hits = [];
  for (const unit of curriculum.units) {
    for (const w of unit.weeks) {
      const blob = [
        w.texts.join(" "),
        w.essentialQuestion,
        w.essentialQuestionZh,
        w.skills.join(" "),
        w.grammar,
        w.writing,
        unit.bigIdea,
        unit.bigIdeaZh,
        `unit ${unit.id}`,
        `week ${w.weekInUnit}`,
      ]
        .join(" ")
        .toLowerCase();
      if (blob.includes(q)) {
        hits.push({ unit, week: w });
      }
    }
  }
  return hits;
}

function renderSidebar() {
  const nav = document.getElementById("sidebar-nav");
  const links = [
    { path: "home", label: "首页概览" },
    { path: "materials", label: "教材清单" },
    { path: "textbooks", label: "教材 PDF" },
    { path: "guide", label: "课外拓展指南" },
    { path: "template", label: "五日课流程" },
    { path: "resources", label: "官方与免费资源" },
  ];

  let html = links
    .map(
      (l) =>
        `<button type="button" class="nav-link ${state.view === l.path ? "active" : ""}" data-nav="${l.path}">${l.label}</button>`
    )
    .join("");

  html += `<div class="nav-section">单元 Unit 1–6</div>`;
  html += curriculum.units
    .map((u, i) => {
      const active = state.view === "unit" && state.unitId === u.id;
      return `<button type="button" class="nav-link unit-pill ${active ? "active" : ""}" data-nav="unit/${u.id}">
        <span class="unit-dot" style="background:${UNIT_COLORS[i]}"></span>
        Unit ${u.id}
      </button>`;
    })
    .join("");

  nav.innerHTML = html;
  nav.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => setHash(btn.dataset.nav));
  });
}

function renderHome() {
  const hits = filterWeeks();
  let searchBlock = "";
  if (state.search && hits) {
    if (hits.length === 0) {
      searchBlock = `<p class="disclaimer">未找到与「${escapeHtml(state.search)}」匹配的周次。</p>`;
    } else {
      searchBlock = `<div class="panel"><h3>搜索结果（${hits.length}）</h3><ul class="link-list">${hits
        .map(
          (h) =>
            `<li><button type="button" class="nav-link" style="width:auto" data-week="${h.unit.id}/${h.week.weekInUnit}">Unit ${h.unit.id} Week ${h.week.weekInUnit} — ${escapeHtml(h.week.essentialQuestionZh)}</button></li>`
        )
        .join("")}</ul></div>`;
    }
  }

  const cards = curriculum.units
    .map((u, i) => {
      return `<article class="card" style="border-top: 3px solid ${UNIT_COLORS[i]}">
        <h3>Unit ${u.id}</h3>
        <p class="meta">${escapeHtml(u.genre)}</p>
        <p style="font-size:0.9rem;margin:0">${escapeHtml(u.bigIdeaZh)}</p>
        <p class="meta">${u.weeks.length} 周 · ${escapeHtml(u.teBook)}</p>
        <button type="button" class="card-action" data-nav="unit/${u.id}">进入单元 →</button>
      </article>`;
    })
    .join("");

  return `
    <div class="hero">
      <h2>${escapeHtml(curriculum.meta.titleZh)}</h2>
      <p>${escapeHtml(curriculum.meta.editionNote)}</p>
      <div class="disclaimer">${escapeHtml(curriculum.meta.disclaimer)}</div>
    </div>
    ${searchBlock}
    <h3 class="section-title">按单元浏览</h3>
    <div class="card-grid">${cards}</div>
    <div class="panel" style="margin-bottom:1rem">
      <h3 style="margin-top:0">新手课外拓展</h3>
      <p class="meta">每周 2 次、每次约 40 分钟的课外教案已与课本周次对齐。</p>
      <button type="button" class="btn btn-primary" data-nav="guide">打开课外拓展总指南 →</button>
    </div>
    <h3 class="section-title">上课前 checklist</h3>
    <div class="panel checklist">
      ${curriculum.checklistBeforeClass
        .map(
          (item, idx) =>
            `<label><input type="checkbox" data-check="pre-${idx}" /> ${escapeHtml(item)}</label>`
        )
        .join("")}
    </div>
  `;
}

function renderGuide() {
  return `<div id="guide-root"><p class="meta">加载课外拓展指南…</p></div>`;
}

function renderTextbooks() {
  return `
    <div class="hero"><h2>教材 PDF 管理</h2><p>绑定正版学生书 PDF，在每周「课文原文」中按页码阅读。</p></div>
    <div class="panel no-print" id="textbooks-admin-root"></div>
    <div class="panel">
      <h3>生成可分享的「文字版」原文</h3>
      <ol style="margin:0;padding-left:1.2rem">
        <li>安装 <code>pip install pymupdf</code></li>
        <li>运行 <code>python scripts/extract_passages.py --pdf 你的U1.pdf --workshop-unit 1</code></li>
        <li>将生成的 <code>data/passages/*.json</code> 推送到 GitHub（仅在有授权时）</li>
      </ol>
    </div>
  `;
}

function renderMaterials() {
  const rows = curriculum.materials
    .map(
      (m) => `<tr>
        <td><strong>${escapeHtml(m.zh)}</strong><br><span style="color:var(--muted);font-size:0.85rem">${escapeHtml(m.en)}</span></td>
        <td>${escapeHtml(m.role)}</td>
      </tr>`
    )
    .join("");

  return `
    <div class="hero"><h2>教材与教辅清单</h2><p>上课建议至少准备：读写坊 + 文学选读 + 教师用书对应 Unit + Your Turn。</p></div>
    <div class="panel" style="overflow-x:auto">
      <table style="width:100%;border-collapse:collapse;font-size:0.95rem">
        <thead><tr style="text-align:left;border-bottom:2px solid var(--border)">
          <th style="padding:0.5rem">材料</th><th style="padding:0.5rem">用途</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function renderResources() {
  const items = curriculum.officialLinks
    .map((l) => `<li><a href="${escapeAttr(l.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.label)}</a></li>`)
    .join("");

  return `
    <div class="hero"><h2>官方与免费资源</h2><p>以下链接均为出版社或学区公开材料，请在课堂使用您的正版 Teacher Edition 作为主体教案。</p></div>
    <div class="panel"><ul class="link-list">${items}</ul></div>
    <div class="panel"><h3>分层小组要点</h3><ul>${curriculum.smallGroupTips.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul></div>
  `;
}

function renderTemplate() {
  const dt = curriculum.dayTemplate;
  const dayContent = dt.days.find((d) => d.day === state.dayTab) || dt.days[0];
  const tabs = dt.days
    .map(
      (d) =>
        `<button type="button" class="day-tab ${d.day === state.dayTab ? "active" : ""}" data-day="${d.day}">${d.label}</button>`
    )
    .join("");

  const blocks = dayContent.blocks.map((b) => `<li>${escapeHtml(b)}</li>`).join("");

  return `
    <div class="hero"><h2>${escapeHtml(dt.title)}</h2><p>详细提问、页码与活动请对照 Teacher Edition；本页为固定流程骨架。</p></div>
    <div class="panel no-print">
      <div class="day-tabs">${tabs}</div>
      <ul class="day-blocks">${blocks}</ul>
      <button type="button" class="btn btn-primary" id="print-template">打印五日流程</button>
    </div>
    <div class="print-only">
      <h2>Wonders G2 — 五日课流程</h2>
      ${dt.days
        .map(
          (d) =>
            `<h3>${d.label}</h3><ul>${d.blocks.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
        )
        .join("")}
    </div>
  `;
}

function renderUnit(unitId) {
  const unit = getUnit(unitId);
  if (!unit) return `<p>未找到单元。</p>`;
  const i = unitId - 1;
  const weeks = unit.weeks
    .map(
      (w) => `<article class="card">
        <h3>第 ${w.weekInUnit} 周 <span class="meta">（学年第 ${w.weekInYear} 周）</span></h3>
        <p class="eq">${escapeHtml(w.essentialQuestionZh)}</p>
        <div class="tag-list">${w.skills.slice(0, 3).map((s) => `<span class="tag">${escapeHtml(s)}</span>`).join("")}</div>
        <button type="button" class="card-action" data-week="${unitId}/${w.weekInUnit}">打开周教案 →</button>
      </article>`
    )
    .join("");

  return `
    <div class="hero" style="border-top: 4px solid ${UNIT_COLORS[i]}">
      <h2>Unit ${unit.id}</h2>
      <p><strong>${escapeHtml(unit.bigIdeaZh)}</strong></p>
      <p class="meta">${escapeHtml(unit.bigIdea)}</p>
      <p class="meta">${escapeHtml(unit.genre)} · ${escapeHtml(unit.teBook)}</p>
    </div>
    <div class="panel enrich-unit-panel" id="unit-enrich-root" data-unit-id="${unit.id}"></div>
    <div class="card-grid">${weeks}</div>
  `;
}

function renderWeek(unitId, weekInUnit) {
  const unit = getUnit(unitId);
  const w = getWeek(unitId, weekInUnit);
  if (!w) return `<p>未找到该周。</p>`;

  const dt = curriculum.dayTemplate;
  const dayContent = dt.days.find((d) => d.day === state.dayTab) || dt.days[0];
  const dayTabs = dt.days
    .map(
      (d) =>
        `<button type="button" class="day-tab ${d.day === state.dayTab ? "active" : ""}" data-day="${d.day}">${d.label}</button>`
    )
    .join("");
  const dayBlocks = dayContent.blocks.map((b) => `<li>${escapeHtml(b)}</li>`).join("");

  const inquiry = w.inquiry
    ? `<div class="detail-box"><h4>探究项目 Inquiry</h4><p>${escapeHtml(w.inquiry)}</p></div>`
    : "";

  return `
    <div class="panel week-header">
      <button type="button" class="btn no-print" data-nav="unit/${unitId}">← Unit ${unitId}</button>
      <h2>Unit ${unitId} · 第 ${w.weekInUnit} 周</h2>
      <p class="meta">学年进度：第 ${w.weekInYear} 周 · 学生书：${escapeHtml(w.workshopPages)}</p>
      <p class="eq">EQ：${escapeHtml(w.essentialQuestion)}</p>
      <p><strong>${escapeHtml(w.essentialQuestionZh)}</strong></p>
    </div>

    <div class="panel no-print" id="week-text-root"></div>

    <div class="panel no-print enrich-panel" id="week-enrich-root" data-unit-id="${unitId}" data-week-id="${weekInUnit}">
      <h3>课外拓展 · 手把手教案</h3>
      <p class="meta">与课本配合，不重复课堂精读；完整指南见侧边栏「课外拓展指南」。</p>
      <div id="week-enrich-body"><p class="meta">加载中…</p></div>
    </div>

    <div class="panel detail-grid">
      <div class="detail-box"><h4>课文 Text selections</h4><ul>${w.texts.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul></div>
      <div class="detail-box"><h4>阅读技能</h4><ul>${w.skills.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul></div>
      <div class="detail-box"><h4>语法 Grammar</h4><p>${escapeHtml(w.grammar)}</p></div>
      <div class="detail-box"><h4>写作 Writing</h4><p>${escapeHtml(w.writing)}</p></div>
      ${inquiry}
    </div>

    <div class="panel">
      <h3>本周五日流程 <span class="meta">（对照 TE ${escapeHtml(unit.teBook)} Week ${w.weekInUnit}）</span></h3>
      <div class="day-tabs no-print">${dayTabs}</div>
      <ul class="day-blocks">${dayBlocks}</ul>
      <div class="toolbar no-print" style="margin-top:1rem">
        <button type="button" class="btn btn-primary" id="print-week">打印本周概要</button>
      </div>
    </div>

    <div class="panel no-print">
      <h3>我的备课笔记</h3>
      <p class="meta">自动保存在本浏览器（localStorage）</p>
      <textarea class="notes-area" id="week-notes" placeholder="页码、小组分工、作业、提醒…">${escapeHtml(loadNotes())}</textarea>
    </div>

    <div class="print-only">
      <h1>Unit ${unitId} Week ${w.weekInUnit}</h1>
      <p>${escapeHtml(w.essentialQuestionZh)}</p>
      <p>Texts: ${w.texts.map(escapeHtml).join("; ")}</p>
    </div>
  `;
}

function escapeHtml(s) {
  if (s == null) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(s) {
  return escapeHtml(s);
}

function render() {
  parseHash();
  renderSidebar();

  const main = document.getElementById("app-main");
  let html = "";

  switch (state.view) {
    case "materials":
      html = renderMaterials();
      break;
    case "textbooks":
      html = renderTextbooks();
      break;
    case "guide":
      html = renderGuide();
      break;
    case "resources":
      html = renderResources();
      break;
    case "template":
      html = renderTemplate();
      break;
    case "unit":
      html = renderUnit(state.unitId);
      break;
    case "week": {
      const m = state.weekKey?.match(/u(\d+)-w(\d+)/);
      if (m) html = renderWeek(Number(m[1]), Number(m[2]));
      else html = `<p>未找到该周。</p>`;
      break;
    }
    default:
      html = renderHome();
  }

  main.innerHTML = html;
  bindMainEvents();
  afterRender();
}

async function afterRender() {
  if (state.view === "guide") {
    const root = document.getElementById("guide-root");
    if (root) root.innerHTML = renderGuideHtml(await loadGuide());
  }
  if (state.view === "unit" && state.unitId) {
    const uroot = document.getElementById("unit-enrich-root");
    if (uroot) {
      const unitsData = await loadUnitEnrichment();
      const block = getUnitEnrichmentBlock(unitsData, state.unitId);
      uroot.innerHTML = `<h3>本单元课外主题拓展</h3>${renderUnitEnrichmentHtml(block)}`;
    }
  }
  if (state.view === "textbooks") {
    const admin = document.getElementById("textbooks-admin-root");
    if (admin) await mountTextbooksAdmin(admin);
  }
  if (state.view === "week" && state.weekKey) {
    const m = state.weekKey.match(/u(\d+)-w(\d+)/);
    const root = document.getElementById("week-text-root");
    if (m && root) {
      const unitId = Number(m[1]);
      const weekInUnit = Number(m[2]);
      const w = getWeek(unitId, weekInUnit);
      if (w) {
        await mountWeekTextPanel(root, {
          unitId,
          weekInUnit,
          workshopPages: w.workshopPages,
          texts: w.texts,
        });
      }
    }
    const ebody = document.getElementById("week-enrich-body");
    if (m && ebody) {
      const wk = await getWeekEnrichment(Number(m[1]), Number(m[2]));
      ebody.innerHTML = renderWeekEnrichmentHtml(wk);
    }
  }
}

function bindMainEvents() {
  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", () => setHash(el.dataset.nav));
  });
  document.querySelectorAll("[data-week]").forEach((el) => {
    el.addEventListener("click", () => setHash(`week/${el.dataset.week}`));
  });
  document.querySelectorAll("[data-day]").forEach((el) => {
    el.addEventListener("click", () => {
      state.dayTab = Number(el.dataset.day);
      render();
    });
  });

  const searchInput = document.getElementById("global-search");
  if (searchInput && searchInput.value !== state.search) {
    searchInput.value = state.search;
  }

  const notes = document.getElementById("week-notes");
  if (notes) {
    notes.addEventListener("input", () => saveNotes(notes.value));
  }

  document.getElementById("print-week")?.addEventListener("click", () => window.print());
  document.getElementById("print-template")?.addEventListener("click", () => window.print());

  document.querySelectorAll("[data-check]").forEach((cb) => {
    const key = `wonders-g2-${cb.dataset.check}`;
    cb.checked = localStorage.getItem(key) === "1";
    cb.addEventListener("change", () => {
      localStorage.setItem(key, cb.checked ? "1" : "0");
    });
  });
}

function initTheme() {
  const stored = localStorage.getItem("wonders-g2-theme");
  if (stored === "dark") document.documentElement.setAttribute("data-theme", "dark");
  document.getElementById("theme-toggle")?.addEventListener("click", () => {
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    if (dark) {
      document.documentElement.removeAttribute("data-theme");
      localStorage.setItem("wonders-g2-theme", "light");
    } else {
      document.documentElement.setAttribute("data-theme", "dark");
      localStorage.setItem("wonders-g2-theme", "dark");
    }
  });
}

async function boot() {
  initTheme();
  const res = await fetch("data/curriculum.json");
  curriculum = await res.json();

  if (location.hash.replace(/^#\/?/, "").startsWith("week/")) {
    const [, u, w] = location.hash.replace(/^#\/?/, "").split("/");
    state.weekKey = weekKey(Number(u), Number(w));
  }

  document.getElementById("global-search")?.addEventListener("input", (e) => {
    state.search = e.target.value;
    if (state.view === "home") render();
    else {
      setHash("home");
    }
  });

  window.addEventListener("hashchange", () => {
    if (location.hash.includes("week/")) {
      const parts = location.hash.replace(/^#\/?/, "").split("/");
      state.weekKey = weekKey(Number(parts[1]), Number(parts[2]));
    }
    render();
  });

  render();
}

boot().catch((err) => {
  document.getElementById("app-main").innerHTML = `<div class="panel"><p>无法加载课程数据。请通过本地服务器打开（见 README），不要直接用 file:// 打开。</p><pre>${escapeHtml(String(err))}</pre></div>`;
});