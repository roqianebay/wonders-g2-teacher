# Wonders G2 教师备课中心

静态网站：整理 **McGraw Hill Wonders 二年级** 的单元/周次、Essential Question、技能与语法重点、标准五日课堂流程，并汇总**合法外链**（官方样册、学区进度表、Teacher Resource Book 等）。

**不包含**教材 PDF 托管；上课请以学校 **ConnectED / 正版 Teacher Edition** 为准。

## 本地打开

浏览器出于安全策略，直接双击 `index.html` 可能无法加载 `data/curriculum.json`。请用本地服务器：

```powershell
cd "C:\Users\roqian\Desktop\Test for Cursor\wonders-g2-teacher"
python -m http.server 8765
```

浏览器访问：<http://127.0.0.1:8765/>

## 功能

- 首页：6 个 Unit 卡片、上课前 checklist（记住勾选状态）
- **教材清单**：各册用途说明
- **五日课流程**：Day 1–5 时间块（可打印）
- **官方与免费资源**：外链列表 + 分层小组提示
- 每个 **Unit → 周次**：课文、EQ、技能、语法、写作、学生书页码对照
- **周视图**：五日流程切换、本地备课笔记（localStorage）
- 全局搜索（首页）
- 明暗主题

## 部署到 GitHub Pages

将整个 `wonders-g2-teacher` 文件夹作为站点根目录上传，或使用 `docs/` 子目录均可；确保 `index.html` 与 `data/`、`css/`、`js/` 相对路径不变。

## 数据说明

周次与页码引用自公开的 [St. Paul Clark G2 ELA Pacing Guide](https://stpaulclark.com/page/academics/elementary/pacing-guides/english-language-arts/second-grade-ela-pacing-guide.pdf)。若使用 **2023 National** 或其它版本，请在备课笔记中自行校对页码。