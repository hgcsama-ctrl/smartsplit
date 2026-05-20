/**
 * Single source of truth for what each person looks like on Memory / Status.
 * Replaces the boolean spaghetti of `isPayer && !row.paid && row.owedCents > 0`
 * with a named state machine.
 */
import type { SettledRow, HistoryEntry } from "./types";

export type RowState =
  | "payer"     // ★ paid the bill — collector, never clickable
  | "settled"   // ✓ paid or auto-settled (zero owing)
  | "owing";    // 💰 still owes — clickable

export function rowStateOf(row: SettledRow, paidById?: string): RowState {
  if (row.personId === paidById) return "payer";
  if (row.paid) return "settled";
  if (row.owedCents === 0) return "settled"; // auto-settled by definition
  return "owing";
}

export function rowStateLabel(s: RowState): string {
  return s === "payer"   ? "Paid the bill — collector"
       : s === "settled" ? "Settled"
       :                   "Owes";
}

/**
 * Apply auto-settlement: anyone with zero owed (including the payer) gets
 * paid=true on save. Keeps downstream UI and sync simple.
 */
export function normaliseRows(entry: HistoryEntry): HistoryEntry {
  return {
    ...entry,
    perPerson: entry.perPerson.map((r) => ({
      ...r,
      paid: r.personId === entry.paidByPersonId || r.owedCents === 0 || r.paid,
    })),
  };
}
