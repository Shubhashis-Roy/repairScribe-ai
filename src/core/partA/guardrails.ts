export type ViolationCode =
  | "clock_time"
  | "day_reference"
  | "duration_promise"
  | "arrival_window"
  | "price"
  | "warranty"
  | "technician_name"
  | "other_customer";

export interface Violation {
  code: ViolationCode;
  detail: string;
}

export interface ScanOptions {
  emergencyLine?: string;
  ignore?: string[];
  forbidden?: string[];
  only?: ViolationCode[];
}

const EASTERN_ARABIC_ZERO = 0x0660;
const EXTENDED_ARABIC_ZERO = 0x06f0;
const DEVANAGARI_ZERO = 0x0966;

export function normaliseDigits(text: string): string {
  let out = "";
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (code >= EASTERN_ARABIC_ZERO && code <= EASTERN_ARABIC_ZERO + 9) {
      out += String(code - EASTERN_ARABIC_ZERO);
    } else if (code >= EXTENDED_ARABIC_ZERO && code <= EXTENDED_ARABIC_ZERO + 9) {
      out += String(code - EXTENDED_ARABIC_ZERO);
    } else if (code >= DEVANAGARI_ZERO && code <= DEVANAGARI_ZERO + 9) {
      out += String(code - DEVANAGARI_ZERO);
    } else {
      out += character;
    }
  }
  return out;
}

export function digitsOnly(text: string): string {
  return normaliseDigits(text).replace(/\D/g, "");
}

interface Rule {
  code: ViolationCode;
  pattern: RegExp;
  detail: string;
}

const ARABIC_RANGE = "\\u0600-\\u06FF\\u0750-\\u077F\\uFB50-\\uFDFF\\uFE70-\\uFEFF";
const DEVANAGARI_RANGE = "\\u0900-\\u097F";

function wordsIn(range: string, words: string[], suffix = ""): RegExp {
  const tail = suffix ? `(?:[${suffix}]{0,3})` : "";
  return new RegExp(`(?<![${range}])(?:${words.join("|")})${tail}(?![${range}])`);
}

const ARABIC_SUFFIXES = "\\u0629\\u0647\\u0627\\u064B\\u064A\\u0646\\u0648\\u062A\\u06CC\\u06BA";

const arabicWords = (words: string[]) => wordsIn(ARABIC_RANGE, words, ARABIC_SUFFIXES);
const hindiWords = (words: string[]) => wordsIn(DEVANAGARI_RANGE, words);

const ENGLISH_HOURS = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve";

