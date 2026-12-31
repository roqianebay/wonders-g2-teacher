let guideCache = null;
let unitsCache = null;
let weeksCache = null;

export async function loadGuide() {
  if (!guideCache) {
    guideCache = await fetch("data/enrichment/guide.json").then((r) => r.json());
  }
  return guideCache;
}

export async function loadUnitEnrichment() {
  if (!unitsCache) {
    unitsCache = await fetch("data/enrichment/units.json").then((r) => r.json());
  }
  return unitsCache;
}

export async function loadWeeksEnrichment() {
  if (!weeksCache) {
    weeksCache = await fetch("data/enrichment/weeks.json").then((r) => r.json());
  }
  return weeksCache;
}

export async function getWeekEnrichment(unitId, weekInUnit) {
  const data = await loadWeeksEnrichment();
  return data.weeks[`u${unitId}-w${weekInUnit}`] || null;
}

export function getUnitEnrichmentBlock(unitsData, unitId) {
  return unitsData.units.find((u) => u.unitId === unitId) || null;
}

function esc(s) {
  if (s == null) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderSession(sess, index) {
  const steps = (sess.steps || [])
    .map(
      (st, i) =>
        `<li><span class="step-who">${esc(st.who)}</span> ${esc(st.text)}</li>`
    )
    .join("");
  const talks =
    sess.talkCards?.length ?
      `<details class="enrich-details"><summary>对话卡（手把手提问）</summary><ol>${sess.talkCards.map((t) => `<li>${esc(t)}</li>`).join("")}</ol></details>`
    : "";
  const targets = sess.englishTargets?.length ?
      `<p class="meta">英语小目标：${sess.englishTargets.map(esc).join(" · ")}</p>`
    : "";
  return `<article class="enrich-session">
    <h4>${index + 1}. ${esc(sess.title)} <span class="meta">约 ${sess.durationMin} 分钟</span></h4>
    ${targets}
    <p class="meta">准备：${(sess.supplies || []).map(esc).join("、")}</p>
    <ol class="enrich-steps">${steps}</ol>
    ${talks}
  </article>`;
}

export function renderWeekEnrichmentHtml(weekData) {
  if (!weekData) {
    return `<p class="disclaimer">暂无课外拓展数据。</p>`;
  }
  const sessions = (weekData.sessions || []).map(renderSession).join("");
  const phonics = weekData.phonicsPlay ?
      `<div class="enrich-phonics"><strong>拼读/词汇小游戏：</strong>${esc(weekData.phonicsPlay.title)} — ${esc(weekData.phonicsPlay.how)}</div>`
    : "";
  return `
    <p class="meta">${esc(weekData.bridgeToTextbook)}</p>
    ${sessions}
    ${phonics}
    <p class="parent-tip">💡 ${esc(weekData.parentTip)}</p>
  `;
}

export function renderUnitEnrichmentHtml(block) {
  if (!block) return "";
  const books = (block.bookBasket || [])
    .map(
      (b) =>
        `<li><strong>${esc(b.title)}</strong>（${esc(b.author)}）— ${esc(b.why)}</li>`
    )
    .join("");
  const projSteps = (block.monthProject?.steps || [])
    .map((s, i) => `<li>${esc(s)}</li>`)
    .join("");
  const cc = block.crossCurricular || {};
  return `
    <div class="detail-grid">
      <div class="detail-box">
        <h4>本月项目</h4>
        <p><strong>${esc(block.monthProject?.title)}</strong></p>
        <ol>${projSteps}</ol>
      </div>
      <div class="detail-box">
        <h4>跨学科</h4>
        <ul>
          <li>社会：${esc(cc.social)}</li>
          <li>科学：${esc(cc.science)}</li>
          <li>艺术/其他：${esc(cc.art || cc.literacy || cc.sel || cc.math || cc.drama || "—")}</li>
        </ul>
      </div>
    </div>
    <h4>推荐书香篮（图书馆可借）</h4>
    <ul>${books}</ul>
    <p class="meta">视频：在 YouTube/Kids 搜索「${esc((block.videoSearchTerms || []).join("」「"))}」选 1 段短片段。</p>
  `;
}

export function renderGuideHtml(guide) {
  const principles = guide.principles.map((p) => `<li>${esc(p)}</li>`).join("");
  const template = guide.sessionTemplate
    .map((t) => `<li><strong>${esc(t.name)}</strong> — ${esc(t.detail)}</li>`)
    .join("");
  const stuck = guide.whenChildStuck
    .map((x) => `<tr><td>${esc(x.situation)}</td><td>${esc(x.do)}</td></tr>`)
    .join("");
  const links = guide.freePlatforms
    .map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a></li>`)
    .join("");
  return `
    <div class="hero">
      <h2>${esc(guide.title)}</h2>
      <p>${esc(guide.subtitle)}</p>
      <p class="meta">建议每周课外 ${guide.weeklyPlan.sessions} 次 × ${guide.weeklyPlan.minutesPerSession} 分钟 · ${esc(guide.weeklyPlan.suggestedSlots.join("；"))}</p>
    </div>
    <div class="panel"><h3>原则</h3><ul>${principles}</ul></div>
    <div class="panel"><h3>单次课五步模板</h3><ol>${template}</ol></div>
    <div class="panel"><h3>孩子卡壳时</h3>
      <table class="pdf-admin-table"><thead><tr><th>情况</th><th>您可以</th></tr></thead><tbody>${stuck}</tbody></table>
    </div>
    <div class="panel"><h3>免费线上拓展库</h3><ul class="link-list">${links}</ul></div>
    <div class="panel"><h3>材料箱</h3><p>${guide.materialsCupboard.map(esc).join(" · ")}</p></div>
  `;
}