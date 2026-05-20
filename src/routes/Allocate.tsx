import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../lib/storage";
import { fmt } from "../lib/split";
import { useT } from "../lib/i18n";

export default function Allocate() {
  const { state, update } = useStore();
  const { t } = useT();
  const nav = useNavigate();
  const receipt = state.receipt;
  const [openCat, setOpenCat] = useState<string | null>(null);
  const [bulkPersonId, setBulkPersonId] = useState<string>("");

  // Hooks must run unconditionally — group by category before early-return.
  type ItemList = NonNullable<typeof receipt>["items"];
  const grouped = useMemo<Array<[string, ItemList]>>(() => {
    if (!receipt) return [];
    const map = new Map<string, ItemList>();
    for (const it of receipt.items) {
      const cat = it.category ?? "Other";
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(it);
    }
    return Array.from(map.entries());
  }, [receipt]);

  if (!receipt) {
    return (
      <div className="empty">
        <div className="icon">🧾</div>
        <p>No active receipt.</p>
        <button className="btn primary" onClick={() => nav("/capture")}>
          Capture one
        </button>
      </div>
    );
  }

  function togglePerson(itemId: string, personId: string) {
    update((s) => {
      if (!s.receipt) return s;
      return {
        ...s,
        receipt: {
          ...s.receipt,
          items: s.receipt.items.map((it) =>
            it.id !== itemId
              ? it
              : {
                  ...it,
                  consumerIds: it.consumerIds.includes(personId)
                    ? it.consumerIds.filter((id) => id !== personId)
                    : [...it.consumerIds, personId],
                },
          ),
        },
      };
    });
  }

  function assignAllInCategory(category: string, personId: string) {
    update((s) => {
      if (!s.receipt) return s;
      return {
        ...s,
        receipt: {
          ...s.receipt,
          items: s.receipt.items.map((it) =>
            (it.category ?? "Other") !== category
              ? it
              : {
                  ...it,
                  consumerIds: it.consumerIds.includes(personId)
                    ? it.consumerIds
                    : [...it.consumerIds, personId],
                },
          ),
        },
      };
    });
  }

  function shareCategoryByAll(category: string) {
    update((s) => {
      if (!s.receipt) return s;
      return {
        ...s,
        receipt: {
          ...s.receipt,
          items: s.receipt.items.map((it) =>
            (it.category ?? "Other") !== category ? it : { ...it, consumerIds: [] },
          ),
        },
      };
    });
  }

  const totalItems = receipt.items.length;
  const longReceipt = totalItems > 20;

  return (
    <>
      <section>
        <p className="eyebrow">{t("allocate.eyebrow")}</p>
        <h1 className="h1">{t("allocate.title")}</h1>
        <p className="subtle" style={{ marginTop: 10 }}>
          {longReceipt
            ? `${totalItems} items grouped by category. Long receipts? Tap a category to expand, or bulk-assign with one tap.`
            : "Skip an item → it's shared by the whole squad. Per-item × per-person — not a flat average."}
        </p>
      </section>

      {longReceipt && (
        <section className="card" style={{ background: "var(--cream)" }}>
          <p className="eyebrow">Bulk-assign a whole category</p>
          <p className="subtle" style={{ fontSize: 12, marginTop: 4, marginBottom: 10 }}>
            Tap a category header to expand. Or use the bulk row below to assign one person to every item in a category.
          </p>
          <div className="row wrap" style={{ gap: 6 }}>
            {state.squad.map((p) => (
              <button
                key={p.id}
                className={`person-chip${bulkPersonId === p.id ? " on" : ""}`}
                onClick={() => setBulkPersonId(bulkPersonId === p.id ? "" : p.id)}
              >
                <span className="avatar">{p.emoji ?? p.name[0]}</span>
                {p.name}
              </button>
            ))}
          </div>
          {bulkPersonId && (
            <p className="subtle" style={{ fontSize: 12, marginTop: 10, color: "var(--coral)" }}>
              ↓ Now tap a category to assign everything in it to {state.squad.find((p) => p.id === bulkPersonId)?.name}
            </p>
          )}
        </section>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {grouped.map(([cat, items]) => {
          const expanded = !longReceipt || openCat === cat;
          const catTotal = items.reduce((s, it) => s + it.qty * it.unitPriceCents, 0);
          const assignees = new Set<string>();
          items.forEach((it) => it.consumerIds.forEach((id) => assignees.add(id)));

          return (
            <div key={cat} className="cat-block">
              <button
                className="category-header category-header--btn"
                onClick={() => {
                  if (bulkPersonId) {
                    assignAllInCategory(cat, bulkPersonId);
                    setBulkPersonId("");
                  } else {
                    setOpenCat(expanded && longReceipt ? null : cat);
                  }
                }}
              >
                <span>
                  {longReceipt && (expanded ? "▼ " : "▶ ")}
                  {cat}
                </span>
                <span style={{ color: "var(--muted)", fontWeight: 500, fontSize: 12 }}>
                  {items.length} items · {fmt(catTotal)}
                  {assignees.size > 0 && (
                    <span style={{ color: "var(--green)", marginLeft: 8 }}>
                      · {assignees.size} tagged
                    </span>
                  )}
                </span>
              </button>

              {expanded && (
                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
                  {longReceipt && (
                    <div className="row" style={{ gap: 6, paddingLeft: 4 }}>
                      <button
                        className="chip-btn"
                        onClick={() => shareCategoryByAll(cat)}
                        style={{ fontSize: 11 }}
                      >
                        Share whole category by everyone
                      </button>
                    </div>
                  )}
                  {items.map((it) => (
                    <div key={it.id} className="card" style={{ padding: 12 }}>
                      <div className="row between" style={{ marginBottom: 8 }}>
                        <div>
                          <div className="name" style={{ fontWeight: 600, fontSize: 13 }}>{it.name}</div>
                          <div className="qty" style={{ color: "var(--muted)", fontSize: 11 }}>
                            × {it.qty} · {fmt(it.unitPriceCents)} each
                          </div>
                        </div>
                        <div className="price" style={{ fontWeight: 700 }}>
                          {fmt(it.qty * it.unitPriceCents)}
                        </div>
                      </div>
                      <div className="row wrap" style={{ gap: 6 }}>
                        {state.squad.map((p) => {
                          const on = it.consumerIds.includes(p.id);
                          return (
                            <button
                              key={p.id}
                              className={`person-chip${on ? " on" : ""}`}
                              onClick={() => togglePerson(it.id, p.id)}
                              style={{ border: "1px solid var(--line)" }}
                            >
                              <span className="avatar">{p.emoji ?? p.name[0]}</span>
                              {p.name}
                            </button>
                          );
                        })}
                      </div>
                      {it.consumerIds.length === 0 && (
                        <div className="subtle" style={{ marginTop: 6, fontSize: 11 }}>
                          Shared by everyone
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button className="btn primary block" onClick={() => nav("/settle")}>
        {t("allocate.btn.settle")} ({totalItems} · {fmt(receipt.items.reduce((s, it) => s + it.qty * it.unitPriceCents, 0))})
      </button>
    </>
  );
}
