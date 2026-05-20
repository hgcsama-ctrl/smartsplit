/**
 * Two-stage receipt pipeline:
 *   1. Tesseract.js OCR runs in the browser on the receipt photo → raw text.
 *   2. MiniMax-M2.7 (text-only) turns raw OCR text → structured JSON items.
 *
 * MiniMax chat endpoint is text-only, so we keep vision local.
 * Pass `null` for `file` to skip both stages and return a canned sample.
 */
import Tesseract from "tesseract.js";

export interface ParsedItem {
  name: string;
  qty: number;
  unitPriceCents: number;
  /** AI-assigned category for grouping long receipts. */
  category?: string;
}

export interface ParsedReceipt {
  title?: string;
  placeName?: string;
  serviceFeeRate?: number;
  items: ParsedItem[];
  elapsedMs: number;
  source: "minimax" | "sample" | "ocr-only";
  /** OCR raw text — useful for the demo "show the AI's working" reveal. */
  rawText?: string;
  /** Receipt's own claimed total ($703.98 on a Costco) — used for reconciliation. */
  expectedTotalCents?: number;
  /** Receipt's own claimed item count ("Items Sold: 33") — also for reconciliation. */
  expectedItemCount?: number;
}

const SAMPLE: Omit<ParsedReceipt, "elapsedMs" | "source"> = {
  title: "Chin Chin · birthday dinner",
  placeName: "Melbourne CBD, VIC",
  serviceFeeRate: 0.1,
  items: [
    { name: "Shared table charge", qty: 4, unitPriceCents: 1000 },
    { name: "Wagyu set", qty: 2, unitPriceCents: 6000 },
    { name: "Sashimi platter", qty: 1, unitPriceCents: 5000 },
    { name: "House wine", qty: 2, unitPriceCents: 3500 },
    { name: "Mocktails", qty: 2, unitPriceCents: 2000 },
    { name: "Dessert", qty: 4, unitPriceCents: 800 },
  ],
};

const SYSTEM_PROMPT = `You are a strict JSON receipt parser. Output MUST start with "{" and end with "}". No <think>, no prose, no markdown.

Shape:
{"title":"...","placeName":"..."|null,"serviceFeeRate":0,"expectedTotalCents":12345,"expectedItemCount":10,"items":[{"name":"...","qty":1,"unitPriceCents":1234,"category":"Other"}]}

expectedTotalCents = the receipt's OWN printed TOTAL (look for "TOTAL", "TOTAL(INCL GST)", "AUD") in integer cents.
expectedItemCount = receipt's OWN "Items Sold:" or "Number of items" count, integer. Omit field if not printed on receipt.

PARSING THE OCR LAYOUT:
Receipt OCR text often pairs each item across TWO lines:
  Line A: "ITEM NAME" (in caps, sometimes with size like "300G" or "30PK")
  Line B: "<item-code>  <qty>x  <unit-price>  <line-total>"  e.g. "38679 1x 23.99 23.99"
Item B always follows item A. PAIR THEM UP.

Examples to learn from:
  36CT WONTON NOODLE
  38679   1x   23.99   23.99
  → {"name":"36CT Wonton Noodle","qty":1,"unitPriceCents":2399,"category":"Pantry"}

  COBRA MAPLE BACON
  122007  1x   14.99   14.99
  → {"name":"Cobra Maple Bacon","qty":1,"unitPriceCents":1499,"category":"Meat & Seafood"}

  TPD COCO EARTH MCT
  268255  1x   6.09    28.99 &
  → {"name":"TPD Coco Earth MCT","qty":1,"unitPriceCents":2899,"category":"Pantry"}
  (When unit-price and line-total differ, use the LINE-TOTAL as unitPriceCents and qty 1.)

Rules:
- unitPriceCents = integer cents from the LINE-TOTAL column (e.g. 23.99 -> 2399).
- Negative amounts (ending in "-") are discounts — represent as a separate item with negative unitPriceCents.
- Drop lines that are subtotal / tax / total / payment / surcharge / change / cash / GST / approval / card / reference / terminal.
- If a price is unreadable, omit the item.
- category MUST be one of: "Meat & Seafood", "Produce", "Dairy & Eggs", "Bakery", "Pantry", "Drinks", "Snacks", "Frozen", "Household", "Personal Care", "Alcohol", "Other".
- Process EVERY pair you see — don't skip items.
- If you cannot read ANY items, return {"title":"Unreadable","items":[],"serviceFeeRate":0}.
- Output JSON ONLY. First character must be "{". Last character must be "}".`;

