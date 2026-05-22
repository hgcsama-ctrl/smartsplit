/**
 * Lightweight i18n — no external lib, no bundle weight.
 * Two languages: en + zh. Translations live below, t(key) looks them up.
 * Default: auto-detect from navigator.language (zh* → 中文, else English).
 * Choice persisted to localStorage.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "en" | "zh";
const STORAGE_KEY = "smartsplit:lang";

const T: Record<string, { en: string; zh: string }> = {
  // Pitch flow strip
  "pitch.problem":  { en: "Problem",  zh: "问题" },
  "pitch.capture":  { en: "Capture",  zh: "拍照" },
  "pitch.squad":    { en: "Squad",    zh: "群组" },
  "pitch.allocate": { en: "Allocate", zh: "分账" },
  "pitch.settle":   { en: "Settle",   zh: "结算" },

  // Home
  "home.problem.eyebrow": { en: "The problem", zh: "问题" },
  "home.problem.title":   { en: "Still digging through chat history to figure out who paid?", zh: "还在群聊里翻聊天记录算谁付了多少?" },
  "home.problem.sub":     { en: "SmartSplit snaps the receipt, reads it, and pins the memory to the place — so a trip, a household, or a single dinner settles in seconds and lives on as a shared timeline.", zh: "SmartSplit 拍一张小票、读一次内容、把记忆钉在地点上 —— 一次旅行、一次合租、一顿饭,几秒结清,留下共同时间线。" },
  "home.cta.capture":     { en: "📸 Snap a receipt to start", zh: "📸 拍张小票开始" },
  "home.cta.wallet":      { en: "💼 Common Wallet — group pool", zh: "💼 共享钱包 · 群组资金池" },
  "home.cta.guide":       { en: "📖 First time? See three scenarios", zh: "📖 第一次?看三个场景" },
  "home.timeline.eyebrow":{ en: "Your memory", zh: "你的记忆" },
  "home.timeline.title":  { en: "Past splits", zh: "过往账单" },
  "home.empty.body":      { en: "No splits yet. The first photo creates your first memory.", zh: "还没有账单。拍一张小票,留下第一段记忆。" },
  "home.btn.reset":       { en: "Reset demo data", zh: "重置演示数据" },

  // Capture
  "capture.eyebrow":      { en: "Capture", zh: "拍照" },
  "capture.title":        { en: "Snap, paste, or type.", zh: "拍、粘、或手敲。" },
  "capture.sub":          { en: "Mix all three. AI parses every line, auto-categorises, ready in seconds.", zh: "三种方式可混用。AI 逐行解析,自动分类,几秒就绪。" },
  "capture.mode.photo":   { en: "Photo",       zh: "拍照" },
  "capture.mode.paste":   { en: "Paste text",  zh: "粘贴" },
  "capture.mode.manual":  { en: "Type",        zh: "手敲" },
  "capture.btn.photo":    { en: "Take photo / upload", zh: "拍照 / 上传" },
  "capture.btn.photo_more":{ en: "Add another photo", zh: "再加一张" },
  "capture.btn.parse":    { en: "Parse text → items", zh: "解析文本 → 条目" },
  "capture.paste.label":  { en: "Paste receipt text", zh: "粘贴小票文字" },
  "capture.paste.hint":   { en: "Copy from a digital receipt, email, ChatGPT, or wherever. We'll parse it the same way.", zh: "从电子小票、邮件、ChatGPT 或任何地方复制过来。我们用同一套流程解析。" },
  "capture.manual.first": { en: "✏️ Add your first item", zh: "✏️ 添加第一个条目" },
  "capture.btn.add_missing":{ en: "+ Add missing item manually", zh: "+ 手动添加遗漏的条目" },
  "capture.btn.continue": { en: "Looks right → Pick the squad", zh: "没问题 → 选群组" },
  "capture.btn.try_samples":{ en: "Try a sample receipt", zh: "试试样本小票" },
  "capture.btn.hide_samples":{ en: "Hide samples", zh: "隐藏样本" },

  // Squad
  "squad.eyebrow":        { en: "Squad", zh: "群组" },
  "squad.title":          { en: "Who shared this?", zh: "谁参与了?" },
  "squad.sub":            { en: "The split is per-item × per-person — not a flat average. Group the right people first.", zh: "按『逐项 × 逐人』计算 —— 不是平均分。先选齐参与的人。" },
  "squad.add.placeholder":{ en: "Add a person…", zh: "添加成员…" },
  "squad.add.btn":        { en: "+ Add", zh: "+ 添加" },
  "squad.btn.next":       { en: "Next → Assign items to people", zh: "下一步 → 分配条目" },
  "squad.trust.hint":     { en: "Tap the chip to set how the app asks for money back. Tone only — the maths is identical.", zh: "点标签设置 App 替你催收的语气。只改语气，不改金额。" },

  // Allocate
  "allocate.eyebrow":     { en: "Allocate", zh: "分账" },
  "allocate.title":       { en: "Tap who's on each item.", zh: "点选每项参与的人。" },
  "allocate.btn.settle":  { en: "Settle the tab →", zh: "结算账单 →" },

  // Settle
  "settle.eyebrow":       { en: "Settle", zh: "结算" },
  "settle.title":         { en: "Every cent accounted for.", zh: "每一分都算清。" },
  "settle.sub":           { en: "Pin this receipt to a place — it'll show up on your shared timeline.", zh: "把这张小票钉到一个地点 —— 会出现在你的共享时间线上。" },
  "settle.place":         { en: "Place", zh: "地点" },
  "settle.place.ph":      { en: "e.g. Melbourne CBD, VIC", zh: "例如 上海徐汇 / Melbourne CBD" },
  "settle.who_paid":      { en: "Who paid the bill?", zh: "谁刷的卡?" },
  "settle.who_paid.sub":  { en: "The person whose card actually touched the EFTPOS. They collect from everyone else.", zh: "实际刷卡的那个人。他向其他人收钱。" },
  "settle.subtotal":      { en: "Items subtotal", zh: "小计" },
  "settle.service_fee":   { en: "Service fee", zh: "服务费" },
  "settle.total":         { en: "Total bill", zh: "总账" },
  "settle.collecting":    { en: "paid · collecting from group", zh: "已付 · 向群组收款" },
  "settle.from_people":   { en: "from {n} people", zh: "来自 {n} 人" },
  "settle.breakdown":     { en: "Breakdown · per-person currency", zh: "明细 · 按人选币种" },
  "settle.paid_bill":     { en: "PAID THE BILL", zh: "刷了卡" },
  "settle.payid.label":   { en: "Your PayID · 收款 (AUD rail)", zh: "你的 PayID 收款(澳元通道)" },
  "settle.payid.ph":      { en: "e.g. albert@payid.com.au or 0412 345 678", zh: "如 albert@payid.com.au 或 0412 345 678" },
  "settle.group_msg":     { en: "Group message preview", zh: "群消息预览" },
  "settle.btn.send":      { en: "📤 Send to group chat", zh: "📤 发送到群聊" },
  "settle.btn.copy":      { en: "Copy", zh: "复制" },
  "settle.btn.copied":    { en: "✓ Copied", zh: "✓ 已复制" },

  // Memory
  "memory.eyebrow":       { en: "Memory", zh: "记忆" },
  "memory.btn.back":      { en: "Back to timeline", zh: "返回时间线" },
  "memory.collecting":    { en: "collecting", zh: "收款中" },
  "memory.all_settled":   { en: "✓ All settled", zh: "✓ 全部结清" },
  "memory.done":          { en: "Done.", zh: "完成。" },
  "memory.share.btn":     { en: "📲 Share with group", zh: "📲 分享给群组" },
  "memory.share.mode_link":{ en: "Live status link", zh: "实时状态链接" },
  "memory.share.mode_text":{ en: "Text summary", zh: "纯文字摘要" },
  "memory.share.mode_link_sub":{ en: "Group sees live board · everyone taps \"I paid\"", zh: "群组看到同一块板 · 大家点 \"我已支付\"" },
  "memory.share.mode_text_sub":{ en: "One-way digest · PayID inline · no link", zh: "单向消息 · 含 PayID · 不带链接" },
  "memory.send_via":      { en: "Send via", zh: "通过以下发送" },
  "memory.preview":       { en: "Preview", zh: "预览" },
  "memory.tap_paid":      { en: "Per person · tap to mark paid", zh: "每人 · 点击标记已付" },
  "memory.mark_all_paid": { en: "Mark all paid", zh: "全部标记已付" },
  "memory.btn.remind":    { en: "🔔 Send reminder", zh: "🔔 催一下" },
  "memory.btn.mark_paid": { en: "✓ Mark paid", zh: "✓ 标记已付" },
  "memory.btn.unmark":    { en: "Unmark", zh: "取消标记" },
  "memory.celeb.title":   { en: "All settled!", zh: "全部结清!" },
  "memory.celeb.sub":     { en: "Saved to your memory timeline.", zh: "已保存到你的记忆时间线。" },

  // Wallet
  "wallet.eyebrow":       { en: "Common Wallet", zh: "共享钱包" },
  "wallet.title":         { en: "One pool. Many bills.", zh: "一个池子。多张账单。" },
  "wallet.sub":           { en: "The trip kitty. The housemate fund. Everyone tops up; expenses come out of the pool.", zh: "旅行 kitty、合租基金、活动经费。每个人充值,支出从池子里扣。" },
  "wallet.balance":       { en: "POOL BALANCE", zh: "池子余额" },
  "wallet.from_n":        { en: "from {n} contributors", zh: "{n} 位贡献者" },
  "wallet.who_what":      { en: "Who put in what", zh: "谁出了多少" },
  "wallet.add_tx":        { en: "Add transaction", zh: "新增记录" },
  "wallet.tx.ph":         { en: "e.g. Bali trip kitty, week 1 grocery", zh: "如 Bali 旅行基金、第一周买菜" },
  "wallet.btn.topup":     { en: "➕ Top up", zh: "➕ 充值" },
  "wallet.btn.spend":     { en: "💸 Spend", zh: "💸 支出" },
  "wallet.activity":      { en: "Activity", zh: "活动记录" },
  "wallet.empty":         { en: "No activity yet. Top up to start the pool.", zh: "还没有记录。充值以开启池子。" },

  // Reconcile banner (Capture)
  "reconcile.match.title":{ en: "Matches receipt total", zh: "与小票总额匹配" },
  "reconcile.over":       { en: "Over by", zh: "多算了" },
  "reconcile.short":      { en: "Short by", zh: "少算了" },
  "reconcile.parsed":     { en: "Parsed", zh: "已解析" },
  "reconcile.receipt_says":{ en: "Receipt says", zh: "小票显示" },
  "reconcile.hint":       { en: "AI may have missed some lines. Add another photo of the same receipt, or proceed and edit manually.", zh: "AI 可能漏了几行。可以追加照片,或直接进入编辑修正。" },

  // Common
  "common.cancel":        { en: "Cancel", zh: "取消" },
  "common.save":          { en: "Save", zh: "保存" },
  "common.add":           { en: "Add item", zh: "添加" },
  "common.next":          { en: "Next", zh: "下一步" },
};

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, fallback?: string) => string;
}

const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    if (typeof localStorage !== "undefined") {
      const stored = localStorage.getItem(STORAGE_KEY) as Lang | null;
      if (stored === "en" || stored === "zh") return stored;
    }
    if (typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("zh")) return "zh";
    return "en";
  });

  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  }, [lang]);

  function setLang(l: Lang) {
    setLangState(l);
    try { localStorage.setItem(STORAGE_KEY, l); } catch { /* ignore */ }
  }

  function t(key: string, fallback?: string): string {
    const entry = T[key];
    if (!entry) return fallback ?? key;
    return entry[lang] ?? entry.en ?? fallback ?? key;
  }

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export function useT() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useT must be used inside <I18nProvider>");
  return ctx;
}
