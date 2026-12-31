// NDIS price arrangements are date-effective. Each item keeps its rate history;
// lookups resolve the rate that applied on a given date (yyyy-MM-dd).
// Rates up to 31/12/2026 come from the 2026 price schedule; rates from
// 01/01/2027 come from the new pricing arrangements.

const COMMUNITY = "Access Community Social and Rec Activ - Standard";

export const NDIS_ITEMS = [
  {
    code: "01_004_0107_1_1",
    name: "Assistance with Personal Domestic Activities",
    category: "Core Supports",
    unit: "Hour",
    rates: [
      { from: "2026-07-01", to: "2026-12-31", rate: 61.16 },
      { from: "2027-01-01", rate: 65.73 },
    ],
  },
  {
    code: "04_104_0125_6_1",
    name: `${COMMUNITY} - Weekday Daytime`,
    category: "Core Supports",
    unit: "Hour",
    rates: [
      { from: "2026-07-01", to: "2026-12-31", rate: 73.58 },
      { from: "2027-01-01", rate: 58.86 },
    ],
  },
  {
    code: "04_103_0125_6_1",
    name: `${COMMUNITY} - Weekday Evening`,
    category: "Core Supports",
    unit: "Hour",
    rates: [
      { from: "2026-07-01", to: "2026-12-31", rate: 81.07 },
    ],
  },
  {
    code: "04_105_0125_6_1",
    name: `${COMMUNITY} - Saturday`,
    category: "Core Supports",
    unit: "Hour",
    rates: [
      { from: "2026-07-01", to: "2026-12-31", rate: 103.54 },
      { from: "2027-01-01", rate: 82.83 },
    ],
  },
  {
    code: "04_106_0125_6_1",
    name: `${COMMUNITY} - Sunday`,
    category: "Core Supports",
    unit: "Hour",
    rates: [
      { from: "2026-07-01", to: "2026-12-31", rate: 133.50 },
      { from: "2027-01-01", rate: 106.80 },
    ],
  },
  {
    code: "04_102_0125_6_1",
    name: `${COMMUNITY} - Public Holiday`,
    category: "Core Supports",
    unit: "Hour",
    rates: [
      { from: "2027-01-01", rate: 130.77 },
    ],
  },
  {
    code: "01_801_0138_1_1",
    name: "Support Independent Living",
    category: "Core Supports",
    unit: "Hour",
    rates: [
      { from: "2026-07-01", to: "2026-12-31", rate: 73.58 },
    ],
  },
];

export const NDIS_ITEMS_BY_CODE = Object.fromEntries(NDIS_ITEMS.map((i) => [i.code, i]));

export function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Rate that applied on `date` (yyyy-MM-dd). Falls back to the earliest known
// rate for dates before the first schedule; returns null when the item has no
// rate for the requested date.
export function ndisRateFor(code, date) {
  const item = NDIS_ITEMS_BY_CODE[code];
  if (!item) return null;
  const d = date || todayStr();
  const match = item.rates.find((r) => (!r.from || d >= r.from) && (!r.to || d <= r.to));
  if (match) return match.rate;
  const earliest = item.rates[0];
  if (earliest && earliest.from && d < earliest.from) return earliest.rate;
  return null;
}

export function ndisItemFor(code, date) {
  const item = NDIS_ITEMS_BY_CODE[code];
  if (!item) return null;
  const rate = ndisRateFor(code, date);
  return rate == null ? null : { ...item, rate };
}

// Items available on `date` with their resolved rate for that date.
export function ndisItemsForDate(date) {
  const d = date || todayStr();
  return NDIS_ITEMS.map((i) => ndisItemFor(i.code, d)).filter(Boolean);
}