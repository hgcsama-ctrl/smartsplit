import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { brandColor, BrandIcon } from "../components/BrandIcon";
import {
  buildClaimUrl,
  decodeStatus,
  SHARE_PLATFORMS,
  type StatusSnapshot,
} from "../lib/sharing";
import { pullState, pushState } from "../lib/sync";
import { defaultCurrencyFor, fmtIn } from "../lib/fx";
import { fmt } from "../lib/split";
import { rowStateOf, type RowState } from "../lib/rowState";

/**
 * Public read-only status board with two modes:
 * - ?room=<roomId>  → live mode, fetches from /api/sync, polls every 5s,
 *                     writes back when "I paid" tapped
 * - ?d=<base64>     → legacy snapshot mode, fully offline (no sync)
 */
export default function Status() {
  const [params] = useSearchParams();
  const roomId = params.get("room");
  const payload = params.get("d");
  const isLive = !!roomId;

  const [snap, setSnap] = useState<StatusSnapshot | null>(() => {
    if (payload) return decodeStatus(payload);
    return null;
  });
  const [lastSync, setLastSync] = useState<number | null>(null);
  const [polling, setPolling] = useState(false);
  const [claimedConfirm, setClaimedConfirm] = useState<{ url: string; name: string } | null>(null);

  // Pull (live mode only)
  const refresh = useCallback(async () => {
    if (!roomId) return;
    setPolling(true);
    const remote = await pullState(roomId);
    setPolling(false);
    if (remote?.exists && remote.state) {
      setSnap(remote.state);
      setLastSync(Date.now());
    }
  }, [roomId]);

  useEffect(() => {
    if (!isLive) return;
    refresh();
    const handle = setInterval(refresh, 5000);
    return () => clearInterval(handle);
  }, [isLive, refresh]);

  if (!snap) {
    return (
      <div className="empty">
        <div className="icon">🔗</div>
        <p>This status link looks broken or expired.</p>
        <Link to="/" className="btn primary">Open SmartSplit</Link>
      </div>
    );
  }

  const { entry, squad, payIdAud } = snap;
  const payer = squad.find((p) => p.id === entry.paidByPersonId);
  const owedRows = entry.perPerson.filter((r) => r.personId !== entry.paidByPersonId);
  const totalOwed = owedRows.reduce((s, r) => s + r.owedCents, 0);
  const collected = owedRows.filter((r) => r.paid).reduce((s, r) => s + r.owedCents, 0);
  const outstanding = totalOwed - collected;
  const everyonePaid = owedRows.length > 0 && owedRows.every((r) => r.paid);
  const pct = totalOwed > 0 ? Math.round((collected / totalOwed) * 100) : 100;

  async function claimPaid(personId: string, name: string) {
    if (isLive && roomId) {
      // Live mode: write paid=true to backend, host's view picks it up next poll.
      const next: StatusSnapshot = {
        ...snap!,
        entry: {
          ...snap!.entry,
          perPerson: snap!.entry.perPerson.map((r) =>
            r.personId === personId ? { ...r, paid: true } : r,
          ),
        },
      };
      setSnap(next);
      setLastSync(Date.now());
      pushState(roomId, next);
    }
    // Optional courtesy: also offer a back-confirmation link (for chat apps
    // where the host doesn't have the SmartSplit tab open).
    setClaimedConfirm({ url: buildClaimUrl(entry.id, personId), name });
  }

  async function sendConfirmation(platformId: string) {
    if (!claimedConfirm) return;
    const platform = SHARE_PLATFORMS.find((p) => p.id === platformId);
    const text = `✅ ${claimedConfirm.name} paid · tap to confirm on SmartSplit`;
    if (platformId === "link") {
      await navigator.clipboard.writeText(claimedConfirm.url);
      return;
    }
    if (platform) {
      window.open(platform.href(claimedConfirm.url, text), "_blank");
    }
  }

  return (
    <>
      <section>
        <div className="row between" style={{ alignItems: "baseline" }}>
          <p className="eyebrow">Shared status</p>
          {isLive && (
            <span className={`sync-chip${polling ? " syncing" : ""}`}>
              <span className="sync-chip__dot" />
              {polling ? "syncing…" : lastSync
                ? `live · ${Math.max(1, Math.round((Date.now() - lastSync) / 1000))}s ago`
                : "live"}
            </span>
          )}
        </div>
        <h1 className="h1">{entry.title}</h1>
        <p className="subtle" style={{ marginTop: 6 }}>
          {entry.placeName ? `${entry.placeName} · ` : ""}
          {new Date(entry.settledAt).toLocaleDateString("en-AU", {
            day: "numeric", month: "short", year: "numeric",
          })}
        </p>
      </section>

      <section
        className="card"
        style={{
          background: everyonePaid ? "var(--mint)" : "var(--green)",
          color: everyonePaid ? "var(--green)" : "#fff",
          border: 0,
        }}
      >
        <p className="eyebrow" style={{ color: everyonePaid ? "var(--green)" : "var(--mint)" }}>
          {everyonePaid ? "✓ All settled" : payer ? `${payer.name} is collecting` : "Collecting"}
        </p>
        <div className="row between" style={{ alignItems: "baseline", marginTop: 6 }}>
          <strong style={{ fontFamily: "var(--serif)", fontSize: 30 }}>
            {everyonePaid ? "Done." : fmt(outstanding)}
          </strong>
          <span style={{ fontSize: 12, opacity: 0.85 }}>
            {everyonePaid ? `${fmt(collected)} collected` : `${pct}% complete`}
          </span>
        </div>
        <div style={{ height: 6, background: "rgba(255,255,255,0.25)", borderRadius: 999, marginTop: 10, overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: everyonePaid ? "var(--green)" : "var(--mint)", transition: "width 0.3s" }} />
        </div>
      </section>

      {claimedConfirm && (
        <section className="card share-sheet" style={{ borderColor: "var(--mint)" }}>
          <p className="eyebrow" style={{ color: "var(--green)" }}>
            ✅ {claimedConfirm.name} marked as paid
          </p>
          <p className="subtle" style={{ fontSize: 13, marginTop: 4 }}>
            {isLive
              ? `Synced live to ${payer?.name ?? "the host"}. Optional: also send a confirmation in chat:`
              : `Send this confirmation back to ${payer?.name ?? "the host"} so they apply it:`}
          </p>
          <div className="share-grid">
            {SHARE_PLATFORMS.map((p) => (
              <button
                key={p.id}
                className="share-btn"
                onClick={() => sendConfirmation(p.id)}
                style={{ borderColor: brandColor(p.id) }}
              >
                <span className="share-btn__brand" style={{ background: brandColor(p.id) }}>
                  <BrandIcon brand={p.id} />
                </span>
                <span className="share-btn__label">{p.label}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <p className="eyebrow">Squad · tap your name when you've paid</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
          {entry.perPerson.map((row) => {
            const st: RowState = rowStateOf(row, entry.paidByPersonId);
            const person = squad.find((p) => p.id === row.personId);
            const ccy = defaultCurrencyFor(row.name);
            const owedDisplay = ccy === "AUD" ? fmt(row.owedCents) : fmtIn(row.owedCents, ccy);

            const border =
              st === "payer"   ? "var(--green)"
              : st === "settled" ? "var(--mint)"
              :                    "var(--line)";
            const bg =
              st === "payer"   ? "rgba(2, 195, 154, 0.10)"
              : st === "settled" ? "rgba(2, 195, 154, 0.22)"
              :                    "var(--paper)";
            const subText =
              st === "payer"   ? "paid the bill · collecting"
              : st === "settled" ? (row.owedCents === 0 && !row.paid ? "no items · auto-settled" : "paid ✓")
              :                    "still owes";

            return (
              <div
                key={row.personId}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "12px 14px",
                  borderRadius: 12,
                  border: `1.5px solid ${border}`,
                  background: bg,
                }}
              >
                <span
                  style={{
                    width: 32, height: 32, borderRadius: "50%",
                    display: "inline-flex", alignItems: "center", justifyContent: "center",
                    background: st !== "owing" ? "var(--green)" : "var(--soft)",
                    color: st !== "owing" ? "#fff" : "var(--ink)",
                    fontWeight: 700, fontSize: 14, flexShrink: 0,
                  }}
                >
                  {st === "payer" ? "★" : st === "settled" ? "✓" : person?.emoji ?? row.name[0]}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{row.name}</div>
                  <div style={{ fontSize: 11, color: "var(--muted)" }}>
                    {subText}
                    {(row.remindCount ?? 0) > 0 && st === "owing" && (
                      <> · 🔔 ×{row.remindCount}</>
                    )}
                  </div>
                  {st === "owing" && (
                    <button
                      className="chip-btn chip-btn--coral"
                      style={{ marginTop: 8 }}
                      onClick={() => claimPaid(row.personId, row.name)}
                    >
                      ✅ 我已支付 · I paid
                    </button>
                  )}
                </div>
                <span style={{ fontFamily: "var(--mono)", fontWeight: 700, fontSize: 13 }}>
                  {owedDisplay}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {payIdAud && !everyonePaid && (
        <section className="card">
          <p className="eyebrow">Pay {payer?.name ?? "the host"}</p>
          <div style={{ fontFamily: "var(--mono)", fontSize: 14, marginTop: 6, padding: 10, background: "var(--cream)", borderRadius: 8 }}>
            PayID (AUD): {payIdAud}
          </div>
          <p className="subtle" style={{ fontSize: 12, marginTop: 8 }}>
            Pay via your bank app. CNY? Ask {payer?.name ?? "host"} for 微信 / 支付宝 QR.
          </p>
        </section>
      )}

      <Link to="/" className="btn primary block">
        Open SmartSplit · start your own
      </Link>
    </>
  );
}
