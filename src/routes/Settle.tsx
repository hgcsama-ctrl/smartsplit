import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useStore, newId } from "../lib/storage";
import { computeSplit, fmt } from "../lib/split";
import { FX_RATE_AUD_TO_CNY, defaultCurrencyFor, fmtIn, type Currency } from "../lib/fx";
import { useT } from "../lib/i18n";

const PAYID_KEY = "smartsplit:payid";
const PAYER_KEY = "smartsplit:payer";
const FX_KEY    = "smartsplit:currencyByPerson";

export default function Settle() {
  const { state, update } = useStore();
  const { t } = useT();
  const nav = useNavigate();

  const [placeName, setPlaceName] = useState(state.receipt?.placeName ?? "");
  const [depositCents, setDepositCents] = useState(state.receipt?.prepaidDepositCents ?? 0);
  const [depositPersonId, setDepositPersonId] = useState<string | "">(
    state.receipt?.prepaidByPersonId ?? "",
  );

  // The person whose card actually paid the bill at EFTPOS.
  // Defaults to whoever paid last time (persisted) or first squad member.
  const [paidByPersonId, setPaidByPersonId] = useState<string>(() => {
    const stored = localStorage.getItem(PAYER_KEY) ?? "";
    if (stored && state.squad.some((p) => p.id === stored)) return stored;
    return state.squad[0]?.id ?? "";
  });
  useEffect(() => {
    if (paidByPersonId) localStorage.setItem(PAYER_KEY, paidByPersonId);
  }, [paidByPersonId]);

  const [payID, setPayID] = useState<string>(() => localStorage.getItem(PAYID_KEY) ?? "");
  useEffect(() => localStorage.setItem(PAYID_KEY, payID), [payID]);

  const [copied, setCopied] = useState<string>("");
  const [autoSyncNotice, setAutoSyncNotice] = useState<null | { name: string; amount: number; currency: Currency }>(null);

  // Per-person preferred currency. Default by name (CJK → CNY, ASCII → AUD).
  const [currencyByPerson, setCurrencyByPerson] = useState<Record<string, Currency>>(() => {
    try {
      const raw = localStorage.getItem(FX_KEY);
      if (raw) return JSON.parse(raw);
    } catch { /* ignore */ }
    const init: Record<string, Currency> = {};
    state.squad.forEach((p) => (init[p.id] = defaultCurrencyFor(p.name)));
    return init;
  });
  useEffect(() => {
    localStorage.setItem(FX_KEY, JSON.stringify(currencyByPerson));
  }, [currencyByPerson]);

  function togglePersonCurrency(personId: string) {
    setCurrencyByPerson((prev) => ({
      ...prev,
      [personId]: prev[personId] === "CNY" ? "AUD" : "CNY",
    }));
  }

  const result = useMemo(() => {
    if (!state.receipt) return null;
    const draft = {
      ...state.receipt,
      placeName,
      prepaidDepositCents: depositCents,
      prepaidByPersonId: depositPersonId || undefined,
    };
    return computeSplit(draft, state.squad);
  }, [state.receipt, state.squad, placeName, depositCents, depositPersonId]);

  const payer = state.squad.find((p) => p.id === paidByPersonId);
  const payerName = payer?.name ?? "I";

  // Total being collected = sum of everyone else's owed amount.
  const collectingCents = useMemo(() => {
    if (!result) return 0;
    return result.perPerson
      .filter((r) => r.personId !== paidByPersonId)
      .reduce((sum, r) => sum + r.owedCents, 0);
  }, [result, paidByPersonId]);

  const groupMessage = useMemo(() => {
    if (!result || !state.receipt) return "";
    const lines = result.perPerson
      .filter((r) => r.owedCents > 0 && r.personId !== paidByPersonId)
      .map((r) => {
        const ccy = currencyByPerson[r.personId] ?? "AUD";
        // Always show both currencies so recipient can pick their rail.
        return `• ${r.name}: ${fmtIn(r.owedCents, ccy)}` +
          (ccy === "AUD" ? ` (or ${fmtIn(r.owedCents, "CNY")})` : ` (or ${fmtIn(r.owedCents, "AUD")})`);
      });
    const target = payID.trim() || "[set your PayID first]";
    const place = placeName ? ` at ${placeName}` : "";
    return [
      `🧾 ${state.receipt.title}${place}`,
      `I paid the full bill (${fmt(result.totalCents)}). Here's what you owe me:`,
      ``,
      lines.join("\n"),
      ``,
      `Total to collect: ${fmt(collectingCents)}`,
      `Pay AUD → PayID: ${target}`,
      `Pay CNY → 微信 / 支付宝(rate 1 A$ = ¥${FX_RATE_AUD_TO_CNY})`,
      `— settled via SmartSplit`,
    ].join("\n");
  }, [result, state.receipt, payID, placeName, paidByPersonId, collectingCents, currencyByPerson]);

  if (!state.receipt || !result) {
    return (
      <div className="empty">
        <div className="icon">🧾</div>
        <p>Nothing to settle yet.</p>
        <button className="btn primary" onClick={() => nav("/capture")}>
          Start a split
        </button>
      </div>
    );
  }

  function settle() {
    if (!state.receipt || !result) return;
    const memoryId = newId("h");
    update((s) => ({
      ...s,
      receipt: null,
      history: [
        {
          id: memoryId,
          title: state.receipt!.title,
          placeName: placeName || undefined,
          settledAt: new Date().toISOString(),
          totalCents: result.totalCents,
          paidByPersonId: paidByPersonId || undefined,
          perPerson: result.perPerson.map((r) => ({
            ...r,
            // Auto-settle the payer AND anyone with zero owed.
            paid: r.personId === paidByPersonId || r.owedCents === 0,
            remindCount: 0,
          })),
        },
        ...s.history,
      ],
    }));
    nav(`/memory/${memoryId}`);
  }

  async function copy(text: string, tag: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(tag);
      setTimeout(() => setCopied(""), 1500);
    } catch {
      window.prompt("Copy this:", text);
    }
  }

  async function shareGroup() {
    const data: ShareData = { title: "SmartSplit", text: groupMessage };
    try {
      if (navigator.share) {
        await navigator.share(data);
      }
    } catch {
      /* user cancelled */
    }
    // If share API didn't fire (e.g. desktop), copy to clipboard.
    if (!navigator.share) copy(groupMessage, "group");
    // Phase-2 mock: pretend a 微信支付 / PayID push hit 6s later and
    // auto-marks the first owing person as paid. Phase 2 = real bank webhook.
    if (result) {
      const firstOwing = result.perPerson.find(
        (r) => r.owedCents > 0 && r.personId !== paidByPersonId,
      );
      if (firstOwing) {
        setTimeout(() => {
          const ccy = currencyByPerson[firstOwing.personId] ?? "AUD";
          setAutoSyncNotice({
            name: firstOwing.name,
            amount: firstOwing.owedCents,
            currency: ccy,
          });
          // Auto-dismiss after 6 seconds so it doesn't hover forever
          setTimeout(() => setAutoSyncNotice(null), 6000);
        }, 6000);
      }
    }
  }

  function buildPersonRequest(personId: string, name: string, amountCents: number): string {
    const target = payID.trim() || "[set your PayID first]";
    const title = state.receipt?.title ?? "Receipt";
    const ccy = currencyByPerson[personId] ?? "AUD";
    const primary = fmtIn(amountCents, ccy);
    const other = ccy === "AUD" ? fmtIn(amountCents, "CNY") : fmtIn(amountCents, "AUD");
    const rail = ccy === "CNY"
      ? "微信 / 支付宝 (扫码我发你)"
      : `PayID: ${target}`;
    return `Hey ${name}, you owe ${primary} (or ${other}) for ${title}. ${rail}. — sent via SmartSplit`;
  }

  return (
    <>
      {autoSyncNotice && (
        <div className="auto-sync-toast">
          <div className="auto-sync-toast__icon">{autoSyncNotice.currency === "CNY" ? "💸" : "🏦"}</div>
          <div className="auto-sync-toast__body">
            <div className="auto-sync-toast__title">
              {autoSyncNotice.currency === "CNY" ? "微信支付到账" : "PayID payment received"} · {fmtIn(autoSyncNotice.amount, autoSyncNotice.currency)}
            </div>
            <div className="auto-sync-toast__sub">
              SmartSplit auto-marked {autoSyncNotice.name} as paid · 来自 {autoSyncNotice.name}
            </div>
          </div>
          <button
            className="auto-sync-toast__close"
            onClick={() => setAutoSyncNotice(null)}
            aria-label="dismiss"
          >
            ×
          </button>
        </div>
      )}
      <section>
        <p className="eyebrow">{t("settle.eyebrow")}</p>
        <h1 className="h1">{t("settle.title")}</h1>
        <p className="subtle" style={{ marginTop: 10 }}>
          Pin this receipt to a place — it'll show up on your shared timeline.
        </p>
      </section>

      <section className="card">
        <label style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>{t("settle.place")}</label>
        <input
          value={placeName}
          onChange={(e) => setPlaceName(e.target.value)}
          placeholder={t("settle.place.ph")}
          style={{
            width: "100%",
            padding: "10px 0",
            border: 0,
            borderBottom: "1px solid var(--line)",
            background: "transparent",
            fontSize: 16,
          }}
        />
      </section>

      <section className="card">
        <p className="eyebrow">{t("settle.who_paid")}</p>
        <p className="subtle" style={{ fontSize: 12, marginTop: 2, marginBottom: 10 }}>
          {t("settle.who_paid.sub")}
        </p>
        <div className="row wrap" style={{ gap: 6 }}>
          {state.squad.map((p) => {
            const on = p.id === paidByPersonId;
            return (
              <button
                key={p.id}
                className={`person-chip${on ? " on" : ""}`}
                onClick={() => setPaidByPersonId(p.id)}
              >
                <span className="avatar">{p.emoji ?? p.name[0]}</span>
                {p.name}
              </button>
            );
          })}
        </div>
      </section>

      <section className="card">
        <div className="stat-row">
          <span className="label">{t("settle.subtotal")}</span>
          <span className="value">{fmt(result.itemsSubtotalCents)}</span>
        </div>
        <div className="stat-row">
          <span className="label">{t("settle.service_fee")}</span>
          <span className="value">{fmt(result.serviceFeeCents)}</span>
        </div>
        <div className="stat-row total">
          <span className="label">{t("settle.total")}</span>
          <span className="value">{fmt(result.totalCents)}</span>
        </div>
      </section>

      <section className="card" style={{ background: "var(--green)", color: "#fff", border: 0 }}>
        <p className="eyebrow" style={{ color: "var(--mint)" }}>{payerName} {t("settle.collecting")}</p>
        <div className="row between" style={{ marginTop: 8, alignItems: "baseline" }}>
          <strong style={{ fontFamily: "var(--serif)", fontSize: 28 }}>{fmt(collectingCents)}</strong>
          <span style={{ fontSize: 12, color: "#CADCFC" }}>
            {t("settle.from_people").replace("{n}", String(result.perPerson.filter((r) => r.personId !== paidByPersonId && r.owedCents > 0).length))}
          </span>
        </div>
      </section>

      <section>
        <div className="row between" style={{ alignItems: "baseline" }}>
          <p className="eyebrow">{t("settle.breakdown")}</p>
          <span style={{ fontSize: 11, color: "var(--muted)", fontFamily: "var(--mono)" }}>
            1 A$ = ¥{FX_RATE_AUD_TO_CNY} · live
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
          {result.perPerson.map((row) => {
            const isPayer = row.personId === paidByPersonId;
            const ccy = currencyByPerson[row.personId] ?? "AUD";
            return (
              <div
                key={row.personId}
                className="item-row"
                style={isPayer ? { borderColor: "var(--green)", background: "rgba(2, 195, 154, 0.08)" } : undefined}
              >
                <div style={{ flex: 1 }}>
                  <div className="name">
                    {row.name}
                    {isPayer && (
                      <span
                        style={{
                          marginLeft: 8,
                          fontSize: 10,
                          padding: "2px 8px",
                          borderRadius: 999,
                          background: "var(--green)",
                          color: "#fff",
                          letterSpacing: "0.06em",
                          fontWeight: 700,
                        }}
                      >
                        {t("settle.paid_bill")}
                      </span>
                    )}
                  </div>
                  {row.creditCents > 0 && (
                    <div className="qty">credit {fmt(row.creditCents)}</div>
                  )}
                  {!isPayer && row.owedCents > 0 && (
                    <div style={{ marginTop: 6, display: "flex", gap: 4 }}>
                      {(["AUD", "CNY"] as const).map((opt) => (
                        <button
                          key={opt}
                          onClick={() =>
                            opt !== ccy && togglePersonCurrency(row.personId)
                          }
                          style={{
                            padding: "2px 8px",
                            borderRadius: 999,
                            fontSize: 10,
                            fontWeight: 700,
                            border: "1px solid var(--line)",
                            background: opt === ccy ? "var(--ink)" : "transparent",
                            color: opt === ccy ? "#fff" : "var(--muted)",
                            cursor: "pointer",
                            letterSpacing: "0.05em",
                          }}
                        >
                          {opt === "CNY" ? "¥ CNY" : "A$ AUD"}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="row center" style={{ gap: 10, alignItems: "flex-start" }}>
                  <div style={{ textAlign: "right" }}>
                    <div className="price">{fmtIn(row.owedCents, ccy)}</div>
                    {!isPayer && row.owedCents > 0 && (
                      <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>
                        ≈ {fmtIn(row.owedCents, ccy === "AUD" ? "CNY" : "AUD")}
                      </div>
                    )}
                  </div>
                  {!isPayer && row.owedCents > 0 && (
                    <button
                      className="btn ghost"
                      style={{ padding: "6px 12px", fontSize: 12, alignSelf: "center" }}
                      onClick={() =>
                        copy(buildPersonRequest(row.personId, row.name, row.owedCents), `p-${row.personId}`)
                      }
                    >
                      {copied === `p-${row.personId}` ? "✓ Copied" : "Copy DM"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="card">
        <p className="eyebrow">{t("settle.payid.label")}</p>
        <p className="subtle" style={{ fontSize: 12, marginTop: 2, marginBottom: 8 }}>
          CNY-paying friends use 微信 / 支付宝 QR — you'll attach in chat. Rate locked at 1 A$ = ¥{FX_RATE_AUD_TO_CNY} during this split.
        </p>
        <input
          value={payID}
          onChange={(e) => setPayID(e.target.value)}
          placeholder="e.g. albert@payid.com.au or 0412 345 678"
          style={{
            width: "100%",
            padding: "10px 0",
            border: 0,
            borderBottom: "1px solid var(--line)",
            background: "transparent",
            fontSize: 16,
            marginBottom: 14,
          }}
        />
        <p className="eyebrow" style={{ marginTop: 6 }}>{t("settle.group_msg")}</p>
        <pre
          style={{
            background: "var(--cream)",
            border: "1px solid var(--line)",
            borderRadius: 8,
            padding: 12,
            fontSize: 12.5,
            fontFamily: "var(--mono)",
            whiteSpace: "pre-wrap",
            color: "var(--ink)",
            margin: 0,
          }}
        >
          {groupMessage}
        </pre>
        <div className="row" style={{ gap: 8, marginTop: 12 }}>
          <button className="btn coral grow" onClick={shareGroup}>
            {t("settle.btn.send")}
          </button>
          <button
            className="btn ghost"
            onClick={() => copy(groupMessage, "group")}
            style={{ flexShrink: 0 }}
          >
            {copied === "group" ? "✓ Copied" : "Copy"}
          </button>
        </div>
      </section>

      <section className="card demo-hide">
        <p className="eyebrow">Prepaid deposit (optional)</p>
        <p className="subtle" style={{ fontSize: 12, marginTop: 2, marginBottom: 10 }}>
          Only use if someone fronted a deposit before the meal — different from the person who paid the full bill at the end.
        </p>
        <div className="row" style={{ gap: 8, marginTop: 6 }}>
          <select
            value={depositPersonId}
            onChange={(e) => setDepositPersonId(e.target.value)}
            style={{
              flex: 1,
              padding: "10px 12px",
              borderRadius: 8,
              border: "1px solid var(--line)",
              background: "var(--paper)",
            }}
          >
            <option value="">No prepayer</option>
            {state.squad.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            value={depositCents / 100}
            onChange={(e) =>
              setDepositCents(Math.max(0, Math.round(parseFloat(e.target.value || "0") * 100)))
            }
            placeholder="0.00"
            style={{
              width: 100,
              padding: "10px 12px",
              borderRadius: 8,
              border: "1px solid var(--line)",
              background: "var(--paper)",
              textAlign: "right",
            }}
          />
        </div>
      </section>

      <button className="btn primary block" onClick={settle}>
        {t("settle.btn.save")}
      </button>
    </>
  );
}