async function runOcr(file: File, onProgress?: (p: number) => void): Promise<string> {
  console.log("[SmartSplit] Tesseract starting on", file.name, file.type, file.size);
  try {
    const { data } = await Tesseract.recognize(file, "eng", {
      logger: (m) => {
        console.log("[Tesseract]", m.status, m.progress);
        if (m.status === "recognizing text" && onProgress) onProgress(m.progress);
      },
    });
    const text = data.text.trim();
    console.log("[SmartSplit] OCR raw text\n" + text);
    return text;
  } catch (e) {
    console.error("[SmartSplit] Tesseract failed", e);
    throw new Error(
      `OCR failed: ${e instanceof Error ? e.message : String(e)}. ` +
      `Try a flatter, well-lit shot — or tap a sample receipt below.`,
    );
  }
}

function extractJson(content: string): unknown {
  // M2.7 reasoning models stuff their chain of thought in <think>/<thinking>
  // before the JSON. Strip them. Then scan from the end for a balanced
  // {...} so we get the final answer, not a JSON snippet quoted in thinking.
  let s = content
    // Match unclosed <think> too — happens when the model runs out of tokens
    // mid-reasoning before reaching the JSON output.
    .replace(/<thinking>[\s\S]*?(<\/thinking>|$)/gi, "")
    .replace(/<think>[\s\S]*?(<\/think>|$)/gi, "")
    .replace(/```(?:json)?/gi, "")
    .replace(/```/g, "")
    .trim();

  // Optimistic: whole string parses cleanly.
  try { return JSON.parse(s); } catch { /* fall through */ }

  // Walk back from each `}` looking for the matching `{`.
  for (let end = s.length - 1; end >= 0; end--) {
    if (s[end] !== "}") continue;
    let depth = 0;
    for (let start = end; start >= 0; start--) {
      const ch = s[start];
      if (ch === "}") depth++;
      else if (ch === "{") {
        depth--;
        if (depth === 0) {
          try {
            return JSON.parse(s.slice(start, end + 1));
          } catch {
            break; // not valid JSON; keep scanning for an earlier `}`
          }
        }
      }
    }
  }
  // If we got here, content was probably stuck in a <think> block.
  const wasThinking = /<think(?:ing)?>/.test(content);
  if (wasThinking) {
    throw new Error(
      "Cloud LLM was still reasoning when the response ended (OCR text may be too noisy). " +
      "Try a clearer photo, or use a sample receipt below.",
    );
  }
  throw new Error(
    `Cloud LLM response contained no JSON object. Got: "${content.slice(0, 200)}${content.length > 200 ? "…" : ""}"`,
  );
}

/**
 * Qwen (DashScope) — OpenAI-compatible endpoint, 1M tokens/day on free tier.
 * Falls back to MiniMax if no Qwen key configured.
 */
async function structureWithQwen(rawText: string): Promise<Omit<ParsedReceipt, "elapsedMs" | "source" | "rawText">> {
  const key = import.meta.env.VITE_QWEN_KEY as string | undefined;
  if (!key) throw new Error("VITE_QWEN_KEY not set");

  const endpoint = "/qwen-api/v1/chat/completions";
  const payload = {
    // qwen-plus: stronger than turbo, still free-tier eligible.
    // Handles Costco-style 33-item two-line layouts reliably.
    model: "qwen-plus",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: `Receipt OCR text below. Pair each item-name line with the immediately-following code-qty-price line. Output JSON only, starting with {. Process EVERY pair.\n\n${rawText}` },
    ],
    temperature: 0,
    top_p: 0.9,
    max_tokens: 8192,
    response_format: { type: "json_object" },
  };
  console.log("[SmartSplit] Qwen request", payload.model, "OCR chars:", rawText.length);

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify(payload),
  });

  const responseText = await res.text();
  console.log("[SmartSplit] Qwen response", res.status, responseText.slice(0, 300));

  if (res.status === 429) {
    throw new Error("__RATE_LIMIT__:Qwen daily quota exhausted. Using local parser.");
  }
  if (!res.ok) throw new Error(`Qwen ${res.status}: ${responseText.slice(0, 240)}`);

  const json: { choices?: Array<{ message?: { content?: string } }> } = JSON.parse(responseText);
  const content = json?.choices?.[0]?.message?.content;
  if (!content) throw new Error("Qwen response had no message content");

  const obj = extractJson(content) as {
    title?: string;
    placeName?: string | null;
    serviceFeeRate?: number;
    expectedTotalCents?: number;
    expectedItemCount?: number;
    items?: Array<{ name?: string; qty?: number; unitPriceCents?: number; category?: string }>;
  };
  return {
    title: obj.title ?? undefined,
    placeName: obj.placeName ?? undefined,
    serviceFeeRate: typeof obj.serviceFeeRate === "number" ? obj.serviceFeeRate : 0,
    expectedTotalCents: typeof obj.expectedTotalCents === "number" ? Math.round(obj.expectedTotalCents) : undefined,
    expectedItemCount: typeof obj.expectedItemCount === "number" ? Math.round(obj.expectedItemCount) : undefined,
    items: Array.isArray(obj.items)
      ? obj.items
          .filter((it): it is { name: string; qty?: number; unitPriceCents: number; category?: string } =>
            !!it && typeof it.name === "string" && typeof it.unitPriceCents === "number")
          .map((it) => ({
            name: it.name,
            qty: Math.max(1, Math.floor(it.qty ?? 1)),
            unitPriceCents: Math.round(it.unitPriceCents),
            category: typeof it.category === "string" ? it.category : "Other",
          }))
      : [],
  };
}

