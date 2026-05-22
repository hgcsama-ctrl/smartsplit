import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useStore } from "../lib/storage";
import { fmt } from "../lib/split";
import { defaultCurrencyFor, fmtIn } from "../lib/fx";
import {
  buildLiveStatusUrl,
  buildReminderText,
  SHARE_PLATFORMS,
  type StatusSnapshot,
} from "../lib/sharing";
import { brandColor, BrandIcon } from "../components/BrandIcon";
import { useT } from "../lib/i18n";
import { newRoomId, pullState, pushState } from "../lib/sync";
import { rowStateOf } from "../lib/rowState";

export default function Memory() {
  const { id } = useParams();
  const { state, update } = useStore();
  const { t } = useT();
  const nav = useNavigate();

  const [params, setParams] = useSearchParams();
  const confirmPersonId = params.get("confirm");

  const entry = state.history.find((h) => h.id === id);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareMode, setShareMode] = useState<"link" | "text">("link");
  const [copiedTag, setCopiedTag] = useState<string>("");
  const [confirmModal, setConfirmModal] = useState<{ name: string; personId: string } | null>(null);

  // ─── Backend sync (real-time-ish) ─────────────────────────────────────
  // Each memory gets a stable short room ID stored locally. Host writes
  // every state change; recipients poll the same room.
  const ROOM_KEY = entry ? `smartsplit:room:${entry.id}` : "";
  const [roomId, setRoomId] = useState<string>(() => {
    if (!ROOM_KEY) return "";
    let r = localStorage.getItem(ROOM_KEY);
    if (!r) {
      r = newRoomId();
      localStorage.setItem(ROOM_KEY, r);
    }
    return r;
  });
  // Keep stable across renders even if entry changes mid-component.
  useEffect(() => {
    if (!ROOM_KEY) return;
    if (!localStorage.getItem(ROOM_KEY)) {
      const r = newRoomId();
      localStorage.setItem(ROOM_KEY, r);
      setRoomId(r);
    }
  }, [ROOM_KEY]);
  const [syncedAt, setSyncedAt] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);

  // If host opened /memory/:id?confirm=<personId>, surface a modal to apply.
  useEffect(() => {
    if (!confirmPersonId || !entry) return;
    const row = entry.perPerson.find((r) => r.personId === confirmPersonId);
    if (!row || row.paid) {
      // Already applied or invalid — silently strip the param.
      setParams({}, { replace: true });
      return;
    }
    setConfirmModal({ name: row.name, personId: row.personId });
  }, [confirmPersonId, entry, setParams]);

  // Publish current state every time it changes.
  useEffect(() => {
    if (!entry || !roomId) return;
    const snap: StatusSnapshot = {
      v: 1,
      entry,
      squad: state.squad,
      payIdAud: localStorage.getItem("smartsplit:payid") ?? undefined,
      fxRate: 4.72,
      roomId,
    };
    setSyncing(true);
    pushState(roomId, snap).then((ok) => {
      setSyncing(false);
      if (ok) setSyncedAt(Date.now());
    });
  }, [entry, roomId, state.squad]);

  // Pull every 5s in case a recipient clicked "I paid" via /status.
  useEffect(() => {
    if (!entry || !roomId) return;
    let cancelled = false;

    async function tick() {
      const remote = await pullState(roomId);
      if (cancelled || !remote?.exists || !remote.state) return;
      const remoteEntry = remote.state.entry;
      if (!remoteEntry || remoteEntry.id !== entry!.id) return;
      // Apply any remote `paid: true` that's still local-false.
      const merged = entry!.perPerson.map((local) => {
        const r = remoteEntry.perPerson.find((x) => x.personId === local.personId);
        if (r && r.paid && !local.paid) return { ...local, paid: true };
        return local;
      });
      if (merged.some((m, i) => m.paid !== entry!.perPerson[i].paid)) {
        update((s) => ({
          ...s,
          history: s.history.map((h) =>
            h.id !== entry!.id ? h : { ...h, perPerson: merged },
          ),
        }));
        setSyncedAt(Date.now());
      }
    }

    tick();
    const handle = setInterval(tick, 5000);
    return () => {
      cancelled = true;
      clearInterval(handle);
    };
  }, [entry, roomId, update]);

  const owedRows = useMemo(
    () => entry ? entry.perPerson.filter((r) => r.personId !== entry.paidByPersonId) : [],
    [entry],
  );

  const everyonePaid = !!entry && owedRows.length > 0 && owedRows.every((r) => r.paid);

  if (!entry) {
    return (
      <div className="empty">
        <div className="icon">🗒️</div>
        <p>Memory not found.</p>
        <button className="btn primary" onClick={() => nav("/")}>
          {t("memory.btn.back")}
        </button>
      </div>
    );
  }

  const payer = state.squad.find((p) => p.id === entry.paidByPersonId);
  const totalOwed = owedRows.reduce((s, r) => s + r.owedCents, 0);
  const collected = owedRows.filter((r) => r.paid).reduce((s, r) => s + r.owedCents, 0);
  const outstanding = totalOwed - collected;
  const pct = totalOwed > 0 ? Math.round((collected / totalOwed) * 100) : 100;

  function togglePaid(personId: string) {
    update((s) => ({
      ...s,
      history: s.history.map((h) =>
        h.id !== entry!.id
          ? h
          : {
              ...h,
              perPerson: h.perPerson.map((r) =>
                r.personId === personId ? { ...r, paid: !r.paid } : r,
              ),
            },
      ),
    }));
  }

  function markAllPaid() {
    update((s) => ({
      ...s,
      history: s.history.map((h) =>
        h.id !== entry!.id
          ? h
          : {
              ...h,
              perPerson: h.perPerson.map((r) => ({ ...r, paid: true })),
            },
      ),
    }));
  }

  function bumpReminder(personId: string) {
    update((s) => ({
      ...s,
      history: s.history.map((h) =>
        h.id !== entry!.id
          ? h
          : {
              ...h,
              perPerson: h.perPerson.map((r) =>
                r.personId === personId
                  ? {
                      ...r,
                      remindCount: (r.remindCount ?? 0) + 1,
                      lastRemindedAt: new Date().toISOString(),
                    }
                  : r,
              ),
            },
      ),
    }));
  }

  async function sendReminder(personId: string, name: string, owed: number) {
    const ccy = defaultCurrencyFor(name);
    const amount = fmtIn(owed, ccy);
    const payRail = ccy === "CNY" ? "微信 / 支付宝(扫码我发你)" : "PayID 待支付";
    const row = entry!.perPerson.find((r) => r.personId === personId);
    const person = state.squad.find((p) => p.id === personId);
    const text = buildReminderText({
      name,
      amountText: amount,
      title: entry!.title,
      payRail,
      remindCount: row?.remindCount ?? 0,
      trust: person?.trust ?? "regular",
    });

    bumpReminder(personId);

    // Native share if available, else clipboard
    try {
      if (navigator.share) {
        await navigator.share({ title: "SmartSplit reminder", text });
        return;
      }
    } catch { /* user cancelled */ }
    await navigator.clipboard.writeText(text);
    setCopiedTag(personId);
    setTimeout(() => setCopiedTag(""), 1500);
  }

  // Live status URL — recipients fetch fresh state from /api/sync
  const statusUrl = buildLiveStatusUrl(roomId);
  const linkShareText = everyonePaid
    ? `🎉 All settled — ${entry.title}`
    : `🧾 ${entry.title} · ${owedRows.filter(r => !r.paid).length} still owe. Tap to see live status & mark yourself paid →`;

  // Plain-text digest (no link). One-way summary; recipients can't interact.
  const textSummary = useMemo(() => {
    const payIdLine = localStorage.getItem("smartsplit:payid");
    const payerName = payer?.name ?? "I";
    const lines = entry.perPerson
      .filter((r) => r.personId !== entry.paidByPersonId)
      .map((r) => {
        const ccy = defaultCurrencyFor(r.name);
        const amount = ccy === "AUD" ? fmt(r.owedCents) : fmtIn(r.owedCents, ccy);
        const paidMark = r.paid ? " ✓ paid" : "";
        return `• ${r.name}: ${amount}${paidMark}`;
      });
    return [
      `🧾 ${entry.title}${entry.placeName ? ` · ${entry.placeName}` : ""}`,
      `${payerName} paid the full bill (${fmt(entry.totalCents)}). Here's what each person owes:`,
      ``,
      lines.join("\n"),
      ``,
      payIdLine ? `Pay via PayID: ${payIdLine}` : "",
      `(CNY? message me for 微信 / 支付宝 QR)`,
      `— sent via SmartSplit`,
    ].filter(Boolean).join("\n");
  }, [entry, payer]);

  const currentShareText = shareMode === "link" ? linkShareText : textSummary;
  const currentShareUrl = shareMode === "link" ? statusUrl : "";

  async function openShare(href: string) {
    if (href.startsWith("sms:") || href.startsWith("http")) {
      window.open(href, "_blank");
    } else {
      window.location.href = href;
    }
  }

  function applyConfirm() {
    if (!confirmModal) return;
    togglePaid(confirmModal.personId);
    setConfirmModal(null);
    setParams({}, { replace: true });
  }
  function dismissConfirm() {
    setConfirmModal(null);
    setParams({}, { replace: true });
  }

  return (
    <>
      {confirmModal && (
        <div className="confirm-modal-backdrop" onClick={dismissConfirm}>
          <div className="confirm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="confirm-modal__emoji">✅</div>
            <div className="confirm-modal__title">{confirmModal.name} says they paid</div>
            <div className="confirm-modal__sub">
              Tap apply to mark {confirmModal.name} settled on your board.
            </div>
            <div className="row" style={{ gap: 8, marginTop: 16 }}>
              <button className="btn ghost grow" onClick={dismissConfirm}>
                Not yet
              </button>
              <button className="btn primary grow" onClick={applyConfirm}>
                ✓ Apply
              </button>
            </div>
          </div>
        </div>
      )}
      {everyonePaid && (
        <div className="celebration">
          <div className="celebration__emoji">🎉</div>
          <div>
            <div className="celebration__title">{t("memory.celeb.title")}</div>
            <div className="celebration__sub">{t("memory.celeb.sub")}</div>
          </div>
        </div>
      )}

      <section>
        <Link to="/" className="subtle" style={{ fontSize: 13 }}>
          ← Timeline
        </Link>
        <div className="row between" style={{ alignItems: "baseline", marginTop: 10 }}>
          <p className="eyebrow">{t("memory.eyebrow")}</p>
          <span className={`sync-chip${syncing ? " syncing" : ""}`}>
            <span className="sync-chip__dot" />
            {syncing ? "syncing…" : syncedAt ? `live · ${Math.max(1, Math.round((Date.now() - syncedAt) / 1000))}s ago` : "live"}
          </span>
        </div>
        <h1 className="h1">{entry.title}</h1>
        <p className="subtle" style={{ marginTop: 6 }}>
          {entry.placeName ? `${entry.placeName} · ` : ""}
          {new Date(entry.settledAt).toLocaleDateString("en-AU", {
            day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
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
          {everyonePaid ? "✓ All settled" : payer ? `${payer.name} collecting` : "Collecting"}
        </p>
        <div className="row between" style={{ alignItems: "baseline", marginTop: 6 }}>
          <strong style={{ fontFamily: "var(--serif)", fontSize: 30 }}>
            {everyonePaid ? "Done." : fmt(outstanding)}
          </strong>
          <span style={{ fontSize: 12, opacity: 0.85 }}>
            {everyonePaid ? `${fmt(collected)} collected` : `of ${fmt(totalOwed)} · ${pct}%`}
          </span>
        </div>
        <div style={{ height: 6, background: "rgba(255,255,255,0.25)", borderRadius: 999, marginTop: 10, overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: everyonePaid ? "var(--green)" : "var(--mint)", transition: "width 0.3s" }} />
        </div>
      </section>

      <button
        className="btn coral block"
        onClick={() => setShareOpen((v) => !v)}
      >
        {t("memory.share.btn")} {shareOpen ? "▲" : "▼"}
      </button>

      {shareOpen && (
        <section className="card share-sheet">
          {/* Mode picker */}
          <div className="share-mode-picker">
            <button
              className={`share-mode${shareMode === "link" ? " active" : ""}`}
              onClick={() => setShareMode("link")}
            >
              <div className="share-mode__icon">🔗</div>
              <div className="share-mode__title">{t("memory.share.mode_link")}</div>
              <div className="share-mode__sub">{t("memory.share.mode_link_sub")}</div>
            </button>
            <button
              className={`share-mode${shareMode === "text" ? " active" : ""}`}
              onClick={() => setShareMode("text")}
            >
              <div className="share-mode__icon">💬</div>
              <div className="share-mode__title">{t("memory.share.mode_text")}</div>
              <div className="share-mode__sub">{t("memory.share.mode_text_sub")}</div>
            </button>
          </div>

          {shareMode === "link" && (
            <div className="share-mode-note">
              <strong>🟢 Interactive · everyone synced.</strong> When recipients tap the link they see the same live board. They tap "我已支付 / I paid" → confirmation flows back to you.
            </div>
          )}
          {shareMode === "text" && (
            <div className="share-mode-note">
              <strong>📝 Plain message · no app needed.</strong> Just a clean text breakdown with PayID. Works in any chat — but they can't mark themselves paid; you stay in control.
            </div>
          )}

          {/* Platform grid */}
          <p className="eyebrow" style={{ marginTop: 16 }}>{t("memory.send_via")}</p>
          <div className="share-grid">
            {SHARE_PLATFORMS.map((p) => (
              <button
                key={p.id}
                className="share-btn"
                onClick={() => {
                  if (p.id === "link") {
                    const toCopy = shareMode === "link"
                      ? `${currentShareText}\n${currentShareUrl}`
                      : currentShareText;
                    navigator.clipboard.writeText(toCopy);
                    setCopiedTag("link");
                    setTimeout(() => setCopiedTag(""), 1500);
                  } else if (shareMode === "link") {
                    openShare(p.href(currentShareUrl, currentShareText));
                  } else {
                    // Text mode: hand the digest to the platform's share URL
                    // (some intent URLs ignore url param when empty — that's fine).
                    openShare(p.href("", currentShareText));
                  }
                }}
                style={{ borderColor: brandColor(p.id) }}
              >
                <span
                  className="share-btn__brand"
                  style={{ background: brandColor(p.id) }}
                >
                  <BrandIcon brand={p.id} />
                </span>
                <span className="share-btn__label">
                  {p.id === "link" && copiedTag === "link" ? "✓ Copied" : p.label}
                </span>
              </button>
            ))}
          </div>

          {/* Preview */}
          <p className="eyebrow" style={{ marginTop: 14 }}>{t("memory.preview")}</p>
          <pre className="share-url">
            {shareMode === "link" ? `${linkShareText}\n${statusUrl}` : textSummary}
          </pre>
        </section>
      )}

      <section>
        <div className="row between" style={{ alignItems: "baseline" }}>
          <p className="eyebrow">{t("memory.tap_paid")}</p>
          {!everyonePaid && owedRows.length > 0 && (
            <button className="debug-toggle" onClick={markAllPaid}>
              {t("memory.mark_all_paid")}
            </button>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
          {entry.perPerson.map((row) => {
            const isPayer = row.personId === entry.paidByPersonId;
            const person = state.squad.find((p) => p.id === row.personId);
            const ccy = defaultCurrencyFor(row.name);
            const owedDisplay = ccy === "AUD" ? fmt(row.owedCents) : fmtIn(row.owedCents, ccy);
            const reminders = row.remindCount ?? 0;
            const st = rowStateOf(row, entry.paidByPersonId);

            const border = st === "payer" ? "var(--green)" : st === "settled" ? "var(--mint)" : "var(--line)";
            const bg = st === "payer" ? "rgba(2, 195, 154, 0.10)" : st === "settled" ? "rgba(2, 195, 154, 0.18)" : "var(--paper)";
            const subText =
              st === "payer"   ? "Paid the bill — collector"
              : st === "settled" ? (row.owedCents === 0 && !row.paid
                                      ? "No items consumed · auto-settled"
                                      : `Paid ${owedDisplay}`)
              :                    `Owes ${owedDisplay}${ccy === "CNY" ? ` · ≈ ${fmt(row.owedCents)}` : ""}`;

            return (
              <div
                key={row.personId}
                className="memory-row"
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                  padding: "14px",
                  borderRadius: 12,
                  border: `1.5px solid ${border}`,
                  background: bg,
                }}
              >
                <span
                  style={{
                    width: 36, height: 36, borderRadius: "50%",
                    display: "inline-flex", alignItems: "center", justifyContent: "center",
                    background: st !== "owing" ? "var(--green)" : "var(--soft)",
                    color: st !== "owing" ? "#fff" : "var(--ink)",
                    fontWeight: 700, fontSize: 16, flexShrink: 0,
                  }}
                >
                  {st === "payer" ? "★" : st === "settled" ? "✓" : person?.emoji ?? row.name[0]}
                </span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>{row.name}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>{subText}</div>
                  {st === "owing" && (
                    <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                      <button
                        onClick={() => sendReminder(row.personId, row.name, row.owedCents)}
                        className="chip-btn chip-btn--coral"
                      >
                        🔔 {reminders === 0 ? "Send reminder" : `Remind again (${reminders})`}
                      </button>
                      <button
                        onClick={() => togglePaid(row.personId)}
                        className="chip-btn"
                      >
                        ✓ Mark paid
                      </button>
                      {copiedTag === row.personId && (
                        <span style={{ fontSize: 11, color: "var(--green)", alignSelf: "center" }}>
                          copied
                        </span>
                      )}
                    </div>
                  )}
                  {st === "settled" && row.paid && !isPayer && (
                    <button
                      onClick={() => togglePaid(row.personId)}
                      className="chip-btn"
                      style={{ marginTop: 8 }}
                    >
                      Unmark
                    </button>
                  )}
                </div>
                <span
                  style={{
                    fontFamily: "var(--mono)",
                    fontWeight: 700,
                    fontVariantNumeric: "tabular-nums",
                    fontSize: 14,
                  }}
                >
                  {owedDisplay}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <Link to="/" className="btn primary block">
        Back to timeline
      </Link>
    </>
  );
}
