/**
 * Tiny client for the /api/sync Netlify Function. Used by Memory (host)
 * and Status (recipient) to keep their views in sync without a database.
 *
 * Falls back gracefully when offline / function down: callers should treat
 * sync as best-effort.
 */
import type { StatusSnapshot } from "./sharing";

const ENDPOINT = "/api/sync";

export interface SyncResponse {
  exists: boolean;
  state?: StatusSnapshot;
}

export async function pullState(id: string): Promise<SyncResponse | null> {
  try {
    const res = await fetch(`${ENDPOINT}?id=${encodeURIComponent(id)}`, { method: "GET" });
    if (!res.ok) return null;
    return (await res.json()) as SyncResponse;
  } catch {
    return null;
  }
}

export async function pushState(id: string, state: StatusSnapshot): Promise<boolean> {
  try {
    const res = await fetch(`${ENDPOINT}?id=${encodeURIComponent(id)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(state),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Short, URL-safe room ID. 11 chars = ~66 bits of entropy. Plenty for demo. */
export function newRoomId(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let s = "";
  for (let i = 0; i < 11; i++) {
    s += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return s;
}
