#!/usr/bin/env python3
"""Regenerate data/enrichment/weeks.json from curriculum.json (hand-holding extracurricular steps)."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CUR = json.loads((ROOT / "data" / "curriculum.json").read_text(encoding="utf-8"))
OUT = ROOT / "data" / "enrichment" / "weeks.json"

UNIT_EXTRAS = {
    1: {
        "explore": "贴世界地图，标出中国和一个南美/欧洲国家贴纸。",
        "create": "画「我家的 dinner time」小画，写 1 句 We eat together.",
        "books": ["This Is How We Do It 选读 2 页对比饮食"],
    },
    2: {
        "explore": "用玩具动物摆一个栖息地角落，拍一张照片。",
        "create": "做「像父母的小 collage」：贴亲子相似点照片或简笔画。",
        "books": ["分级读物动物宝宝主题 1 本"],
    },
    3: {
        "explore": "观察今晚天空 5 分钟，记 3 个英文词 cloud/moon/star。",
        "create": "天气图标转盘：用纸盘粘 sunny/rainy 标签。",
        "books": ["Gail Gibbons 天气或月亮任一本选段"],
    },
    4: {
        "explore": "用面团或黏土做一座小山，浇水模拟侵蚀。",
        "create": "画 Earth change before/after 两格漫画。",
        "books": ["世界文化绘本选 1 个国家节日页"],
    },
    5: {
        "explore": "角色扮演：超市排队、操场分享玩具两种情境。",
        "create": "Hero badge：写 I can help by ___ on a star cutout.",
        "books": ["传记绘本 5 分钟共读"],
    },
    6: {
        "explore": "关掉一盏灯 10 分钟，谈 save energy。",
        "create": "设计神话人物面具，写一句 moral lesson。",
        "books": ["货币/能源主题科普短片 + 口头 retell"],
    },
}


def talk_cards(eq_zh: str) -> list[str]:
    return [
        f"用中文先聊：「{eq_zh}」在孩子生活里对应什么？",
        "请孩子指图/实物回答，再给 1–2 个英文关键词。",
        "家长完整说一遍英文短答，邀请跟读（不强迫）。",
        "换一个小问题：What about you? / What about our home?",
    ]


def session_main(week: dict, unit_id: int) -> dict:
    ex = UNIT_EXTRAS[unit_id]
    eq = week["essentialQuestionZh"]
    return {
        "title": "课外课 A：围绕本周主题聊天 + 动手",
        "durationMin": 40,
        "supplies": ["纸", "彩笔", "课本/workshop 本周那一页照片或打印（可选）"],
        "englishTargets": week["skills"][:2] + [week.get("grammar") or "oral language"],
        "steps": [
            {"who": "教师", "text": f"Warm-up：指着课本封面问本周 Essential Question 的中文版：{eq}"},
            {"who": "教师", "text": "Talk：按「对话卡」问 3 轮，孩子答不出就给二选一。"},
            {"who": "孩子", "text": f"Explore：{ex['explore']}"},
            {"who": "一起", "text": f"Create：{ex['create']}"},
            {"who": "教师", "text": "Close：录 15 秒音频或视频，孩子说一句 This week I learned about..."},
        ],
        "talkCards": talk_cards(eq),
    }


def session_weekend(week: dict, unit_id: int) -> dict:
    ex = UNIT_EXTRAS[unit_id]
    return {
        "title": "课外课 B：周末拓展阅读/视听",
        "durationMin": 35,
        "supplies": ["图书馆书或平板", "耳机"],
        "steps": [
            {"who": "教师", "text": f"选读：{ex['books'][0]}。家长先读，孩子跟读黄色高亮句。"},
            {"who": "教师", "text": "Nat Geo Kids / PBS：搜索本单元主题（见单元页 video 关键词），只看 1 段 3–5 分钟。"},
            {"who": "孩子", "text": "画「今天学到的一个新 fact」并口头用英语说 1 句。"},
            {"who": "教师", "text": "Optional 写字：用课本 grammar 点造 2 句（写在 index card）。如：" + (week.get("grammar") or "sentence") },
            {"who": "一起", "text": "把 card 贴在冰箱或单词墙，下周 Warm-up 先复习。"},
        ],
    }


def phonics_play(week: dict) -> dict | None:
    g = (week.get("grammar") or "").lower()
    if "root" in g:
        return {"title": "词根小游戏", "how": "准备 4 张卡：root + un-/re-；拼组新词并画图。"}
    if "plural" in g or "noun" in g:
        return {"title": "单复数 Hunt", "how": "在家找 5 样东西，说单数/复数并写 s 的发音 /s/ /z/ /ɪz/。"}
    if "verb" in g:
        return {"title": "动作接龙", "how": "家长说 I am ___. 孩子接 You are ___. 换 6 个动词。"}
    if "synonym" in g or "antonym" in g:
        return {"title": "同义/反义配对", "how": "冰箱贴写 big/small/happy/sad，孩子配对并说 sentence。"}
    return {"title": "拼读翻翻卡", "how": "用 Starfall 或课本 phonics 页 5 分钟；只练当周拼读规律。"}


weeks = {}
for unit in CUR["units"]:
    uid = unit["id"]
    for w in unit["weeks"]:
        key = f"u{uid}-w{w['weekInUnit']}"
        weeks[key] = {
            "essentialQuestionZh": w["essentialQuestionZh"],
            "bridgeToTextbook": f"课本主攻：{', '.join(w['texts'][:2])}；课外不重复精读，只做口语与项目延伸。",
            "sessions": [session_main(w, uid), session_weekend(w, uid)],
            "phonicsPlay": phonics_play(w),
            "parentTip": "若孩子当天作业已很多，只做「课外课 A」的 Talk + Close 两步也算完成。",
        }

OUT.write_text(json.dumps({"weeks": weeks}, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Wrote {OUT} ({len(weeks)} weeks)")