async function structureWithMiniMax(rawText: string): Promise<Omit<ParsedReceipt, "elapsedMs" | "source" | "rawText">> {
  const key = import.meta.env.VITE_MINIMAX_KEY as string | undefined;
  if (!key) throw new Error("VITE_MINIMAX_KEY not set");

  const payload = {
    // -highspeed variant is the non-reasoning fast path.
    // Falls back to plain M2.7 if highspeed unavailable on the plan.
    model: "MiniMax-M2.7-highspeed",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: `Receipt OCR text below. Output JSON only, starting with {.\n\n${rawText}` },
    ],
    temperature: 0,
    top_p: 0.9,
    max_tokens: 4096,
  };
  console.log("[SmartSplit] MiniMax request", payload);

  // Same path in dev (Vite proxy) and prod (Netlify _redirects).
  const endpoint = "/minimax-api/v1/chat/completions";
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify(payload),
  });

  const responseText = await res.text();
  console.log("[SmartSplit] MiniMax response", res.status, responseText);

  // Friendly 429 hint — MiniMax Starter has tight 5-hour windows.
  if (res.status === 429) {
    const match = responseText.match(/resets at ([0-9T:Z.-]+)/);
    const resetAt = match ? new Date(match[1]).toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" }) : "later today";
    throw new Error(`__RATE_LIMIT__:Cloud quota reset at ${resetAt}. Using local parser instead.`);
  }
  if (!res.ok) throw new Error(`MiniMax ${res.status}: ${responseText.slice(0, 240)}`);

  let json: { choices?: Array<{ message?: { content?: string } }> };
  try {
    json = JSON.parse(responseText);
  } catch {
    throw new Error("MiniMax returned non-JSON body");
  }
  const content = json?.choices?.[0]?.message?.content;
  if (!content) throw new Error("MiniMax response had no message content");

  const obj = extractJson(content) as {
    title?: string;
    placeName?: string | null;
    serviceFeeRate?: number;
    items?: Array<{ name?: string; qty?: number; unitPriceCents?: number }>;
  };

  return {
    title: obj.title ?? undefined,
    placeName: obj.placeName ?? undefined,
    serviceFeeRate: typeof obj.serviceFeeRate === "number" ? obj.serviceFeeRate : 0,
    items: Array.isArray(obj.items)
      ? obj.items
          .filter(
            (it): it is { name: string; qty?: number; unitPriceCents: number } =>
              !!it && typeof it.name === "string" && typeof it.unitPriceCents === "number",
          )
          .map((it: { name: string; qty?: number; unitPriceCents: number; category?: string }) => ({
            name: it.name,
            qty: Math.max(1, Math.floor(it.qty ?? 1)),
            unitPriceCents: Math.round(it.unitPriceCents),
            category: typeof it.category === "string" ? it.category : "Other",
          }))
      : [],
  };
}

/**
 * Heuristic fallback when MiniMax key is absent — parses OCR text alone.
 * Pulls lines that look like "<name> ... <price>".
 */
