/**
 * Australian sample receipts — bulletproof demo fallback.
 * Each sample maps cleanly into ParsedReceipt so it flows through the
 * exact same Squad → Allocate → Settle pipeline as a real photo.
 */
import type { ParsedReceipt } from "./minimax";

export interface SampleReceipt {
  id: string;
  badge: string;
  vendor: string;
  abn?: string;
  address: string;
  placeName: string;
  dateLabel: string;
  paymentLine: string;
  accent: string; // hex for the card stripe
  data: Omit<ParsedReceipt, "elapsedMs" | "source" | "rawText">;
}

export const AUSSIE_SAMPLES: SampleReceipt[] = [
  {
    id: "collingwood",
    badge: "🏉 Pies vs Blues",
    vendor: "THE GEM BAR",
    abn: "ABN 41 622 805 318",
    address: "289 Wellington St, Collingwood VIC 3066",
    placeName: "Collingwood, VIC · Round 9, Pies vs Blues",
    dateLabel: "Fri 15 May 2026 · 22:48",
    paymentLine: "EFTPOS Visa Debit •••• 7710  ·  Card surcharge 1.2%",
    accent: "#0E2148",
    data: {
      title: "The Gem · Pies vs Blues Round 9",
      placeName: "Collingwood, VIC",
      serviceFeeRate: 0,
      items: [
        // Shared sides — everyone digs in
        { name: "Bowl of Hot Chips w/ Gravy", qty: 2, unitPriceCents: 1200 },
        { name: "Loaded Wedges (sour cream + sweet chilli)", qty: 1, unitPriceCents: 1800 },
        // Magpie matchday special — only for the four drinkers
        { name: "Magpie Pot Special · Carlton Draught", qty: 8, unitPriceCents: 900 },
        { name: "Coopers Pale Ale Pint", qty: 2, unitPriceCents: 1500 },
        { name: "House Red 250ml", qty: 2, unitPriceCents: 1300 },
        // DD's drinks
        { name: "Lemon Lime & Bitters", qty: 3, unitPriceCents: 700 },
      ],
    },
  },
  {
    id: "chinchin",
    badge: "🍜 Dinner",
    vendor: "CHIN CHIN",
    abn: "ABN 33 145 209 887",
    address: "125 Flinders Ln, Melbourne VIC 3000",
    placeName: "Melbourne CBD, VIC",
    dateLabel: "17 May 2026 · 19:55",
    paymentLine: "Split charged to host card · Visa •••• 9082",
    accent: "#c2410c",
    data: {
      title: "Chin Chin · birthday dinner",
      placeName: "Melbourne CBD, VIC",
      serviceFeeRate: 0.1,
      items: [
        { name: "Crispy Caramelised Pork", qty: 2, unitPriceCents: 3800 },
        { name: "Kingfish Sashimi", qty: 1, unitPriceCents: 2800 },
        { name: "Coconut Tiger Prawns", qty: 1, unitPriceCents: 4200 },
        { name: "Sticky Beef Short Rib", qty: 1, unitPriceCents: 4500 },
        { name: "Wok Greens", qty: 2, unitPriceCents: 1600 },
        { name: "Jasmine Rice", qty: 4, unitPriceCents: 500 },
        { name: "House Negroni", qty: 2, unitPriceCents: 2200 },
        { name: "NA Spritz", qty: 2, unitPriceCents: 1400 },
      ],
    },
  },
  {
    id: "woolies",
    badge: "🛒 Grocery",
    vendor: "WOOLWORTHS",
    abn: "ABN 88 000 014 675",
    address: "Coogee Bay Rd, Coogee NSW 2034",
    placeName: "Coogee, NSW",
    dateLabel: "18 May 2026 · 18:42",
    paymentLine: "EFTPOS Visa Credit •••• 4421",
    accent: "#0c8a3d",
    data: {
      title: "Woolworths · Coogee weekly shop",
      placeName: "Coogee, NSW",
      serviceFeeRate: 0,
      items: [
        { name: "Tip Top White Bread 700g", qty: 1, unitPriceCents: 450 },
        { name: "Pura Full Cream Milk 2L", qty: 2, unitPriceCents: 360 },
        { name: "Free Range Eggs 12pk", qty: 1, unitPriceCents: 690 },
        { name: "Lurpak Butter 250g", qty: 1, unitPriceCents: 875 },
        { name: "Bananas Cavendish (kg)", qty: 1, unitPriceCents: 320 },
        { name: "Cherry Tomatoes 250g", qty: 2, unitPriceCents: 450 },
        { name: "Coopers Pale Ale 6pk", qty: 1, unitPriceCents: 2200 },
      ],
    },
  },
  {
    id: "cafe",
    badge: "☕ Brunch",
    vendor: "SINGLE O SURRY HILLS",
    abn: "ABN 47 156 002 991",
    address: "60-64 Reservoir St, Surry Hills NSW 2010",
    placeName: "Surry Hills, NSW",
    dateLabel: "18 May 2026 · 10:14",
    paymentLine: "Apple Pay · Mastercard",
    accent: "#b85042",
    data: {
      title: "Single O · Sunday brunch",
      placeName: "Surry Hills, NSW",
      serviceFeeRate: 0,
      items: [
        { name: "Flat White (oat)", qty: 2, unitPriceCents: 580 },
        { name: "Long Black", qty: 1, unitPriceCents: 520 },
        { name: "Bacon & Egg Roll", qty: 2, unitPriceCents: 1450 },
        { name: "Smashed Avo + Feta", qty: 1, unitPriceCents: 2200 },
        { name: "Banana Bread (toasted)", qty: 1, unitPriceCents: 880 },
      ],
    },
  },
  {
    id: "ubereats",
    badge: "🛵 Uber Eats",
    vendor: "ROLL'D — VIA UBER EATS",
    abn: "ORDER #B5C-2914",
    address: "Delivered to 27 King St, Newtown NSW 2042",
    placeName: "Newtown, NSW",
    dateLabel: "16 May 2026 · 20:08",
    paymentLine: "Uber Cash · receipt #B5C-2914",
    accent: "#0E2148",
    data: {
      title: "Roll'd · housemate dinner",
      placeName: "Newtown, NSW",
      serviceFeeRate: 0.05, // delivery + service combined into a flat 5%
      items: [
        { name: "Pho Bo (Beef)", qty: 2, unitPriceCents: 1690 },
        { name: "Pho Ga (Chicken)", qty: 1, unitPriceCents: 1690 },
        { name: "Combination Pho (LG)", qty: 1, unitPriceCents: 1990 },
        { name: "Fresh Spring Rolls (3pc)", qty: 2, unitPriceCents: 990 },
        { name: "Crispy Pork Banh Mi", qty: 1, unitPriceCents: 1490 },
        { name: "Vietnamese Iced Coffee", qty: 3, unitPriceCents: 650 },
      ],
    },
  },
];

export function sampleSubtotalCents(s: SampleReceipt): number {
  return s.data.items.reduce((sum, it) => sum + it.qty * it.unitPriceCents, 0);
}
