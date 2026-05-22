import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useStore, newId } from "../lib/storage";
import { useT } from "../lib/i18n";
import { TRUST_LABEL, TRUST_HINT } from "../lib/sharing";
import type { TrustLevel } from "../lib/types";

const TRUST_ORDER: TrustLevel[] = ["close", "regular", "new"];

export default function Squad() {
  const { state, update } = useStore();
  const { t } = useT();
  const nav = useNavigate();
  const [newName, setNewName] = useState("");

  function addPerson() {
    const name = newName.trim();
    if (!name) return;
    update((s) => ({
      ...s,
      squad: [...s.squad, { id: newId("p"), name, emoji: "👤" }],
    }));
    setNewName("");
  }

  function removePerson(id: string) {
    update((s) => ({ ...s, squad: s.squad.filter((p) => p.id !== id) }));
  }

  function cycleTrust(id: string) {
    update((s) => ({
      ...s,
      squad: s.squad.map((p) => {
        if (p.id !== id) return p;
        const cur = p.trust ?? "regular";
        const next = TRUST_ORDER[(TRUST_ORDER.indexOf(cur) + 1) % TRUST_ORDER.length];
        return { ...p, trust: next };
      }),
    }));
  }

  if (!state.receipt) {
    return (
      <div className="empty">
        <div className="icon">🧾</div>
        <p>Capture a receipt first.</p>
        <button className="btn primary" onClick={() => nav("/capture")}>
          Back to capture
        </button>
      </div>
    );
  }

  return (
    <>
      <section>
        <p className="eyebrow">{t("squad.eyebrow")}</p>
        <h1 className="h1">{t("squad.title")}</h1>
        <p className="subtle" style={{ marginTop: 10 }}>
          {t("squad.sub")}
        </p>
      </section>

      <section>
        <p className="subtle" style={{ marginBottom: 8, fontSize: 12 }}>
          {t("squad.trust.hint")}
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {state.squad.map((p) => {
            const trust = p.trust ?? "regular";
            return (
              <div
                key={p.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 12px",
                  borderRadius: 14,
                  border: "1px solid var(--line)",
                  background: "var(--paper)",
                }}
              >
                <span className="avatar">{p.emoji ?? p.name[0]}</span>
                <span style={{ flex: 1, fontWeight: 600 }}>{p.name}</span>
                <button
                  onClick={() => cycleTrust(p.id)}
                  title={TRUST_HINT[trust]}
                  style={{
                    background: trust === "close" ? "var(--coral)" : trust === "new" ? "var(--navy)" : "var(--mint)",
                    color: trust === "regular" ? "var(--navy)" : "#fff",
                    border: 0,
                    borderRadius: 999,
                    padding: "6px 12px",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {TRUST_LABEL[trust]}
                </button>
                <button
                  aria-label={`Remove ${p.name}`}
                  onClick={() => removePerson(p.id)}
                  style={{
                    background: "transparent",
                    border: 0,
                    color: "var(--muted)",
                    fontSize: 18,
                    cursor: "pointer",
                  }}
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <div className="row">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t("squad.add.placeholder")}
            onKeyDown={(e) => e.key === "Enter" && addPerson()}
            style={{
              flex: 1,
              padding: "12px 14px",
              borderRadius: 999,
              border: "1px solid var(--line)",
              background: "var(--paper)",
            }}
          />
          <button className="btn" onClick={addPerson}>
            {t("squad.add.btn")}
          </button>
        </div>
      </section>

      <button
        className="btn primary block"
        disabled={state.squad.length < 2}
        onClick={() => nav("/allocate")}
      >
        {t("squad.btn.next")}
      </button>
    </>
  );
}
