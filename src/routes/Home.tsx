import { Link } from "react-router-dom";
import { useStore } from "../lib/storage";
import { fmt } from "../lib/split";
import { useT } from "../lib/i18n";

export default function Home() {
  const { state, reset } = useStore();
  const { t } = useT();
  const empty = state.history.length === 0;

  return (
    <>
      <section>
        <p className="eyebrow">{t("home.problem.eyebrow")}</p>
        <h1 className="h1">{t("home.problem.title")}</h1>
        <p className="subtle" style={{ marginTop: 10 }}>
          {t("home.problem.sub")}
        </p>
      </section>

      <Link to="/capture" className="btn primary block">
        {t("home.cta.capture")}
      </Link>
      <Link to="/wallet" className="btn ghost block">
        {t("home.cta.wallet")}
      </Link>
      <Link to="/guide" className="btn ghost block demo-hide">
        {t("home.cta.guide")}
      </Link>

      <section>
        <p className="eyebrow">{t("home.timeline.eyebrow")}</p>
        <h2 className="h2">{t("home.timeline.title")}</h2>
        {empty ? (
          <div className="empty">
            <div className="icon">🗒️</div>
            <div>{t("home.empty.body")}</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
            {state.history.map((h) => {
              const owed = h.perPerson.filter((r) => r.personId !== h.paidByPersonId);
              const total = owed.reduce((s, r) => s + r.owedCents, 0);
              const paidCents = owed.filter((r) => r.paid).reduce((s, r) => s + r.owedCents, 0);
              const outstanding = total - paidCents;
              const done = owed.length > 0 && owed.every((r) => r.paid);
              const pct = total > 0 ? Math.round((paidCents / total) * 100) : 100;
              return (
                <Link
                  key={h.id}
                  to={`/memory/${h.id}`}
                  className="card"
                  style={{ display: "block", textDecoration: "none" }}
                >
                  <div className="row between" style={{ alignItems: "baseline" }}>
                    <strong>{h.title}</strong>
                    <span className="price">{fmt(h.totalCents)}</span>
                  </div>
                  <div className="subtle" style={{ marginTop: 4 }}>
                    {h.placeName ?? "—"} · {new Date(h.settledAt).toLocaleDateString("en-AU", {
                      day: "numeric", month: "short",
                    })}
                  </div>
                  <div
                    style={{
                      marginTop: 10,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      fontSize: 12,
                    }}
                  >
                    <span
                      style={{
                        padding: "3px 9px",
                        borderRadius: 999,
                        background: done ? "var(--mint)" : "var(--soft)",
                        color: done ? "var(--green)" : "var(--ink)",
                        fontWeight: 700,
                        letterSpacing: "0.04em",
                      }}
                    >
                      {done
                        ? "✓ ALL SETTLED"
                        : `${fmt(outstanding)} OUTSTANDING`}
                    </span>
                    <span style={{ color: "var(--muted)" }}>
                      {owed.filter((r) => r.paid).length} / {owed.length} paid
                    </span>
                  </div>
                  <div
                    style={{
                      height: 4,
                      background: "var(--soft)",
                      borderRadius: 999,
                      marginTop: 8,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${pct}%`,
                        height: "100%",
                        background: done ? "var(--green)" : "var(--mint)",
                        transition: "width 0.3s",
                      }}
                    />
                  </div>
                </Link>
              );
            })}
            <button className="btn ghost demo-hide" onClick={() => { if (confirm("Reset all data?")) reset(); }}>
              {t("home.btn.reset")}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
