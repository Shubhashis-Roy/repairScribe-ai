export type RuleId =
  | "R1" | "R2" | "R3"
  | "E1" | "E2" | "E3" | "E4" | "E5"
  | "T1" | "T2" | "T3"
  | "F1" | "F2"
  | "U1" | "U2";

export type Severity = "High" | "Medium" | "Low";

export type Owner = "site_team" | "developer" | "plant_operator" | "billing_team";

export type Confidence = "high" | "medium" | "low" | "cannot_tell";

export type BillDirection = "too_low" | "too_high" | "held" | "none";

export type Urgency = "today" | "this_week" | "scheduled" | "monitor";

export type SharedCause = "probable" | "possible" | "none";

export type GroupKind = "shared_cause" | "separate_faults_one_visit";

export interface FlagRow {
  flagId: string;
  night: string;
  buildingId: string;
  buildingName: string;
  unit: string;
  floor: number;
  meterId: string;
  rule: RuleId;
  severity: Severity;
  message: string;
  nightsInARow: number;
  firstFlaggedNight: string;
  supplyC: number | null;
  returnC: number | null;
  flowM3h: number | null;
  powerKw: number | null;
  coolingKwh: number | null;
  volumeM3: number | null;
}

export interface MeterRow {
  meterId: string;
  buildingId: string;
  unit: string;
  floor: number;
  unitType: string;
  gatewayId: string;
  installed: string;
  typicalKwhPerNight: number;
}

export interface ReadingRow {
  meterId: string;
  night: string;
  coolingKwh: number | null;
  volumeM3: number | null;
  flowM3h: number | null;
  powerKw: number | null;
  supplyC: number | null;
  returnC: number | null;
}

export interface BuildingRow {
  buildingId: string;
  buildingName: string;
  floors: number;
  metersChecked: number;
}

export interface CalloutRow {
  night: string;
  buildingId: string;
  buildingName: string;
  rule: RuleId;
  metersFlagged: number;
  metersChecked: number;
  line: string;
}

export interface Tariff {
  currency: string;
  perKwh: number;
  conversionConstant: number;
  typicalDeltaTC: number;
  label: string;
}

export interface NightData {
  night: string;
  dir: string;
  flags: FlagRow[];
  meters: MeterRow[];
  readings: ReadingRow[];
  buildings: BuildingRow[];
  callouts: CalloutRow[];
  tariff: Tariff;
  notes: string[];
}

export interface AlsoFlagged {
  rule: RuleId;
  severity: Severity;
  message: string;
  explainedByPrimary: boolean;
}

export interface MeterCase {
  meterId: string;
  buildingId: string;
  buildingName: string;
  unit: string;
  floor: number;
  unitType: string;
  gatewayId: string;
  installed: string;
  night: string;

  primaryRule: RuleId;
  primarySeverity: Severity;
  primaryMessage: string;
  alsoFlagged: AlsoFlagged[];

  nightsInARow: number;
  firstFlaggedNight: string;

  typicalKwhPerNight: number;

  previousNight: string | null;
  gapNights: number;
  incrementKwh: number | null;
  incrementPerNight: number | null;

  daysSinceInstall: number | null;
  recentlyInstalled: boolean;
  priorNightsSeen: number;
  priorNormalNights: number;
  priorFlowNightsSeen: number;
  priorForwardFlowNights: number;
  signature: string | null;
}

export interface MeterMoney {
  meterId: string;
  direction: BillDirection;
  subCause: string;
  requiresAction: boolean;
  aedPerNight: number;
  aedTotal: number;
  aedIfBilledUnchecked: number | null;
  basis: string;
}

export interface GroupMoney {
  direction: BillDirection;
  subCause: string;
  aedPerNight: number;
  aedTotal: number;
  aedIfBilledUnchecked: number | null;
  basis: string[];
}

export interface WorkOrder {
  owner: Owner;
  title: string;
  whatToCheck: string[];
  where: string;
  whyItMatters: string;
  urgency: Urgency;
  textSource: "template" | "ai";
  status: "draft";
}

export interface TriageGroup {
  id: string;
  kind: GroupKind;
  sharedCause: SharedCause;
  buildingId: string;
  buildingName: string;
  rule: RuleId;
  severity: Severity;
  meterIds: string[];
  meterCount: number;
  floors: number[];
  links: string[];
  calloutNote: string | null;
  cause: string;
  confidence: Confidence;
  confidenceReason: string;
  owner: Owner;
  urgency: Urgency;
  urgencyReason: string;
  nightsRunning: number;
  money: GroupMoney;
  notes: string[];
  causeText: string | null;
  textSource: "template" | "ai";
  ai_title_unused: string | null;
  textNotes: string[];
  workOrder: WorkOrder;
  rank: number;
}

export interface TextStats {
  enabled: boolean;
  promptVersion: string | null;
  model: string | null;
  groupsAi: number;
  groupsTemplate: number;
  summarySource: "ai" | "template";
  summaryParagraph: string | null;
  calls: number;
  corrections: number;
  notes: string[];
}

export interface DirectionTotal {
  aedPerNight: number;
  aedTotal: number;
  groups: number;
  meters: number;
}

export interface InfoNote {
  id: string;
  buildingId: string;
  buildingName: string;
  rule: RuleId;
  meterIds: string[];
  meterCount: number;
  headline: string;
  detail: string;
  basis: string[];
}

export interface TriageReport {
  night: string;
  generatedAt: string;
  runId: string;
  source: string;
  tariff: Tariff;
  assumptions: string[];
  totals: {
    flagRows: number;
    meters: number;
    groups: number;
    infoNotes: number;
    noBillEffectGroups: number;
    byDirection: Record<BillDirection, DirectionTotal>;
    aedIfBilledUnchecked: number | null;
  };
  inputNotes: string[];
  text: TextStats;
  groups: TriageGroup[];
  infoNotes: InfoNote[];
  meters: MeterCase[];
  money: MeterMoney[];
  calloutChecks: string[];
}
