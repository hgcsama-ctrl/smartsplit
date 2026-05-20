// Netlify Function — minimal status sync backend.
// Read/write JSON state keyed by a short ID. Netlify Blobs handles storage,
// no separate account or DB to configure.
//
// GET  /api/sync?id=<shortId>           → returns the latest stored state
// POST /api/sync?id=<shortId>           → body becomes the new state
//
// State shape is opaque to the function — client is the source of truth.
// Free-tier Blobs limits: plenty for a class demo. Cold-start ~150ms.

import type { Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";

export default async (req: Request, _ctx: Context): Promise<Response> => {
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id || !/^[a-zA-Z0-9_-]{3,64}$/.test(id)) {
    return json({ error: "missing or invalid id" }, 400);
  }

  const store = getStore("splits");

  if (req.method === "GET") {
    const raw = await store.get(id);
    if (!raw) return json({ exists: false }, 200);
    try {
      return json({ exists: true, state: JSON.parse(raw) }, 200);
    } catch {
      return json({ error: "corrupted" }, 500);
    }
  }

  if (req.method === "POST" || req.method === "PUT") {
    const body = await req.text();
    if (body.length > 64 * 1024) return json({ error: "payload too large" }, 413);
    try {
      JSON.parse(body); // validate JSON
    } catch {
      return json({ error: "invalid json" }, 400);
    }
    await store.set(id, body);
    return json({ ok: true }, 200);
  }

  return json({ error: "method not allowed" }, 405);
};

function json(obj: unknown, status: number): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
      "cache-control": "no-store",
    },
  });
}

export const config = { path: "/api/sync" };
