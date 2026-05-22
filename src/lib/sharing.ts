/**
 * Sharing — multi-platform deep links + URL-encoded state.
 *
 * The status board lives at /status?d=<base64url-encoded-json>. Anyone with
 * the link sees the same snapshot in any chat app's in-app browser.
 * MVP is read-only sync; phase-2 would broadcast via WebSocket / Supabase.
 */
import type { HistoryEntry, Person, TrustLevel } from "./types";

export interface StatusSnapshot {
  v: 1;
  entry: HistoryEntry;
  squad: Person[];
  payIdAud?: string;
  fxRate: number;
  /** Backend room ID — when set, /status uses live sync instead of static URL. */
  roomId?: string;
}

// base64url — URL-safe base64 without padding, works in QR codes & WeChat
function toBase64Url(s: string): string {
  return btoa(unescape(encodeURIComponent(s)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(s: string): string {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + pad;
  return decodeURIComponent(escape(atob(b64)));
}

export function encodeStatus(snap: StatusSnapshot): string {
  return toBase64Url(JSON.stringify(snap));
}

export function decodeStatus(payload: string): StatusSnapshot | null {
  try {
    const obj = JSON.parse(fromBase64Url(payload));
    if (obj?.v === 1 && obj.entry && obj.squad) return obj as StatusSnapshot;
  } catch { /* fallthrough */ }
  return null;
}

export function buildStatusUrl(snap: StatusSnapshot): string {
  // Legacy: full state encoded in URL. Still supported as a fallback.
  const origin = typeof window !== "undefined" ? window.location.origin : "https://smartsplit-demo.netlify.app";
  return `${origin}/status?d=${encodeStatus(snap)}`;
}

export function buildLiveStatusUrl(roomId: string): string {
  // New: short room ID. Both ends fetch live state from /api/sync.
  const origin = typeof window !== "undefined" ? window.location.origin : "https://smartsplit-demo.netlify.app";
  return `${origin}/status?room=${encodeURIComponent(roomId)}`;
}

// ---------------- Platform deep-links ----------------

export type BrandKey = "whatsapp" | "telegram" | "wechat" | "discord" | "imessage" | "link";

export interface SharePlatform {
  id: BrandKey;
  label: string;
  /** Returns a URL that opens the platform's share intent. */
  href: (url: string, text: string) => string;
}

export const SHARE_PLATFORMS: SharePlatform[] = [
  {
    id: "whatsapp",
    label: "WhatsApp",
    href: (url, text) => `https://wa.me/?text=${encodeURIComponent(text + "\n" + url)}`,
  },
  {
    id: "telegram",
    label: "Telegram",
    href: (url, text) => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
  },
  {
    id: "wechat",
    label: "WeChat",
    href: (url) => url, // no web intent — show QR alongside
  },
  {
    id: "imessage",
    label: "iMessage",
    href: (url, text) => `sms:&body=${encodeURIComponent(text + " " + url)}`,
  },
  {
    id: "discord",
    label: "Discord",
    href: (url) => url, // OG preview when pasted
  },
  {
    id: "link",
    label: "Copy link",
    href: (url) => url,
  },
];

// --------- "I paid" claim URL ----------
// The /status page lets a non-payer click "我已支付". That generates a
// confirmation link the host can tap in their chat to apply the update.
// Format: /memory/<id>?confirm=<personId>
export function buildClaimUrl(memoryId: string, personId: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://smartsplit-demo.netlify.app";
  return `${origin}/memory/${memoryId}?confirm=${encodeURIComponent(personId)}`;
}

// ---------------- Reminder text builders ----------------

export interface ReminderInput {
  name: string;
  amountText: string; // pre-formatted with currency
  title: string;
  payRail: string;    // "PayID: 0412..." or "微信 / 支付宝"
  remindCount: number;
  /** Relationship strength — drives tone, not amount. */
  trust?: TrustLevel;
}

/**
 * Tone matrix:
 *
 *   trust \ remindCount    0 (first)       1 (nudge)       2+ (firm)
 *   ─────────────────────────────────────────────────────────────────
 *   close                  no-ask ledger   light heads-up  gentle ask
 *   regular  (default)     friendly        nudge           firm
 *   new                    upfront link    direct          direct +
 *
 * Math is identical across bands. Only the wording changes. This is what
 * we mean by "the app does the asking, not the user" — and it's why we
 * don't classify cultures, we classify the relationship the user reports.
 */
export function buildReminderText({
  name,
  amountText,
  title,
  payRail,
  remindCount,
  trust = "regular",
}: ReminderInput): string {
  const n = Math.min(remindCount, 2);

  if (trust === "close") {
    if (n === 0) return `Quiet ledger: ${name} — ${amountText} on the tab for ${title}. No rush, settle whenever. — SmartSplit`;
    if (n === 1) return `Hey ${name} 👋 still ${amountText} on the tab from ${title}. ${payRail} when convenient.`;
    return `${name} — ${amountText} still pending from ${title}. ${payRail} when you can — appreciate it.`;
  }

  if (trust === "new") {
    if (n === 0) return `Hi ${name}, your share of ${title} comes to ${amountText}. ${payRail}. Thanks — SmartSplit`;
    if (n === 1) return `${name}, ${amountText} for ${title} still outstanding. ${payRail}.`;
    return `${name} — final reminder: ${amountText} for ${title}. ${payRail}. — SmartSplit`;
  }

  // regular
  if (n === 0) return `Hey ${name} 👋 just a heads-up — you owe ${amountText} for ${title}. ${payRail}. — SmartSplit`;
  if (n === 1) return `${name}, friendly nudge 🔔 still ${amountText} pending for ${title}. ${payRail} when you get a sec.`;
  return `${name} — third time's the charm 😅 — ${amountText} for ${title} still outstanding. ${payRail}. Cheers.`;
}

/** UI helpers */
export const TRUST_LABEL: Record<TrustLevel, string> = {
  close: "Close · 🤝",
  regular: "Regular · 👋",
  new: "New · 🤔",
};

export const TRUST_HINT: Record<TrustLevel, string> = {
  close: "Silent ledger. App won't chase.",
  regular: "Gentle nudge. Escalates slowly.",
  new: "Upfront link. Clear amount. No banter.",
};
