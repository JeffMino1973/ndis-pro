// 2027 Shift Note HTML workbook templates — one per rostered shift type.
// workbookKey matches the CATALOG id embedded in the workbook HTML and its
// local record store key (shift-notes-2027-individual-<workbookKey>-v1).
const MEDIA = "https://base44.app/api/apps/69d54775d9a169daad84a133/files/mp/public/69d54775d9a169daad84a133/";

// Blank shift notes are attached to every rostered shift from this date onward
export const SHIFT_NOTE_ATTACH_FROM = "2027-01-01";

export const SHIFT_NOTE_TEMPLATES = [
  {
    id: "2027_mon_weekly_organisation",
    workbookKey: "mon",
    label: "Monday — Weekly Organisation",
    description: "2027 workbook · 9:00am–12:00pm",
    days: ["Monday"],
    start_time: "09:00",
    end_time: "12:00",
    program_types: ["Domestic Skills", "Life Skills Program"],
    url: `${MEDIA}8f4233e2010b4d2e3c3ae7e8c0eb9851_5976d84c64f9165fed186fda39a108b1_01_Monday_Weekly_Organisation_Shift_Notes.html`,
  },
  {
    id: "2027_tue_am_travel",
    workbookKey: "tue_am",
    label: "Tuesday AM — Supported Travel to The Avenue",
    description: "2027 workbook · 7:30am–9:30am",
    days: ["Tuesday"],
    start_time: "07:30",
    end_time: "09:30",
    program_types: ["Travel Training", "Community Program"],
    url: `${MEDIA}c8a932f9e423dc8ce5b8183709bf2b19_43d40f2aa84e18990bdc8a11e0da0e18_02_Tuesday_AM_Travel_Shift_Notes.html`,
  },
  {
    id: "2027_tue_pm_travel",
    workbookKey: "tue_pm",
    label: "Tuesday PM — Supported Return Travel",
    description: "2027 workbook · 3:00pm–5:00pm",
    days: ["Tuesday"],
    start_time: "15:00",
    end_time: "17:00",
    program_types: ["Travel Training", "Community Program"],
    url: `${MEDIA}4df114bbdca6518728071a83f45debea_439bc9cd5d9da905845b3b5ce0fd1c35_03_Tuesday_PM_Travel_Shift_Notes.html`,
  },
  {
    id: "2027_wed_am_domestic_living",
    workbookKey: "wed_am",
    label: "Wednesday AM — Functional Domestic Living Skills",
    description: "2027 workbook · 9:00am–12:00pm",
    days: ["Wednesday"],
    start_time: "09:00",
    end_time: "12:00",
    program_types: ["Domestic Skills"],
    url: `${MEDIA}a22cace831dc0e4f54d599806c919a32_4309264036f278d54838266b4e5ba716_04_Wednesday_AM_Domestic_Living_Shift_Notes.html`,
  },
  {
    id: "2027_wed_pm_household_shopping",
    workbookKey: "wed_pm",
    label: "Wednesday PM — Household Shopping and Organisation",
    description: "2027 workbook · 12:00pm–3:00pm",
    days: ["Wednesday"],
    start_time: "12:00",
    end_time: "15:00",
    program_types: ["Weekly Shopping", "Domestic Skills"],
    url: `${MEDIA}266042bfb2cc06de3a0a9c16ef811ca6_da773623e5f32ff6a84c0234221d2c04_05_Wednesday_PM_Household_Shopping_Shift_Notes.html`,
  },
  {
    id: "2027_thu_am_travel",
    workbookKey: "thu_am",
    label: "Thursday AM — Supported Travel to The Avenue",
    description: "2027 workbook · 7:30am–9:30am",
    days: ["Thursday"],
    start_time: "07:30",
    end_time: "09:30",
    program_types: ["Travel Training", "Community Program"],
    url: `${MEDIA}912d6316a546114f6aad51fa9d0950f3_14f619a54a6ca1cbbef9b5b9b50d7f91_06_Thursday_AM_Travel_Shift_Notes.html`,
  },
  {
    id: "2027_thu_pm_travel",
    workbookKey: "thu_pm",
    label: "Thursday PM — Supported Return Travel",
    description: "2027 workbook · 3:00pm–5:00pm",
    days: ["Thursday"],
    start_time: "15:00",
    end_time: "17:00",
    program_types: ["Travel Training", "Community Program"],
    url: `${MEDIA}f0d18f37044b5cd9ea2ebb1f280857c8_a8f70fe32899547819841308e17fe7b5_07_Thursday_PM_Travel_Shift_Notes.html`,
  },
  {
    id: "2027_fri_cooking",
    workbookKey: "fri",
    label: "Friday — Cooking and Meal Preparation",
    description: "2027 workbook · 9:00am–12:00pm",
    days: ["Friday"],
    start_time: "09:00",
    end_time: "12:00",
    program_types: ["Domestic Skills", "Life Skills Program"],
    url: `${MEDIA}3d3b1624b793211dbad42cffa088d434_b91f3cc73f8b9f7eb5e71325efd2a397_08_Friday_Cooking_Shift_Notes.html`,
  },
  {
    id: "2027_sat_am_household_management",
    workbookKey: "sat_am",
    label: "Saturday AM — Household Management",
    description: "2027 workbook · 10:00am–1:00pm",
    days: ["Saturday"],
    start_time: "10:00",
    end_time: "13:00",
    program_types: ["Domestic Skills"],
    url: `${MEDIA}5c66d381592112286e47c69c156fb8f0_eb42aa0cd76a013d8c30d2a108ddfda5_09_Saturday_AM_Household_Management_Shift_Notes.html`,
  },
  {
    id: "2027_sat_pm_domestic_independence",
    workbookKey: "sat_pm",
    label: "Saturday PM — Domestic Independence",
    description: "2027 workbook · 2:00pm–5:00pm",
    days: ["Saturday"],
    start_time: "14:00",
    end_time: "17:00",
    program_types: ["Domestic Skills"],
    url: `${MEDIA}89e3a24cf421c0e2ecf199725a6bb848_fab896cf0ec90523b81fe5fb8c428229_10_Saturday_PM_Domestic_Independence_Shift_Notes.html`,
  },
  {
    id: "2027_sun_community_access",
    workbookKey: "sun",
    label: "Sunday — Community Access and Participation",
    description: "2027 workbook · 12:30pm–3:30pm",
    days: ["Sunday"],
    start_time: "12:30",
    end_time: "15:30",
    program_types: ["Community Program", "Travel Training"],
    url: `${MEDIA}e8700fd76ef25a439e14542e18dca97b_8741c483aa30eca9823d95968bd4cd63_11_Sunday_Community_Access_Shift_Notes.html`,
  },
];

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function getDayOfWeek(dateStr) {
  if (!dateStr) return "";
  try {
    return DAY_NAMES[new Date(dateStr + "T00:00:00").getDay()];
  } catch {
    return "";
  }
}

const toMinutes = (hhmm) => {
  if (!hhmm) return null;
  const [h, m] = String(hhmm).split(":").map(Number);
  if (Number.isNaN(h)) return null;
  return h * 60 + (m || 0);
};

// Find the workbook for a given shift: match the day, then pick the AM/PM
// workbook whose start time is closest to the shift's start time.
export function getTemplateForShift(shift) {
  if (!shift) return null;
  const dow = getDayOfWeek(shift.date);
  const dayMatches = SHIFT_NOTE_TEMPLATES.filter((t) => t.days.includes(dow));
  const pool = dayMatches.length ? dayMatches : SHIFT_NOTE_TEMPLATES;
  if (pool.length === 1) return pool[0];

  const shiftStart = toMinutes(shift.start_time);
  if (shiftStart != null) {
    let best = null;
    let bestDiff = Infinity;
    for (const t of pool) {
      const s = toMinutes(t.start_time);
      if (s == null) continue;
      const diff = Math.abs(s - shiftStart);
      if (diff < bestDiff) {
        best = t;
        bestDiff = diff;
      }
    }
    if (best) return best;
  }
  return pool.find((t) => t.program_types.includes(shift.program_type)) || pool[0];
}