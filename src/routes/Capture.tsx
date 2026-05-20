import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useStore, newId } from "../lib/storage";
import { extractReceiptFromImage, extractReceiptFromText, type ParsedReceipt } from "../lib/minimax";
import { useT } from "../lib/i18n";
import { fmt } from "../lib/split";
import { AUSSIE_SAMPLES, type SampleReceipt } from "../lib/samples";
import { ReceiptCard } from "../components/ReceiptCard";
import type { Receipt } from "../lib/types";

interface ParsedSlice {
  parsed: ParsedReceipt;
  previewUrl: string | null;
  label: string;
}

interface ManualItem {
  id: string;
  name: string;
  qty: number;
  unitPriceCents: number;
  category: string;
}

const CATEGORIES = [
  "Meat & Seafood",
  "Produce",
  "Dairy & Eggs",
  "Bakery",
  "Pantry",
  "Drinks",
  "Snacks",
  "Frozen",
  "Household",
  "Personal Care",
  "Alcohol",
  "Other",
];

export default function Capture() {
  const { update } = useStore();
  const { t } = useT();
  const nav = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [showSamples, setShowSamples] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [stage, setStage] = useState<"" | "ocr" | "structure">("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [slices, setSlices] = useState<ParsedSlice[]>([]);
  const [showRaw, setShowRaw] = useState(false);
  // User-added items (when AI misses something or for one-off additions).
  const [manualItems, setManualItems] = useState<ManualItem[]>([]);
  // Items the user explicitly removed from the parsed result (by ID).
  const [removedItemIds, setRemovedItemIds] = useState<Set<string>>(new Set());
  // Inline add-item form state.
  const [showAddForm, setShowAddForm] = useState(false);
  const [draft, setDraft] = useState({ name: "", amount: "", category: "Other", qty: "1" });

  // Input method picker: photo / paste / manual. Lets the user mix all three.
  type InputMode = "photo" | "paste" | "manual";
  const [mode, setMode] = useState<InputMode>("photo");
  const [pasteText, setPasteText] = useState("");

  async function parsePasted() {
    const text = pasteText.trim();
    if (!text) return;
    setError(null);
    setParsing(true);
    setStage("structure");
    setProgress(0);
    try {
      const result = await extractReceiptFromText(text, (_s, p) => setProgress(p));
      setSlices((prev) => [
        ...prev,
        { parsed: result, previewUrl: null, label: `Pasted text ${prev.length + 1}` },
      ]);
      setPasteText("");
    } catch (e: unknown) {
      console.error("[SmartSplit] paste parse failed", e);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setParsing(false);
      setStage("");
    }
  }

  async function onFiles(files: FileList | File[]) {
    setError(null);
    const list = Array.from(files);
    if (list.length === 0) return;
    setParsing(true);
    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      setStage("ocr");
      setProgress(0);
      try {
        const result = await extractReceiptFromImage(file, (s, p) => {
          setStage(s);
          setProgress(p);
        });
        const url = URL.createObjectURL(file);
        setSlices((prev) => [
          ...prev,
          { parsed: result, previewUrl: url, label: file.name || `Receipt ${prev.length + 1}` },
        ]);
      } catch (e: unknown) {
        console.error("[SmartSplit] capture failed", e);
        setError(e instanceof Error ? e.message : String(e));
        break;
      }
    }
    setParsing(false);
    setStage("");
  }

  function loadSample(sample: SampleReceipt) {
    const parsedSample: ParsedReceipt = {
      ...sample.data,
      elapsedMs: 0,
      source: "sample",
    };
    setSlices((prev) => [
      ...prev,
      { parsed: parsedSample, previewUrl: null, label: sample.vendor },
    ]);
    setError(null);
  }

  function removeSlice(idx: number) {
    setSlices((prev) => prev.filter((_, i) => i !== idx));
  }

  function clearAll() {
    setSlices([]);
    setError(null);
    setManualItems([]);
    setRemovedItemIds(new Set());
    setOverrides({});
    setEditingId(null);
    setShowAddForm(false);
  }

  function removeParsedItem(itemId: string) {
    setRemovedItemIds((prev) => {
      const next = new Set(prev);
      next.add(itemId);
      return next;
    });
  }

  function removeManualItem(itemId: string) {
    setManualItems((prev) => prev.filter((m) => m.id !== itemId));
  }

  function addManualItem() {
    const name = draft.name.trim();
    // Allow negative amounts for discounts. Reject only zero.
    const cents = Math.round(parseFloat(draft.amount || "0") * 100);
    const qty = Math.max(1, parseInt(draft.qty || "1", 10));
    if (!name || cents === 0 || Number.isNaN(cents)) return;
    setManualItems((prev) => [
      ...prev,
      { id: newId("m"), name, qty, unitPriceCents: cents, category: draft.category },
    ]);
    setDraft({ name: "", amount: "", category: draft.category, qty: "1" });
    setShowAddForm(false);
  }

  // Inline edit: stable editedOverrides keyed by item ID.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({ name: "", amount: "", qty: "1", category: "Other" });
  const [overrides, setOverrides] = useState<Record<string, Partial<ManualItem>>>({});

  function startEdit(itemId: string, name: string, qty: number, amount: number, category: string) {
    setEditingId(itemId);
    setEditDraft({
      name,
      qty: String(qty),
      amount: (amount / 100).toFixed(2),
      category,
    });
  }
  function saveEdit() {
    if (!editingId) return;
    const name = editDraft.name.trim();
    const cents = Math.round(parseFloat(editDraft.amount || "0") * 100);
    const qty = Math.max(1, parseInt(editDraft.qty || "1", 10));
    if (!name || cents === 0 || Number.isNaN(cents)) return;
    // If editing a manual item, just mutate it directly.
    if (editingId.startsWith("m_")) {
      setManualItems((prev) =>
        prev.map((m) => m.id === editingId ? { ...m, name, qty, unitPriceCents: cents, category: editDraft.category } : m),
      );
    } else {
      setOverrides((prev) => ({
        ...prev,
        [editingId]: { name, qty, unitPriceCents: cents, category: editDraft.category },
      }));
    }
    setEditingId(null);
  }
  function cancelEdit() { setEditingId(null); }

  // Aggregate all slices into a single receipt.
  const aggregated = aggregate(slices);

  function confirmAndContinue() {
    if (!aggregated) return;
    update((s) => ({ ...s, receipt: aggregated }));
    nav("/squad");
  }

  function aggregate(input: ParsedSlice[]): Receipt | null {
    if (input.length === 0 && manualItems.length === 0) return null;
    const items: Receipt["items"] = [];
    let serviceFeeSum = 0;
    let subtotalSum = 0;
    input.forEach((slice, sliceIdx) => {
      // Build with stable IDs so removedItemIds can address them.
      const sliceItemsWithIds = slice.parsed.items.map((it, j) => ({
        ...it,
        // Deterministic ID per slice+position so removal survives re-renders.
        stableId: `s${sliceIdx}_i${j}`,
      }));
      const kept = sliceItemsWithIds.filter((it) => !removedItemIds.has(it.stableId));
      kept.forEach((it) => {
        const ov = overrides[it.stableId] ?? {};
        const finalName = ov.name ?? it.name;
        const finalQty = ov.qty ?? it.qty;
        const finalCents = ov.unitPriceCents ?? it.unitPriceCents;
        const finalCat = ov.category ?? it.category ?? "Other";
        const sub = finalQty * finalCents;
        subtotalSum += sub;
        items.push({
          id: it.stableId,
          name: finalName,
          qty: finalQty,
          unitPriceCents: finalCents,
          category: finalCat,
          sourceReceiptIndex: sliceIdx,
          consumerIds: [],
        });
      });
      // Service fee remains tied to the original slice subtotal.
      const origSliceSubtotal = sliceItemsWithIds.reduce((sum, it) => sum + it.qty * it.unitPriceCents, 0);
      serviceFeeSum += Math.round(origSliceSubtotal * (slice.parsed.serviceFeeRate ?? 0));
    });
    // Append manual items at the end.
    manualItems.forEach((m) => {
      const sub = m.qty * m.unitPriceCents;
      subtotalSum += sub;
      items.push({
        id: m.id,
        name: m.name,
        qty: m.qty,
        unitPriceCents: m.unitPriceCents,
        category: m.category,
        consumerIds: [],
      });
    });
    // Blended service fee rate so downstream math still works.
    const blendedRate = subtotalSum > 0 ? serviceFeeSum / subtotalSum : 0;
    const placeName = input
      .map((s) => s.parsed.placeName)
      .filter(Boolean)
      .join(" + ") || undefined;
    const title = input.length === 0
      ? "Manual receipt"
      : input.length === 1
        ? (input[0].parsed.title ?? "Receipt")
        : `${input.length} receipts · combined`;
    return {
      id: newId("r"),
      title,
      placeName,
      capturedAt: new Date().toISOString(),
      serviceFeeRate: blendedRate,
      prepaidDepositCents: 0,
      items,
    };
  }

  // Group aggregated items by category for the long-receipt preview UI.
  type ItemList = NonNullable<typeof aggregated>["items"];
  const grouped: Record<string, ItemList> | null = (() => {
    if (!aggregated) return null;
    const out: Record<string, ItemList> = {};
    for (const it of aggregated.items) {
      const cat = it.category ?? "Other";
      (out[cat] ??= []).push(it);
    }
    return out;
  })();

  const totalItems = aggregated?.items.length ?? 0;
  const totalCents = aggregated?.items.reduce(
    (sum, it) => sum + it.qty * it.unitPriceCents,
    0,
  ) ?? 0;
  const groupedKeys = grouped ? Object.keys(grouped).length : 0;

  return (
    <>
      <section>
        <p className="eyebrow">{t("capture.eyebrow")}</p>
        <h1 className="h1">{t("capture.title")}</h1>
        <p className="subtle" style={{ marginTop: 10 }}>
          {t("capture.sub")}
        </p>
      </section>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        style={{ display: "none" }}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) onFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Input mode picker — segmented control */}
      <div className="mode-picker">
        {([
          { id: "photo",  emoji: "📸", label: t("capture.mode.photo") },
          { id: "paste",  emoji: "📝", label: t("capture.mode.paste") },
          { id: "manual", emoji: "✏️", label: t("capture.mode.manual") },
        ] as const).map((m) => (
          <button
            key={m.id}
            className={`mode-picker__opt${mode === m.id ? " active" : ""}`}
            onClick={() => setMode(m.id)}
          >
            <span className="mode-picker__emoji">{m.emoji}</span>
            <span className="mode-picker__label">{m.label}</span>
          </button>
        ))}
      </div>

      {/* Photo mode */}
      {mode === "photo" && (
        <button
          className="btn primary block"
          onClick={() => inputRef.current?.click()}
          disabled={parsing}
        >
          📸 {parsing
            ? "Reading receipt…"
            : slices.length === 0
              ? t("capture.btn.photo")
              : `${t("capture.btn.photo_more")} (${slices.length})`}
        </button>
      )}

      {/* Paste mode */}
      {mode === "paste" && (
        <section className="card" style={{ padding: 14 }}>
          <p className="eyebrow">{t("capture.paste.label")}</p>
          <p className="subtle" style={{ fontSize: 12, marginTop: 4, marginBottom: 10 }}>
            {t("capture.paste.hint")}
          </p>
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={"Example:\nWonton Noodle  $23.99\nCobra Maple Bacon  $14.99\n..."}
            rows={6}
            style={{
              width: "100%",
              padding: "10px 12px",
              fontFamily: "var(--mono)",
              fontSize: 13,
              border: "1px solid var(--line)",
              borderRadius: 10,
              background: "var(--paper)",
              resize: "vertical",
              lineHeight: 1.55,
            }}
          />
          <button
            className="btn primary block"
            style={{ marginTop: 10 }}
            disabled={!pasteText.trim() || parsing}
            onClick={parsePasted}
          >
            🧠 {parsing ? "Parsing…" : t("capture.btn.parse")}
          </button>
        </section>
      )}

      {/* Manual mode entry point — shows form below the picker */}
      {mode === "manual" && !showAddForm && (
        <button
          className="btn primary block"
          onClick={() => setShowAddForm(true)}
        >
          {t("capture.manual.first")}
        </button>
      )}

      {parsing && (
        <div className="status">
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <span>
              {stage === "ocr" ? "👁️  Reading pixels (on-device)" : "🧠  Structuring with cloud LLM"}
            </span>
            <span>{Math.round(progress * 100)}%</span>
          </div>
          <div style={{ height: 6, background: "var(--soft)", borderRadius: 999 }}>
            <div
              style={{
                width: `${Math.round(progress * 100)}%`,
                height: "100%",
                background: stage === "ocr" ? "var(--coral)" : "var(--green)",
                borderRadius: 999,
                transition: "width 0.2s",
              }}
            />
          </div>
        </div>
      )}

      {error && (
        <div className="status error">
          ⚠️ {error}
          <div style={{ marginTop: 6, fontSize: 12 }}>
            Photo capture is still a moving target — tap a sample below to run the rest of the demo.
          </div>
        </div>
      )}

      {/* Receipt thumbnail strip */}
      {slices.length > 0 && (
        <section>
          {/* Reconciliation banner — does the parsed total match what's printed on the receipt? */}
          {(() => {
            // Collect expected totals from every slice and sum them.
            const expectedTotals = slices
              .map((s) => s.parsed.expectedTotalCents)
              .filter((v): v is number => typeof v === "number");
            const expectedCount = slices
              .map((s) => s.parsed.expectedItemCount)
              .filter((v): v is number => typeof v === "number")
              .reduce((a, b) => a + b, 0);
            if (expectedTotals.length === 0) return null;
            const expectedSum = expectedTotals.reduce((a, b) => a + b, 0);
            const delta = totalCents - expectedSum;
            const absDelta = Math.abs(delta);
            const tolerance = 100; // $1
            if (absDelta <= tolerance) {
              return (
                <div className="reconcile reconcile--ok">
                  <span className="reconcile__icon">✓</span>
                  <div>
                    <strong>Matches receipt total</strong>
                    <div>
                      Parsed {totalItems} items · {fmt(totalCents)}
                      {expectedCount > 0 && ` · receipt says ${expectedCount} items, ${fmt(expectedSum)}`}
                    </div>
                  </div>
                </div>
              );
            }
            return (
              <div className="reconcile reconcile--warn">
                <span className="reconcile__icon">⚠️</span>
                <div>
                  <strong>{delta > 0 ? "Over by " : "Short by "}{fmt(absDelta)}</strong>
                  <div>
                    Parsed: {totalItems} items · {fmt(totalCents)}<br />
                    Receipt says: {expectedCount || "?"} items · {fmt(expectedSum)}
                    <br />
                    <span style={{ fontSize: 11 }}>
                      AI may have missed some lines. Add another photo of the same receipt, or proceed and edit manually.
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="row between" style={{ alignItems: "baseline" }}>
            <p className="eyebrow">
              {slices.length === 1
                ? "1 receipt loaded"
                : `${slices.length} receipts combined`}
              {" · "}
              {totalItems} items
              {" · "}
              {fmt(totalCents)}
            </p>
            <button
              className="debug-toggle"
              onClick={clearAll}
              style={{ color: "var(--coral)" }}
            >
              Clear all
            </button>
          </div>
          <div className="receipt-strip">
            {slices.map((s, i) => (
              <div key={i} className="receipt-strip__thumb">
                {s.previewUrl ? (
                  <img src={s.previewUrl} alt={s.label} />
                ) : (
                  <div className="receipt-strip__placeholder">🧾</div>
                )}
                <div className="receipt-strip__caption">
                  <div className="receipt-strip__name">{s.label}</div>
                  <div className="receipt-strip__sub">
                    {s.parsed.items.length} items · {fmt(s.parsed.items.reduce((sum, it) => sum + it.qty * it.unitPriceCents, 0))}
                  </div>
                </div>
                <button
                  className="receipt-strip__remove"
                  onClick={() => removeSlice(i)}
                  aria-label="Remove"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Manual-mode form when nothing parsed yet */}
      {mode === "manual" && slices.length === 0 && manualItems.length === 0 && showAddForm && (
        <section className="card" style={{ borderColor: "var(--coral)", borderWidth: 2 }}>
          <p className="eyebrow" style={{ color: "var(--coral)" }}>📝 Add the first item</p>
          <p className="subtle" style={{ fontSize: 12, marginTop: 4, marginBottom: 10 }}>
            Type the name and amount. Use a negative number for a discount.
          </p>
          <input
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            placeholder="Item name"
            style={{ width: "100%", padding: "10px 12px", marginBottom: 8, border: "1px solid var(--line)", borderRadius: 8, fontSize: 14, background: "var(--paper)" }}
          />
          <div className="row" style={{ gap: 8, marginBottom: 8 }}>
            <input
              value={draft.qty}
              onChange={(e) => setDraft({ ...draft, qty: e.target.value.replace(/\D/g, "") })}
              placeholder="Qty"
              inputMode="numeric"
              style={{ width: 70, padding: "10px 12px", border: "1px solid var(--line)", borderRadius: 8, fontSize: 14, background: "var(--paper)", textAlign: "center" }}
            />
            <input
              value={draft.amount}
              onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
              placeholder="Amount (e.g. 12.99 or -6.00)"
              inputMode="decimal"
              style={{ flex: 1, padding: "10px 12px", border: "1px solid var(--line)", borderRadius: 8, fontSize: 14, background: "var(--paper)", textAlign: "right", fontVariantNumeric: "tabular-nums" }}
            />
          </div>
          <select
            value={draft.category}
            onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            style={{ width: "100%", padding: "10px 12px", marginBottom: 10, border: "1px solid var(--line)", borderRadius: 8, fontSize: 14, background: "var(--paper)" }}
          >
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn ghost grow" onClick={() => { setShowAddForm(false); setDraft({ name: "", amount: "", category: "Other", qty: "1" }); }}>
              Cancel
            </button>
            <button
              className="btn coral grow"
              disabled={!draft.name.trim() || isNaN(parseFloat(draft.amount)) || parseFloat(draft.amount) === 0}
              onClick={addManualItem}
            >
              Add item
            </button>
          </div>
        </section>
      )}

      {/* Aggregated preview, grouped by category */}
      {aggregated && grouped && (
        <section>
          <p className="eyebrow">
            Parsed · {groupedKeys} categories · {totalItems} items
          </p>
          <h2 className="h2">{aggregated.title}</h2>
          {aggregated.placeName && <p className="subtle">{aggregated.placeName}</p>}

          <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 14 }}>
            {Object.entries(grouped).map(([cat, items]) => {
              const catTotal = items.reduce((s, it) => s + it.qty * it.unitPriceCents, 0);
              return (
                <div key={cat}>
                  <div className="category-header">
                    <span>{cat}</span>
                    <span style={{ color: "var(--muted)", fontWeight: 500 }}>
                      {items.length} items · {fmt(catTotal)}
                    </span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
                    {items.map((it) => {
                      const isManual = it.id.startsWith("m_");
                      const isEditing = editingId === it.id;
                      const isEdited = !isManual && it.id in overrides;
                      const isNegative = it.unitPriceCents < 0;

                      if (isEditing) {
                        return (
                          <div key={it.id} className="card" style={{ borderColor: "var(--coral)", padding: 12 }}>
                            <p className="eyebrow" style={{ color: "var(--coral)" }}>Editing item</p>
                            <input
                              value={editDraft.name}
                              onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                              placeholder="Item name"
                              style={{ width: "100%", padding: "8px 10px", marginTop: 6, border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, background: "var(--paper)" }}
                            />
                            <div className="row" style={{ gap: 6, marginTop: 6 }}>
                              <input
                                value={editDraft.qty}
                                onChange={(e) => setEditDraft({ ...editDraft, qty: e.target.value.replace(/\D/g, "") })}
                                inputMode="numeric"
                                style={{ width: 60, padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, background: "var(--paper)", textAlign: "center" }}
                              />
                              <input
                                value={editDraft.amount}
                                onChange={(e) => setEditDraft({ ...editDraft, amount: e.target.value })}
                                inputMode="decimal"
                                placeholder="11.99 or -6.00"
                                style={{ flex: 1, padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, background: "var(--paper)", textAlign: "right", fontVariantNumeric: "tabular-nums" }}
                              />
                              <select
                                value={editDraft.category}
                                onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value })}
                                style={{ flex: 1, padding: "8px 6px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 12, background: "var(--paper)" }}
                              >
                                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                              </select>
                            </div>
                            <div className="row" style={{ gap: 6, marginTop: 8 }}>
                              <button className="btn ghost grow" onClick={cancelEdit}>Cancel</button>
                              <button className="btn coral grow" onClick={saveEdit}>Save</button>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div key={it.id} className="item-row" style={{ padding: "8px 12px" }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="name" style={{ fontSize: 13 }}>
                              {isManual && <span style={{ color: "var(--coral)", marginRight: 4 }}>📝</span>}
                              {isEdited && !isManual && <span style={{ color: "var(--green)", marginRight: 4 }}>✎</span>}
                              {it.name}
                            </div>
                            <div className="qty">
                              × {it.qty}
                              {!isManual && it.sourceReceiptIndex !== undefined && slices.length > 1 &&
                                ` · #${(it.sourceReceiptIndex ?? 0) + 1}`}
                              {isManual && " · manual"}
                              {isEdited && !isManual && " · edited"}
                              {isNegative && " · discount"}
                            </div>
                          </div>
                          <div
                            className="price"
                            style={{ marginRight: 6, color: isNegative ? "var(--coral)" : undefined }}
                          >
                            {fmt(it.qty * it.unitPriceCents)}
                          </div>
                          <button
                            className="item-row__remove"
                            aria-label="Edit item"
                            onClick={() => startEdit(it.id, it.name, it.qty, it.unitPriceCents, it.category ?? "Other")}
                            style={{ marginRight: 4, color: "var(--green)", fontSize: 13 }}
                          >
                            ✎
                          </button>
                          <button
                            className="item-row__remove"
                            aria-label="Remove item"
                            onClick={() => isManual ? removeManualItem(it.id) : removeParsedItem(it.id)}
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Manual add item */}
          {!showAddForm ? (
            <button
              className="btn ghost block"
              style={{ marginTop: 14 }}
              onClick={() => setShowAddForm(true)}
            >
              {t("capture.btn.add_missing")}
            </button>
          ) : (
            <section className="card" style={{ marginTop: 14, borderColor: "var(--coral)", borderWidth: 2 }}>
              <p className="eyebrow" style={{ color: "var(--coral)" }}>📝 Add a missing item</p>
              <p className="subtle" style={{ fontSize: 12, marginTop: 4, marginBottom: 10 }}>
                AI missed something? Tell us — it'll join the list before you continue.
              </p>
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="Item name (e.g. Yakiniku set)"
                style={{
                  width: "100%", padding: "10px 12px", marginBottom: 8,
                  border: "1px solid var(--line)", borderRadius: 8, fontSize: 14,
                  background: "var(--paper)",
                }}
              />
              <div className="row" style={{ gap: 8, marginBottom: 8 }}>
                <input
                  value={draft.qty}
                  onChange={(e) => setDraft({ ...draft, qty: e.target.value.replace(/\D/g, "") })}
                  placeholder="Qty"
                  inputMode="numeric"
                  style={{
                    width: 70, padding: "10px 12px",
                    border: "1px solid var(--line)", borderRadius: 8, fontSize: 14,
                    background: "var(--paper)", textAlign: "center",
                  }}
                />
                <input
                  value={draft.amount}
                  onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
                  placeholder="Amount (e.g. 12.99 or -6.00 for discount)"
                  inputMode="decimal"
                  style={{
                    flex: 1, padding: "10px 12px",
                    border: "1px solid var(--line)", borderRadius: 8, fontSize: 14,
                    background: "var(--paper)", textAlign: "right",
                    fontVariantNumeric: "tabular-nums",
                  }}
                />
              </div>
              <select
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                style={{
                  width: "100%", padding: "10px 12px", marginBottom: 10,
                  border: "1px solid var(--line)", borderRadius: 8, fontSize: 14,
                  background: "var(--paper)",
                }}
              >
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <div className="row" style={{ gap: 8 }}>
                <button
                  className="btn ghost grow"
                  onClick={() => { setShowAddForm(false); setDraft({ name: "", amount: "", category: "Other", qty: "1" }); }}
                >
                  Cancel
                </button>
                <button
                  className="btn coral grow"
                  disabled={!draft.name.trim() || isNaN(parseFloat(draft.amount)) || parseFloat(draft.amount) === 0}
                  onClick={addManualItem}
                >
                  Add item
                </button>
              </div>
            </section>
          )}

          {slices[0]?.parsed.rawText && (
            <>
              <button className="debug-toggle" onClick={() => setShowRaw((v) => !v)}>
                {showRaw ? "Hide" : "Show"} raw OCR text (debug)
              </button>
              {showRaw && <pre className="debug-block">{slices[0].parsed.rawText}</pre>}
            </>
          )}

          <button className="btn primary block" style={{ marginTop: 16 }} onClick={confirmAndContinue}>
            {t("capture.btn.continue")}
          </button>
        </section>
      )}

      {/* Samples — collapsed by default to keep focus on the main flow. */}
      <button
        className="btn ghost block demo-hide"
        onClick={() => setShowSamples((v) => !v)}
        style={{ fontSize: 13 }}
      >
        {showSamples ? `× ${t("capture.btn.hide_samples")}` : `🛒 ${t("capture.btn.try_samples")}`}
      </button>
      {showSamples && (
        <section className="sample-picker">
          {AUSSIE_SAMPLES.map((s) => (
            <ReceiptCard key={s.id} sample={s} onUse={() => { loadSample(s); setShowSamples(false); }} />
          ))}
        </section>
      )}
    </>
  );
}