function structureLocally(rawText: string): Omit<ParsedReceipt, "elapsedMs" | "source" | "rawText"> {
  const items: ParsedItem[] = [];
  const lines = rawText.split(/\r?\n/);
  const priceRe = /\$?\s*(\d{1,4}(?:[.,]\d{2}))\s*$/;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || /^(sub\s*total|total|tax|gst|vat|cash|change|paid)/i.test(trimmed)) continue;
    const m = trimmed.match(priceRe);
    if (!m) continue;
    const cents = Math.round(parseFloat(m[1].replace(",", ".")) * 100);
    if (!Number.isFinite(cents) || cents <= 0) continue;
    const name = trimmed.slice(0, trimmed.length - m[0].length).replace(/[.\s]+$/, "").trim();
    if (!name) continue;
    items.push({ name, qty: 1, unitPriceCents: cents });
  }
  return {
    title: "Receipt",
    placeName: undefined,
    serviceFeeRate: 0,
    items,
  };
}

export async function extractReceiptFromImage(
  file: File | null,
  onProgress?: (stage: "ocr" | "structure", progress: number) => void,
): Promise<ParsedReceipt> {
  const started = performance.now();

  if (!file) {
    await new Promise((r) => setTimeout(r, 600));
    return { ...SAMPLE, elapsedMs: Math.round(performance.now() - started), source: "sample" };
  }

  const rawText = await runOcr(file, (p) => onProgress?.("ocr", p));
  if (!rawText) throw new Error("OCR found no text. Try a clearer photo.");

  onProgress?.("structure", 0);
  const { structured, usedFallback } = await structureRawText(rawText);
  onProgress?.("structure", 1);
  return {
    ...structured,
    elapsedMs: Math.round(performance.now() - started),
    source: usedFallback ? "ocr-only" : "minimax",
    rawText,
  };
}

/**
 * Shared LLM-fallback pipeline. Tries Qwen → MiniMax → local regex.
 * Returns either a structured receipt or throws with a useful message.
 */
async function structureRawText(
  rawText: string,
): Promise<{ structured: Omit<ParsedReceipt, "elapsedMs" | "source" | "rawText">; usedFallback: boolean }> {
  const hasQwen = !!import.meta.env.VITE_QWEN_KEY;
  const hasMinimax = !!import.meta.env.VITE_MINIMAX_KEY;

  if (!hasQwen && !hasMinimax) {
    const local = structureLocally(rawText);
    if (local.items.length === 0) {
      throw new Error("Couldn't find priced items. Add VITE_QWEN_KEY or VITE_MINIMAX_KEY for AI parsing.");
    }
    return { structured: local, usedFallback: true };
  }

  let structured: Awaited<ReturnType<typeof structureWithQwen>> | undefined;
  const errors: string[] = [];
  const providers = ([
    hasQwen    ? { name: "qwen",    fn: structureWithQwen    } : null,
    hasMinimax ? { name: "minimax", fn: structureWithMiniMax } : null,
  ].filter(Boolean) as Array<{ name: string; fn: (t: string) => Promise<typeof structured> }>);
  for (const provider of providers) {
    try {
      structured = await provider.fn(rawText);
      if (structured && structured.items.length > 0) break;
      errors.push(`${provider.name}: no items`);
      structured = undefined;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      errors.push(`${provider.name}: ${msg}`);
      console.warn(`[SmartSplit] ${provider.name} failed, trying next:`, msg);
    }
  }

  if (!structured) {
    const local = structureLocally(rawText);
    if (local.items.length === 0) {
      const friendly = errors.find((e) => e.includes("__RATE_LIMIT__"))?.replace("__RATE_LIMIT__:", "")
        ?? errors.join(" · ");
      throw new Error(`Couldn't parse this receipt. ${friendly}`);
    }
    return { structured: local, usedFallback: true };
  }
  if (structured.items.length === 0) throw new Error("No items detected — try a clearer source");
  return { structured, usedFallback: false };
}

/**
 * Parse a receipt from raw user-pasted text. Skips Tesseract entirely
 * (text is already clean). Same LLM fallback chain as photo flow.
 */
export async function extractReceiptFromText(
  rawText: string,
  onProgress?: (stage: "structure", progress: number) => void,
): Promise<ParsedReceipt> {
  const started = performance.now();
  const trimmed = rawText.trim();
  if (!trimmed) throw new Error("Paste some receipt text first.");

  onProgress?.("structure", 0);
  const { structured, usedFallback } = await structureRawText(trimmed);
  onProgress?.("structure", 1);
  return {
    ...structured,
    elapsedMs: Math.round(performance.now() - started),
    source: usedFallback ? "ocr-only" : "minimax",
    rawText: trimmed,
  };
}
