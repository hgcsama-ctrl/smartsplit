import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useStore, newId } from "../lib/storage";
import { fmt } from "../lib/split";
import { useT } from "../lib/i18n";

/**
 * Common Wallet — group shared pool.
 * Everyone tops up; expenses come out of the pool.
 * Demo angle: "the wedding fund", "the trip kitty", "the housemate kitty".
 */
export default function Wallet() {
  const { state, update } = useStore();
  const { t } = useT();
  const [amount, setAmount] = useState("");
  const [byId, setById] = useState<string>(state.squad[0]?.id ?? "");
  const [label, setLabel] = useState("");

  const balanceCents = useMemo(() => {
    return state.wallet.ledger.reduce((s, tx) => s + tx.amountCents, 0);
  }, [state.wallet.ledger]);

  const perPerson = useMemo(() => {
    const map: Record<string, number> = {};
    state.squad.forEach((p) => (map[p.id] = state.wallet.contributions[p.id] ?? 0));
    return map;
  }, [state.squad, state.wallet.contributions]);

  const totalContrib = Object.values(perPerson).reduce((s, v) => s + v, 0);

  function topUp() {
    const cents = Math.round(parseFloat(amount || "0") * 100);
    if (!cents || cents <= 0 || !byId) return;
    update((s) => ({
      ...s,
      wallet: {
        contributions: {
          ...s.wallet.contributions,
          [byId]: (s.wallet.contributions[byId] ?? 0) + cents,
        },
        ledger: [
          {
            id: newId("tx"),
            amountCents: cents,
            label: label || "Top-up",
            at: new Date().toISOString(),
            byPersonId: byId,
          },
          ...s.wallet.ledger,
        ],
      },
    }));
    setAmount("");
    setLabel("");
  }

  function spend() {
    const cents = Math.round(parseFloat(amount || "0") * 100);
    if (!cents || cents <= 0) return;
    update((s) => ({
      ...s,
      wallet: {
        contributions: s.wallet.contributions,
        ledger: [
          {
            id: newId("tx"),
            amountCents: -cents,
            label: label || "Expense",
            at: new Date().toISOString(),
          },
          ...s.wallet.ledger,
        ],
      },
    }));
    setAmount("");
    setLabel("");
  }

  function resetWallet() {
    if (!confirm("Reset the wallet? All top-ups and expenses will be wiped.")) return;
    update((s) => ({
      ...s,
      wallet: { contributions: {}, ledger: [] },
    }));
  }

  return (
    <>
      <section>
        <Link to="/" className="subtle" style={{ fontSize: 13 }}>
          ← Home
        </Link>
        <p className="eyebrow" style={{ marginTop: 10 }}>{t("wallet.eyebrow")}</p>
        <h1 className="h1">{t("wallet.title")}</h1>
        <p className="subtle" style={{ marginTop: 10 }}>
          {t("wallet.sub")}
        </p>
      </section>

      {/* Balance hero */}
      <section
        className="card"
        style={{
          background: balanceCents >= 0 ? "var(--green)" : "var(--coral)",
          color: "#fff",
          border: 0,
        }}
      >
        <p className="eyebrow" style={{ color: "var(--mint)" }}>{t("wallet.balance")}</p>
        <div className="row between" style={{ alignItems: "baseline", marginTop: 6 }}>
          <strong style={{ fontFamily: "var(--serif)", fontSize: 36 }}>
            {fmt(balanceCents)}
          </strong>
          <span style={{ fontSize: 12, color: "#CADCFC" }}>
            {t("wallet.from_n").replace("{n}", String(Object.values(perPerson).filter((v) => v > 0).length))}
          </span>
        </div>
      </section>

      {/* Per-person contributions */}
      <section>
        <p className="eyebrow">{t("wallet.who_what")}</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
          {state.squad.map((p) => {
            const contributed = perPerson[p.id] ?? 0;
            const share = totalContrib > 0 ? (contributed / totalContrib) * 100 : 0;
            return (
              <div key={p.id} className="item-row">
                <div className="row center" style={{ gap: 10 }}>
                  <span className="avatar">{p.emoji ?? p.name[0]}</span>
                  <div>
                    <div className="name">{p.name}</div>
                    <div className="qty">{share.toFixed(0)}% of pool</div>
                  </div>
                </div>
                <div className="price">{fmt(contributed)}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Input */}
      <section className="card">
        <p className="eyebrow">{t("wallet.add_tx")}</p>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={t("wallet.tx.ph")}
          style={{
            width: "100%",
            padding: "10px 0",
            border: 0,
            borderBottom: "1px solid var(--line)",
            background: "transparent",
            fontSize: 15,
            marginTop: 6,
            marginBottom: 14,
          }}
        />
        <div className="row" style={{ gap: 8 }}>
          <select
            value={byId}
            onChange={(e) => setById(e.target.value)}
            style={{
              flex: 1,
              padding: "10px 12px",
              borderRadius: 8,
              border: "1px solid var(--line)",
              background: "var(--paper)",
            }}
          >
            {state.squad.map((p) => (
              <option key={p.id} value={p.id}>
                {p.emoji ?? p.name[0]} {p.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            style={{
              width: 120,
              padding: "10px 12px",
              borderRadius: 8,
              border: "1px solid var(--line)",
              background: "var(--paper)",
              textAlign: "right",
            }}
          />
        </div>
        <div className="row" style={{ gap: 8, marginTop: 12 }}>
          <button className="btn primary grow" onClick={topUp}>
            {t("wallet.btn.topup")}
          </button>
          <button className="btn coral grow" onClick={spend}>
            {t("wallet.btn.spend")}
          </button>
        </div>
      </section>

      {/* Ledger */}
      <section>
        <p className="eyebrow">{t("wallet.activity")}</p>
        {state.wallet.ledger.length === 0 ? (
          <div className="empty">
            <div className="icon">💼</div>
            <div>{t("wallet.empty")}</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
            {state.wallet.ledger.slice(0, 12).map((tx) => {
              const person = state.squad.find((p) => p.id === tx.byPersonId);
              const positive = tx.amountCents > 0;
              return (
                <div key={tx.id} className="item-row">
                  <div>
                    <div className="name">{tx.label}</div>
                    <div className="qty">
                      {positive && person ? `${person.name} · ` : ""}
                      {new Date(tx.at).toLocaleDateString("en-AU", {
                        day: "numeric", month: "short",
                      })}
                    </div>
                  </div>
                  <div
                    className="price"
                    style={{ color: positive ? "var(--green)" : "var(--coral)" }}
                  >
                    {positive ? "+" : ""}
                    {fmt(tx.amountCents)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {state.wallet.ledger.length > 0 && (
          <button
            className="btn ghost demo-hide"
            style={{ marginTop: 14 }}
            onClick={resetWallet}
          >
            Reset wallet
          </button>
        )}
      </section>
    </>
  );
}
