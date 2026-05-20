# SmartSplit — Teammate Handoff

> Open this folder in Claude Code (`cd smartsplit-demo-handoff && claude`) and start with the prompts in the "Use Claude Code to merge" section below.

## 30-second summary

Mobile-first React SPA. 5-step pitch flow (Home → Capture → Squad → Allocate → Settle) plus a `/guide` page with 4-panel scenario comics.

**Capture pipeline** = Tesseract.js OCR in the browser → MiniMax-M2.7 structures raw text into JSON items. Four pre-built **Australian sample receipts** (Woolworths, Single O café, Chin Chin, Roll'd via Uber Eats) on the Capture screen for demo-safe fallback.

State lives in one React Context (`useStore`), persisted to `localStorage`. No backend. No build of an MVP missing.

## Run it

```bash
npm install
npm run dev
# → http://localhost:5173/
```

`.env.local` ships with the MiniMax key. To open on your phone, the printed
`Network:` URL works on the same wifi. The Vite config already proxies
`/minimax/*` → `https://api.minimax.io` so browser CORS doesn't bite.

If real receipt photos still don't parse cleanly, tap any **sample card** at
the bottom of `/capture` — the rest of the flow runs identically.

## File map (what to read first)

```
src/
  App.tsx                       routes
  main.tsx                      entry, wraps app in StoreProvider
  components/
    TopBar.tsx, PitchStrip.tsx  shared chrome
    ReceiptCard.tsx             visual mock of an Aussie receipt
  routes/
    Home.tsx                    problem framing + timeline
    Capture.tsx                 photo + sample picker  ← main demo screen
    Squad.tsx                   group editing
    Allocate.tsx                per-item × per-person tagging
    Settle.tsx                  final amounts + memory
    Guide.tsx                   /guide — 4-panel comics
  lib/
    types.ts                    domain types
    split.ts                    pure integer-cent split math
    storage.tsx                 React Context + localStorage
    minimax.ts                  Tesseract + MiniMax pipeline
    samples.ts                  4 Australian sample receipts
    comics.ts                   3 user-guide scenarios
  styles/theme.css              single CSS file
```

## What changed recently (so you know what to review)

1. **Refactored from two parallel codebases to one React SPA.** Deleted
   `site/*.html`, `server.mjs`, and the verify script.
2. **Two-stage OCR pipeline** (`src/lib/minimax.ts`): Tesseract.js runs
   in-browser, MiniMax-M2.7 structures the raw text. Falls back to a regex
   parser when no key is set.
3. **Vite dev-proxy** (`vite.config.ts`) for the MiniMax endpoint —
   solves the CORS error when calling the API directly from the browser.
4. **Aussie sample gallery** (`src/lib/samples.ts` + `ReceiptCard`) —
   four bulletproof demo receipts.
5. **User guide** (`/guide`) — three 4-panel comics explaining the
   vegetarian, birthday-person, and long-trip scenarios.
6. **PitchStrip** at the top of every page — highlights the current
   step of the 5-stage demo flow.

## Pitch deck

`SmartSplit_Roadshow.pptx` is at the repo root. 8 slides aligned to the
6-section / 360-second pitch format (50 + 25 + 45 + 30 + 180 + 30).
Speaker notes contain the per-second beat plan.

## Use Claude Code to merge

Open this folder in Claude Code and try one of these to start:

- **"Summarise the architecture in 5 bullet points, then list everything that's still rough."**
- **"Show me the Capture screen's data flow from `onFile` to the persisted store."**
- **"Diff what's in `src/lib/minimax.ts` against what we'd need to switch to a different vision provider."**
- **"Walk me through `src/lib/split.ts` and write a vitest covering the existing $323.40 unequal-dinner scenario."**

If you have your own branch you want to fold this into:

```bash
git init && git add . && git commit -m "smartsplit handoff baseline"
# then in your other repo: git remote add handoff <this folder>, git fetch, git merge handoff/main
```

…or just ask Claude Code: **"Help me merge my branch in `~/path/to/my-branch` into this codebase, keeping the existing routes and only adopting the new /guide and sample-receipt features."**

## Known limits

- Real-photo OCR works but is touchy on noisy receipts. Console shows the
  Tesseract output if you want to debug — open DevTools and look for
  `[SmartSplit]` logs.
- MiniMax-M2.7 is text-only, so the photo never reaches it directly —
  see the diagram on slide 4 of the deck for the full pipeline.
- No backend. Clearing browser storage clears your history.

## Need the API key

`.env.local` is in the zip with `VITE_MINIMAX_KEY=` already filled in.
Don't commit it. `.gitignore` excludes `*.local` so a default `git add .`
won't pick it up.