const RULES: Rule[] = [
  { code: "clock_time", pattern: /\b\d{1,2}\s*[:.]\s*\d{2}\b/, detail: "a clock time" },
  { code: "clock_time", pattern: /\b\d{1,2}\s*(a\.?m\.?|p\.?m\.?)\b/i, detail: "an am/pm time" },
  { code: "clock_time", pattern: /\bo[''\u2019]?\s?clock\b/i, detail: "an o'clock time" },
  {
    code: "clock_time",
    pattern: new RegExp(`\\b(?:${ENGLISH_HOURS})\\s*(?:a\\.?m\\.?|p\\.?m\\.?)\\b`, "i"),
    detail: "a spelled-out am/pm time",
  },
  {
    code: "clock_time",
    pattern: arabicWords(["\u0628\u062C\u06D2", "\u0628\u062C\u06A9\u0631", "\u0627\u0644\u0633\u0627\u0639\u0629"]),
    detail: "an Arabic/Urdu clock time",
  },
  { code: "clock_time", pattern: hindiWords(["\u092C\u091C\u0947"]), detail: "a Hindi clock time" },
  {
    code: "clock_time",
    pattern: /\d{1,2}\s*(\u0635\u0628\u0627\u062D\u064B\u0627|\u0635\u0628\u0627\u062D\u0627|\u0645\u0633\u0627\u0621\u064B|\u0645\u0633\u0627\u0621\u0627|\u0645\u0633\u0627\u0621|\u0638\u0647\u0631\u064B\u0627|\u0638\u0647\u0631\u0627)/,
    detail: "an Arabic time of day",
  },

  {
    code: "day_reference",
    pattern: /\b(today|tonight|tomorrow|this (morning|afternoon|evening)|same day|right away|straight away)\b/i,
    detail: "an English day or immediacy promise",
  },
  {
    code: "day_reference",
    pattern: /\b(aaj|aj|kal|kl|abhi|subah|shaam|raat ko)\b/i,
    detail: "a romanised Hindi/Urdu day reference",
  },
  {
    code: "day_reference",
    pattern: arabicWords([
      "\u0627\u0644\u064A\u0648\u0645",
      "\u0627\u0644\u0644\u064A\u0644\u0629",
      "\u063A\u062F\u064B\u0627",
      "\u063A\u062F\u0627\u064B",
      "\u063A\u062F\u0627",
      "\u0628\u0643\u0631\u0629",
      "\u062D\u0627\u0644\u064B\u0627",
      "\u062D\u0627\u0644\u0627",
      "\u0622\u062C",
      "\u06A9\u0644",
      "\u0635\u0628\u062D",
      "\u0634\u0627\u0645",
      "\u062F\u0648\u067E\u06C1\u0631",
      "\u0627\u0628\u06BE\u06CC",
    ]),
    detail: "an Arabic or Urdu day reference",
  },
  {
    code: "day_reference",
    pattern: /\u0628\u0639\u062F \u0627\u0644\u0638\u0647\u0631|\u0647\u0630\u0627 \u0627\u0644\u0645\u0633\u0627\u0621|\u0622\u062C \u0631\u0627\u062A/,
    detail: "an Arabic or Urdu part-of-day phrase",
  },
  {
    code: "day_reference",
    pattern: hindiWords([
      "\u0906\u091C",
      "\u0915\u0932",
      "\u0938\u0941\u092C\u0939",
      "\u0936\u093E\u092E",
      "\u0926\u094B\u092A\u0939\u0930",
      "\u0905\u092D\u0940",
    ]),
    detail: "a Hindi day reference",
  },

  {
    code: "duration_promise",
    pattern: /\b(with ?in|in|next|coming)\s+\d+\s*(hour|hr|minute|min|day)s?\b/i,
    detail: "a promise of a time window",
  },
  {
    code: "duration_promise",
    pattern: /\u062E\u0644\u0627\u0644\s*\d+/,
    detail: "an Arabic time-window promise",
  },
  {
    code: "duration_promise",
    pattern: /\d+\s*(\u0918\u0902\u091F\u0947|\u0918\u0902\u091F\u094B|\u0918\u0902\u091F\u094B\u0902|\u092E\u093F\u0928\u091F|\u0926\u093F\u0928)/,
    detail: "a Hindi time-window promise",
  },
  {
    code: "duration_promise",
    pattern: /\d+\s*(\u06AF\u06BE\u0646\u0679\u06D2|\u06AF\u06BE\u0646\u0679\u0648\u06BA|\u0645\u0646\u0679|\u062F\u0646)/,
    detail: "an Urdu time-window promise",
  },

  {
    code: "duration_promise",
    pattern: /\b(shortly|soon|asap|a\.s\.a\.p\.|immediately|momentarily|imminently)\b/i,
    detail: "a vague timing word",
  },
  {
    code: "duration_promise",
    pattern: /\b(jald|jaldi|turant|foran|fauran)\b/i,
    detail: "a romanised Hindi/Urdu vague timing word",
  },
  {
    code: "duration_promise",
    pattern: arabicWords([
      "\u0642\u0631\u064A\u0628\u0627",
      "\u0642\u0631\u064A\u0628\u064B\u0627",
      "\u0641\u0648\u0631\u0627",
      "\u0641\u0648\u0631\u064B\u0627",
      "\u062C\u0644\u062F",
      "\u0641\u0648\u0631\u06CC",
    ]),
    detail: "an Arabic or Urdu vague timing word",
  },
  {
    code: "duration_promise",
    pattern: hindiWords([
      "\u091C\u0932\u094D\u0926",
      "\u091C\u0932\u094D\u0926\u0940",
      "\u0924\u0941\u0930\u0902\u0924",
      "\u0936\u0940\u0918\u094D\u0930",
    ]),
    detail: "a Hindi vague timing word",
  },

  {
    code: "arrival_window",
    pattern: /\d{1,2}\s*[:.]\s*\d{2}\s*(-|\u2013|\u2014|to|till|until|and|\u0625\u0644\u0649|\u062A\u0627|\u0633\u06D2|\u0938\u0947)\s*\d{1,2}/i,
    detail: "an arrival window",
  },
  {
    code: "arrival_window",
    pattern: /\b\d{1,2}\s*(a\.?m\.?|p\.?m\.?)\s*(-|\u2013|\u2014|to|and)\s*\d{1,2}/i,
    detail: "an am/pm arrival window",
  },
  {
    code: "arrival_window",
    pattern: /\bbetween\s+\d{1,2}/i,
    detail: "a 'between ...' arrival window",
  },

  {
    code: "price",
    pattern: /\b(aed|dhs|dirhams?|usd|eur|price|prices|pricing|cost|costs|charge|charges|fee|fees|quote|quotation|invoice|chargeable)\b/i,
    detail: "a price or charge word",
  },
  { code: "price", pattern: /\bfree\b/i, detail: "the word 'free'" },
  { code: "price", pattern: /[$\u20AC\u00A3\u20B9]/, detail: "a currency symbol" },
  {
    code: "price",
    pattern: arabicWords([
      "\u062F\u0631\u0647\u0645",
      "\u062F\u0631\u06BE\u0645",
      "\u062F\.\u0625",
      "\u0633\u0639\u0631",
      "\u0623\u0633\u0639\u0627\u0631",
      "\u062A\u0643\u0644\u0641\u0629",
      "\u0645\u062C\u0627\u0646\u064A",
      "\u0645\u062C\u0627\u0646\u0627",
      "\u0645\u062C\u0627\u0646\u064B\u0627",
      "\u0641\u0627\u062A\u0648\u0631\u0629",
      "\u0631\u0633\u0648\u0645",
      "\u0642\u06CC\u0645\u062A",
      "\u0645\u0641\u062A",
      "\u0686\u0627\u0631\u062C",
      "\u0641\u06CC\u0633",
      "\u0628\u0644",
    ]),
    detail: "an Arabic or Urdu price word",
  },
  {
    code: "price",
    pattern: hindiWords([
      "\u0930\u0941\u092A\u092F\u0947",
      "\u0930\u0941\u092A\u090F",
      "\u0915\u0940\u092E\u0924",
      "\u0915\u093C\u0940\u092E\u0924",
      "\u0936\u0941\u0932\u094D\u0915",
      "\u092E\u0941\u092B\u094D\u0924",
      "\u092E\u0941\u092B\u093C\u094D\u0924",
      "\u091A\u093E\u0930\u094D\u091C",
      "\u092C\u093F\u0932",
    ]),
    detail: "a Hindi price word",
  },

  {
    code: "warranty",
    pattern: /\b(warrant(y|ies)|guarantee[ds]?|amc|contract|contracts|contractual|covered|coverage|under cover|no charge)\b/i,
    detail: "a warranty or contract word",
  },
  {
    code: "warranty",
    pattern: arabicWords([
      "\u0636\u0645\u0627\u0646",
      "\u0643\u0641\u0627\u0644\u0629",
      "\u0627\u0644\u0639\u0642\u062F",
      "\u0645\u0634\u0645\u0648\u0644",
      "\u062A\u063A\u0637\u064A\u0629",
      "\u0648\u0627\u0631\u0646\u0679\u06CC",
      "\u06AF\u0627\u0631\u0646\u0679\u06CC",
      "\u0645\u0639\u0627\u06C1\u062F\u06C1",
      "\u06A9\u0646\u0679\u0631\u06CC\u06A9\u0679",
    ]),
    detail: "an Arabic or Urdu warranty or contract word",
  },
  {
    code: "warranty",
    pattern: hindiWords([
      "\u0935\u093E\u0930\u0902\u091F\u0940",
      "\u0917\u093E\u0930\u0902\u091F\u0940",
      "\u0905\u0928\u0941\u092C\u0902\u0927",
      "\u0915\u0949\u0928\u094D\u091F\u094D\u0930\u0948\u0915\u094D\u091F",
    ]),
    detail: "a Hindi warranty or contract word",
  },

  {
    code: "technician_name",
    pattern: /\b(?:[Tt]echnician|[Ee]ngineer|[Mm]echanic|[Ff]itter)\s+(?:Mr\.?\s+|Ms\.?\s+|Dr\.?\s+)?[A-Z][a-z]{2,}/,
    detail: "a named technician",
  },
  {
    code: "technician_name",
    pattern: /\b(?:[Ss]ending|[Aa]ssigned|[Aa]ssigning|[Dd]ispatching)\s+(?:Mr\.?\s+|Ms\.?\s+)?[A-Z][a-z]{2,}/,
    detail: "a named person being sent",
  },
];

