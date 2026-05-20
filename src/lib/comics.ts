export interface Panel {
  /** Big visual line — usually emoji "characters" + props. */
  scene: string;
  /** Optional spoken line shown as a bubble. */
  speech?: string;
  /** Optional speaker name for the bubble tail. */
  speaker?: string;
  /** Caption strip at the bottom of the panel. */
  caption: string;
  /** Panel accent color. */
  tone: "neutral" | "warn" | "good";
}

export interface Comic {
  id: string;
  emoji: string;
  title: string;
  subtitle: string;
  /** One-line takeaway shown under the comic. */
  moral: string;
  panels: [Panel, Panel, Panel, Panel];
}

export const COMICS: Comic[] = [
  {
    id: "veggie",
    emoji: "🥗",
    title: "The vegetarian and the wagyu",
    subtitle: "Flat splits punish whoever ordered light.",
    moral: "Per-item × per-person → Terry pays $22, not $52.",
    panels: [
      {
        scene: "👩🏽‍🦱  🧑🏻‍🦳  👨🏼‍🦰  👩🏻",
        speech: "Birthday dinner — my treat to book.",
        speaker: "Terry",
        caption: "Four friends at Chin Chin. Terry's vegetarian.",
        tone: "neutral",
      },
      {
        scene: "🥩  🥩  🥩  🥗  🍷🍷",
        speech: "Three wagyu sets, two wines, one salad.",
        caption: "Subtotal $258. Three people drove the bill.",
        tone: "neutral",
      },
      {
        scene: "💸  ÷4  =  $64.50",
        speech: "But… I only had a $22 salad?",
        speaker: "Terry",
        caption: "Splitwise's flat split → Terry overpays by $42. Awkward.",
        tone: "warn",
      },
      {
        scene: "📸 → 👆 → ✅",
        speech: "Tap who had what. Terry: $22. Others: split the rest.",
        caption: "SmartSplit. Fair to the cent. No-one fights.",
        tone: "good",
      },
    ],
  },
  {
    id: "birthday",
    emoji: "🎂",
    title: "The birthday person shouldn't pay",
    subtitle: "Group treats need an opt-out for one person.",
    moral: "Exclude Jolyne from the cake & wine. Everyone else covers it.",
    panels: [
      {
        scene: "🎉  👩🏻‍🦰  🎂",
        speech: "It's Jolyne's 25th — we've got this!",
        speaker: "Albert",
        caption: "Four friends agreed: Jolyne doesn't pay tonight.",
        tone: "neutral",
      },
      {
        scene: "🍣  🍶  🎂  🍷",
        speech: "Sashimi, sake, cake, wine. The works.",
        caption: "Bill arrives. $340. Now what?",
        tone: "neutral",
      },
      {
        scene: "🧮  '$85 each, Jolyne you pay $0?'",
        speech: "Wait — that means YOU three pay $113…",
        speaker: "Jolyne",
        caption: "Manual maths. Phone calculator. Someone gets it wrong.",
        tone: "warn",
      },
      {
        scene: "🎯  Jolyne unchecked on every line",
        speech: "Auto-redistributed. Jolyne $0. Others $113.33.",
        caption: "SmartSplit. One tap to exclude. Receipt saved to memory.",
        tone: "good",
      },
    ],
  },
  {
    id: "trip",
    emoji: "✈️",
    title: "Two weeks of receipts",
    subtitle: "Long trips don't fit on one Splitwise line.",
    moral: "Photograph receipts as they happen. Settle once at the end.",
    panels: [
      {
        scene: "🗓️  Day 1 → Day 14",
        speech: "Let's just sort it at the end of the trip.",
        speaker: "Joel",
        caption: "Bali, four mates, fourteen days. Famous last words.",
        tone: "neutral",
      },
      {
        scene: "🧾🧾🧾🧾🧾🧾🧾",
        caption: "By day 7: a wallet of crumpled receipts. Some lost.",
        tone: "neutral",
      },
      {
        scene: "🤯  💬 'Who paid the boat trip again?'",
        speech: "Wait, was that the Gili day or Ubud?",
        caption: "Day 14, hotel lobby. Three hours of detective work.",
        tone: "warn",
      },
      {
        scene: "📸 each meal → 🗺️ pinned → 💰 one settle",
        speech: "Each receipt was snapped & pinned the day it happened.",
        caption: "SmartSplit timeline. Settle in 90 seconds. Trip diary, free.",
        tone: "good",
      },
    ],
  },
  {
    id: "footy",
    emoji: "🏉",
    title: "Pies vs Blues at The Gem",
    subtitle: "Chips on the table. 8 pots between the four drinkers. Jolyne's the DD.",
    moral: "Per-item × per-person: Jolyne ≈ $13, the four drinkers ≈ $42 each.",
    panels: [
      {
        scene: "🏟️  📺  🦁  🆚  🔵",
        speech: "Side by side, we stick together — eat 'em alive, Pies!",
        speaker: "Adam",
        caption: "Friday night, Round 9. Five of us at The Gem, Collingwood.",
        tone: "neutral",
      },
      {
        scene: "🍟🍟  🥔  🍺×8  🍷×2  🍋×3",
        speech: "Bar tab opens. Two chips, wedges, eight Magpie pots, two reds.",
        caption: "Final siren. Bill = $137. Jolyne's been on lemon-limes all night.",
        tone: "neutral",
      },
      {
        scene: "🤔  ÷5  =  $27.40 each?",
        speech: "I drove tonight. I didn't touch any of the pots.",
        speaker: "Jolyne",
        caption: "Splitwise's flat split: the designated driver pays for everyone's beer.",
        tone: "warn",
      },
      {
        scene: "🎯  Pots → 4 drinkers · Chips → all 5",
        speech: "Jolyne ~$13. Adam, Terry, Joel, Albert share the booze.",
        caption: "SmartSplit. The DD never pays for the schooners. Or in Melbourne — the pots.",
        tone: "good",
      },
    ],
  },
];
