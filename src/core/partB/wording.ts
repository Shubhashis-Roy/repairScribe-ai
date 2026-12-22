import { round2 } from "./money.ts";
import type {
  BillDirection,
  MeterMoney,
  Tariff,
  TextStats,
  TriageGroup,
  Urgency,
} from "./types.ts";

export const TEXT_FALLBACK_NOTE =
  "AI wording unavailable (AI service busy or check failed); standard wording used.";

const URGENCY_OPENING: Record<Urgency, string> = {
  today: "Today",
  this_week: "This week",
  scheduled: "Scheduled",
  monitor: "Monitor",
};

const DIRECTION_PHRASE: Record<BillDirection, string> = {
  held: "held off the bill",
  too_low: "too low",
  too_high: "too high",
  none: "",
};

function count(n: number, singular: string): string {
  return `${n} ${singular}${n === 1 ? "" : "s"}`;
}

export function urgencyLine(group: TriageGroup, currency: string): string {
  const opening = URGENCY_OPENING[group.urgency];
  const perNight = round2(group.money.aedPerNight);
  const nights = group.nightsRunning;

  const reach =
    perNight > 0
      ? `about ${currency} ${perNight.toFixed(2)} a night ` +
        `${DIRECTION_PHRASE[group.money.direction]} on ${count(group.meterCount, "meter")}`
      : group.meterCount > 1
        ? `no effect on the bill, but ${count(group.meterCount, "meter")} across ` +
          `${count(group.floors.length, "floor")} are affected`
        : `no effect on the bill, and 1 meter affected`;

  const running = nights > 1 ? `, running for ${count(nights, "night")}` : "";

  return `${opening}: ${reach}${running}.`;
}

export function textSourceNote(group: TriageGroup, text: TextStats): string | null {
  if (group.textSource === "ai") return null;
  if (!text.enabled) return null;
  return TEXT_FALLBACK_NOTE;
}

export function textSummaryLine(text: TextStats): string {
  if (!text.enabled) {
    return `every work order below uses the standard wording (the AI pass was off).`;
  }

  const total = text.groupsAi + text.groupsTemplate;
  const paragraph = text.summarySource === "ai" ? " and the paragraph above" : "";
  const fallback =
    text.groupsTemplate > 0
      ? ` ${text.groupsTemplate} used the standard wording instead ` +
        `(AI service busy or check failed).`
      : "";

  return (
    `${text.groupsAi} of ${total} work orders written by the model${paragraph}.${fallback} ` +
    `Every figure is the program's own arithmetic, whoever wrote the words around it.`
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

interface Parts {
  year: string;
  month: string;
  day: string;
}

function parts(iso: string): Parts | null {
  const match = ISO_DATE.exec(iso);
  if (match === null) return null;
  const month = MONTHS[Number(match[2]) - 1];
  if (month === undefined) return null;
  return { year: match[1] ?? "", month, day: String(Number(match[3])) };
}

export function formatNight(iso: string): string {
  const value = parts(iso);
  return value === null ? iso : `${value.day} ${value.month} ${value.year}`;
}

export function formatNightRange(nights: string[]): string {
  const sorted = [...new Set(nights)].sort();
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (first === undefined || last === undefined) return "";
  if (first === last) return formatNight(first);

  const from = parts(first);
  const to = parts(last);
  if (from === null || to === null) return `${formatNight(first)} - ${formatNight(last)}`;

  if (from.year !== to.year) return `${formatNight(first)} - ${formatNight(last)}`;
  if (from.month !== to.month) {
    return `${from.day} ${from.month} - ${to.day} ${to.month} ${to.year}`;
  }
  return `${from.day}-${to.day} ${from.month} ${from.year}`;
}

export interface MoneyBasis {
  summary: string[];
  perMeter: { meterId: string; line: string }[];
}

const METHOD: Record<string, string> = {
  reading_held:
    "readings cannot be trusted, so each bill is held or estimated at the unit's usual night",
  under_counting: "each meter counted less than the water it passed, so the bill is short by the difference",
  over_counting: "each meter counted more than the water it passed, so the bill is over by the difference",
  unexplained_spike:
    "use is far above the unit's usual night and nothing in these files explains it",
  catch_up:
    "nights were missed and the meter caught up in one reading; spread over those nights the use is normal",
  service_only: "no change to the resident's bill; the waste is pump and chiller energy",
  no_bill_effect: "no effect on the bill",
  bill_effect_unknown: "the effect on the bill cannot be worked out from these files",
};

function kwhFrom(aedPerNight: number, tariff: Tariff): number {
  if (tariff.perKwh <= 0) return 0;
  return Math.round((aedPerNight / tariff.perKwh) * 10) / 10;
}

export function moneyBasis(group: TriageGroup, parts: MeterMoney[], tariff: Tariff): MoneyBasis {
  const perMeter = parts.map((part) => ({
    meterId: part.meterId,
    line: part.basis.replace(new RegExp(`^${group.rule}:\\s*`), ""),
  }));

  if (parts.length < 2) {
    return { summary: group.money.basis, perMeter: [] };
  }

  const bySubCause = new Map<string, MeterMoney[]>();
  for (const part of parts) {
    bySubCause.set(part.subCause, [...(bySubCause.get(part.subCause) ?? []), part]);
  }

  const summary = [...bySubCause.entries()].map(([subCause, members]) => {
    const method = METHOD[subCause] ?? `worked out the same way for each meter`;
    const aedPerNight = members.reduce((sum, part) => sum + part.aedPerNight, 0);
    const kwh = kwhFrom(aedPerNight, tariff);
    const size = count(members.length, "meter");
    const scale = kwh > 0 ? `${size}, ${kwh.toFixed(1)} kWh a night in total` : size;
    return `${group.rule}: ${method}: ${scale}.`;
  });

  return { summary, perMeter };
}