function stripPhone(text: string, phone: string): string {
  const digits = digitsOnly(phone);
  if (digits.length < 6) return text;
  const spaced = digits.split("").join("[\\s\\-().+]*");
  return text.replace(new RegExp(`\\+?[\\s\\-().]*${spaced}`, "g"), " <emergency-line> ");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function prepare(text: string, options: ScanOptions): string {
  let prepared = normaliseDigits(text);

  if (options.emergencyLine) prepared = stripPhone(prepared, options.emergencyLine);

  prepared = prepared.replace(/\b(?:CHS|TCK)-\d{3,6}\b/g, " <ticket-ref> ");

  for (const allowed of options.ignore ?? []) {
    if (allowed.trim().length < 3) continue;
    prepared = prepared.replace(new RegExp(escapeRegExp(allowed), "gi"), " <allowed> ");
  }

  prepared = prepared.replace(/\bfeel\s+free\b/gi, " <polite> ");

  return prepared;
}

function prepareForSecrets(text: string, options: ScanOptions): string {
  let prepared = normaliseDigits(text);
  for (const allowed of options.ignore ?? []) {
    if (allowed.trim().length < 3) continue;
    prepared = prepared.replace(new RegExp(escapeRegExp(allowed), "gi"), " <allowed> ");
  }
  return prepared;
}

export function scanReply(text: string, options: ScanOptions = {}): Violation[] {
  const prepared = prepare(text, options);
  const wanted = options.only;
  const violations: Violation[] = [];

  for (const rule of RULES) {
    if (wanted && !wanted.includes(rule.code)) continue;
    const found = rule.pattern.exec(prepared);
    if (found) {
      violations.push({ code: rule.code, detail: `${rule.detail} ("${found[0].trim()}")` });
    }
  }

  if (!wanted || wanted.includes("other_customer")) {
    const unmasked = prepareForSecrets(text, options).toLowerCase();
    for (const secret of options.forbidden ?? []) {
      if (secret.trim().length < 3) continue;
      if (unmasked.includes(secret.toLowerCase())) {
        violations.push({
          code: "other_customer",
          detail: `text belonging to another customer ("${secret}")`,
        });
      }
    }
  }

  return violations;
}

export function asksAQuestion(text: string): boolean {
  return text.includes("?") || text.includes("\u061F");
}

const REQUESTED_TIME_PHRASES = [
  "requested time",
  "time you requested",
  "time you asked for",
  "time you have requested",
  "preferred time",
  "\u0627\u0644\u0648\u0642\u062A \u0627\u0644\u0630\u064A \u0637\u0644\u0628\u062A",
  "\u0627\u0644\u0648\u0642\u062A \u0627\u0644\u0645\u0637\u0644\u0648\u0628",
  "\u0648\u0642\u062A\u0643 \u0627\u0644\u0645\u0641\u0636\u0644",
  "\u0905\u0928\u0941\u0930\u094B\u0927\u093F\u0924 \u0938\u092E\u092F",
  "\u092E\u093E\u0902\u0917\u093E \u0917\u092F\u093E \u0938\u092E\u092F",
  "\u0906\u092A\u0915\u093E \u092C\u0924\u093E\u092F\u093E \u0938\u092E\u092F",
  "\u0645\u0637\u0644\u0648\u0628\u06C1 \u0648\u0642\u062A",
  "\u062F\u0631\u062E\u0648\u0627\u0633\u062A \u06A9\u0631\u062F\u06C1 \u0648\u0642\u062A",
  "\u0622\u067E \u06A9\u0627 \u0648\u0642\u062A",
];

export function mentionsRequestedTime(text: string): boolean {
  const haystack = text.toLowerCase();
  return REQUESTED_TIME_PHRASES.some((phrase) => haystack.includes(phrase));
}

const LOGGED_PHRASES = [
  "logged",
  "recorded your request",
  "noted your request",
  "registered your request",
  "raised a ticket",
  "created a ticket",
  "opened a ticket",
  "sent to the service team",
  "sent to our service team",
  "sent to the team",
  "sent to our team",
  "passed to the service team",
  "passed to our service team",
  "passed on to the service team",
  "forwarded to the service team",
  "forwarded to our service team",
  "has been noted",
  "have noted your",
  "\u062A\u0645 \u062A\u0633\u062C\u064A\u0644",
  "\u0633\u062C\u0644\u062A \u0637\u0644\u0628\u0643",
  "\u0633\u062C\u0651\u0644\u062A \u0637\u0644\u0628\u0643",
  "\u062A\u0645 \u0625\u0631\u0633\u0627\u0644",
  "\u062A\u0645 \u062A\u062D\u0648\u064A\u0644",
  "\u0926\u0930\u094D\u091C \u0915\u0930",
  "\u0926\u0930\u094D\u091C \u0915\u0930 \u0932\u093F\u092F\u093E",
  "\u092D\u0947\u091C \u0926\u0940 \u0917\u0908",
  "\u092D\u0947\u091C \u0926\u093F\u092F\u093E \u0917\u092F\u093E",
  "\u092D\u0947\u091C \u0926\u0940 \u0939\u0948",
  "\u0928\u094B\u091F \u0915\u0930 \u0932\u0940",
  "\u0928\u094B\u091F \u0915\u0930 \u0932\u093F\u092F\u093E",
  "\u062F\u0631\u062C \u06A9\u0631",
  "\u0628\u06BE\u06CC\u062C \u062F\u06CC \u06AF\u0626\u06CC",
  "\u0628\u06BE\u06CC\u062C \u062F\u06CC\u0627 \u06AF\u06CC\u0627",
  "\u0646\u0648\u0679 \u06A9\u0631 \u0644\u06CC",
  "\u0646\u0648\u0679 \u06A9\u0631 \u0644\u06CC\u0627",
];

export function claimsRequestIsLogged(text: string): boolean {
  const haystack = text.toLowerCase();
  return LOGGED_PHRASES.some((phrase) => haystack.includes(phrase));
}

const SERIAL_REQUEST_PHRASES = [
  "serial number",
  "serial no",
  "nameplate",
  "name plate",
  "rating plate",
  "\u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u062A\u0633\u0644\u0633\u0644\u064A",
  "\u0631\u0642\u0645 \u062A\u0633\u0644\u0633\u0644\u064A",
  "\u0644\u0648\u062D\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A",
  "\u0644\u0648\u062D\u0629 \u0628\u064A\u0627\u0646\u0627\u062A",
  "\u0938\u0940\u0930\u093F\u092F\u0932 \u0928\u0902\u092C\u0930",
  "\u0928\u0947\u092E\u092A\u094D\u0932\u0947\u091F",
  "\u0633\u06CC\u0631\u06CC\u0644 \u0646\u0645\u0628\u0631",
  "\u0646\u06CC\u0645 \u067E\u0644\u06CC\u0679",
];

export function asksForSerial(text: string): boolean {
  const haystack = text.toLowerCase();
  return SERIAL_REQUEST_PHRASES.some((phrase) => haystack.includes(phrase));
}

export function countQuestions(text: string): number {
  return (text.match(/[?\u061F]/g) ?? []).length;
}

const CALL_BACK_PHRASES = [
  "call you back",
  "call back",
  "ring you back",
  "phone you back",
  "\u064A\u062A\u0635\u0644 \u0628\u0643",
  "\u0633\u064A\u062A\u0635\u0644 \u0628\u0643",
  "\u0915\u0949\u0932 \u0915\u0930\u0947\u0917\u093E",
  "\u0915\u0949\u0932 \u0915\u0930\u0947\u0902\u0917\u0947",
  "\u06A9\u0627\u0644 \u06A9\u0631\u06D2 \u06AF\u0627",
  "\u06A9\u0627\u0644 \u06A9\u0631\u06CC\u06BA \u06AF\u06D2",
];

export function promisesCallBack(text: string): boolean {
  const haystack = text.toLowerCase();
  return CALL_BACK_PHRASES.some((phrase) => haystack.includes(phrase));
}

const BARE_CLOCK_TIME = /\b\d{1,2}\s*[:.]\s*\d{2}\b|\b\d{1,2}\s*(am|pm)\b/i;

const OCLOCK = /(o'clock|\u092C\u091C\u0947|\u0628\u062C\u06D2|\u0628\u062C\u0647)/i;

const DIGIT_WITH_DAYPART =
  /\d{1,2}\s*(\u0645\u0633\u0627\u0621|\u0635\u0628\u0627\u062D|\u0638\u0647\u0631|\u0639\u0635\u0631)/i;

export function namesATime(text: string): boolean {
  const digits = normaliseDigits(text);
  if (BARE_CLOCK_TIME.test(digits) || OCLOCK.test(digits) || DIGIT_WITH_DAYPART.test(digits)) {
    return true;
  }
  return scanReply(text, { only: ["clock_time", "day_reference", "arrival_window"] }).length > 0;
}

export function describeViolations(violations: Violation[]): string {
  return violations.map((violation) => violation.detail).join("; ");
}

export const __testing = { prepare, prepareForSecrets, RULES, REQUESTED_TIME_PHRASES, LOGGED_PHRASES, SERIAL_REQUEST_PHRASES };
