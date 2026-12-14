/**
 * EcoTrack calculation engine.
 *
 * Model (GHG Protocol GPC, Eq. 5.1): Emissions = Activity data × Emission factor
 * E_total = E_transport + E_electricity + E_food + E_waste
 *
 * Every factor used anywhere in the app MUST come from FACTOR_REGISTRY below.
 * Source units and gas metrics (CO₂ vs CO₂e) are preserved — CO₂ factors are
 * never converted to CO₂e.
 */
import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Sources                                                             */
/* ------------------------------------------------------------------ */

export type SourceId = "ghgp" | "cea" | "indiaghg" | "pathak";

export type FactorVerificationStatus =
  | "VERIFIED"
  | "PARTIALLY VERIFIED"
  | "UNVERIFIED"
  | "MISSING"
  | "EXPIRED / NEEDS REVIEW";

export type Source = {
  id: SourceId;
  ref: number;
  short: string;
  organization: string;
  citation: string;
  location: string;
  publicationDate: string;
  retrievalDate: string;
  verificationStatus: FactorVerificationStatus;
  limitations: string;
  url?: string;
};

export const SOURCES: Record<SourceId, Source> = {
  ghgp: {
    id: "ghgp",
    ref: 1,
    short: "GHG Protocol GPC",
    organization: "World Resources Institute / C40 / ICLEI",
    citation: "GHG Protocol. Global Protocol for Community-Scale Greenhouse Gas Emission Inventories.",
    location: "Equation 5.1, printed p. 52: GHG emissions = Activity data × Emission factor.",
    publicationDate: "2014 (GPC)",
    retrievalDate: "2026-12-09",
    verificationStatus: "VERIFIED",
    limitations: "Methodology framework equation; emission factors must come from region-appropriate sources.",
    url: "https://ghgprotocol.org/ghg-protocol-cities",
  },
  cea: {
    id: "cea",
    ref: 2,
    short: "CEA India — FY2025–26",
    organization: "Central Electricity Authority, Ministry of Power, Government of India",
    citation:
      "Central Electricity Authority, Government of India. CO₂ Baseline Database for the Indian Power Sector. User Guide, Version 22.0, August 2026.",
    location: "Printed p. 1 (0.675 tCO₂/MWh value); printed p. 7 (weighted-average method).",
    publicationDate: "August 2026",
    retrievalDate: "2026-12-09",
    verificationStatus: "VERIFIED",
    limitations: "Reports CO₂ only (excludes CH₄/N₂O and T&D losses); national weighted-average grid factor.",
    url: "https://cea.nic.in/cdm-co2-baseline-database/?lang=en",
  },
  indiaghg: {
    id: "indiaghg",
    ref: 3,
    short: "India GHG Program / WRI — 2015",
    organization: "India GHG Program / WRI India / CII / TERI",
    citation: "India GHG Program / WRI. India Specific Road Transport Emission Factors. Version 1.0, 2015.",
    location: "Transport methodology and factor tables, printed pp. 23–30.",
    publicationDate: "2015 (v1.0)",
    retrievalDate: "2026-12-09",
    verificationStatus: "VERIFIED",
    limitations: "Published 2015 (tank-to-wheel tailpipe CO₂ only); review needed for newer BS-VI vehicle fleets.",
    url: "https://indiaghgp.org/road-transport-emission-factors",
  },
  pathak: {
    id: "pathak",
    ref: 4,
    short: "Pathak et al. — 2010",
    organization: "Indian Agricultural Research Institute (Peer-reviewed journal)",
    citation:
      "Pathak, H., Jain, N., Bhatia, A., Patel, J., Aggarwal, P.K. Carbon footprints of Indian food items. Agriculture, Ecosystems & Environment, 139(1–2), 66–73, 2010. DOI: 10.1016/j.agee.2010.07.002",
    location: "Table 5, printed p. 72.",
    publicationDate: "2010",
    retrievalDate: "2026-12-09",
    verificationStatus: "PARTIALLY VERIFIED",
    limitations: "2010 study-specific lifecycle boundary (excludes retail storage & some losses); provisional for current diets.",
    url: "https://doi.org/10.1016/j.agee.2010.07.002",
  },
};

/* ------------------------------------------------------------------ */
/* Factor registry                                                     */
/* ------------------------------------------------------------------ */

export type Category = "transport" | "electricity" | "food" | "waste";
export type GasType = "CO2" | "CO2e";

export type EmissionFactor = {
  id: string;
  category: Category;
  label: string;
  group?: string;
  factor: number;
  upliftFactor?: number;
  unit: string;
  activityUnit: string;
  gasType: GasType;
  source: SourceId;
  sourceYear: string;
  geography: string;
  boundary: string;
  page: string;
  notes?: string;
};

const TW_BOUNDARY = "Tailpipe CO₂ from fuel combustion, per vehicle-km (tank-to-wheel).";
const tw = (id: string, label: string, group: string, factor: number, uplift: number): EmissionFactor => ({
  id,
  category: "transport",
  label,
  group,
  factor,
  upliftFactor: uplift,
  unit: "kgCO₂/km",
  activityUnit: "km",
  gasType: "CO2",
  source: "indiaghg",
  sourceYear: "2015 (v1.0)",
  geography: "India",
  boundary: TW_BOUNDARY,
  page: "pp. 23–30 (two-wheeler table)",
  notes: "Uplift-adjusted value is the source's “@10% uplift factor” column, stored separately.",
});
const car = (id: string, label: string, fuel: string, factor: number, uplift: number): EmissionFactor => ({
  ...tw(id, `${label} — ${fuel}`, "car", factor, uplift),
  page: "pp. 23–30 (passenger car table)",
});

export const FACTOR_REGISTRY: EmissionFactor[] = [
  {
    id: "electricity-cea-grid",
    category: "electricity",
    label: "Indian grid electricity (weighted average)",
    factor: 0.675,
    unit: "kgCO₂/kWh",
    activityUnit: "kWh",
    gasType: "CO2",
    source: "cea",
    sourceYear: "FY 2025–26 (v22.0, Aug 2026)",
    geography: "India (national grid)",
    boundary: "CO₂ from grid-connected power generation, weighted average.",
    page: "p. 1 (value), p. 7 (method)",
    notes: "0.675 tCO₂/MWh = 0.675 kgCO₂/kWh (1 t = 1000 kg; 1 MWh = 1000 kWh).",
  },
  tw("tw-scooter-110", "Scooter <110cc", "scooter", 0.0334, 0.0368),
  tw("tw-scooter-150", "Scooter <150cc", "scooter", 0.0351, 0.0387),
  tw("tw-moto-100", "Motorcycle <100cc", "motorcycle", 0.0325, 0.0358),
  tw("tw-moto-125", "Motorcycle <125cc", "motorcycle", 0.029, 0.0319),
  tw("tw-moto-135", "Motorcycle <135cc", "motorcycle", 0.0324, 0.0356),
  tw("tw-moto-200", "Motorcycle <200cc", "motorcycle", 0.0417, 0.0458),
  tw("tw-moto-300", "Motorcycle <300cc", "motorcycle", 0.054, 0.0595),
  tw("tw-moto-500", "Motorcycle <500cc", "motorcycle", 0.0542, 0.0597),
  car("car-small-800-petrol", "Small <800cc", "Gasoline", 0.103, 0.111),
  car("car-small-800-cng", "Small <800cc", "CNG", 0.063, 0.068),
  car("car-small-800-lpg", "Small <800cc", "LPG", 0.138, 0.149),
  car("car-hatch-1000-petrol", "Hatchback <1000cc", "Gasoline", 0.117, 0.127),
  car("car-hatch-1000-diesel", "Hatchback <1000cc", "Diesel", 0.105, 0.113),
  car("car-hatch-1400-petrol", "Hatchback <1400cc", "Gasoline", 0.13, 0.14),
  car("car-hatch-1400-diesel", "Hatchback <1400cc", "Diesel", 0.117, 0.126),
  car("car-phatch-1600-petrol", "Premium hatchback <1600cc", "Gasoline", 0.15, 0.162),
  car("car-hatch-1600-diesel", "Hatchback <1600cc", "Diesel", 0.136, 0.147),
  car("car-csuv-1600-petrol", "Compact SUV <1600cc", "Gasoline", 0.153, 0.166),
  car("car-sedan-1400-petrol", "Sedan <1400cc", "Gasoline", 0.142, 0.153),
  car("car-sedan-1400-diesel", "Sedan <1400cc", "Diesel", 0.121, 0.131),
  car("car-sedan-1600-petrol", "Sedan <1600cc", "Gasoline", 0.142, 0.153),
  car("car-sedan-1600-diesel", "Sedan <1600cc", "Diesel", 0.131, 0.141),
  car("car-sedan-2000-petrol", "Sedan <2000cc", "Gasoline", 0.149, 0.161),
  car("car-sedan-2000-diesel", "Sedan <2000cc", "Diesel", 0.148, 0.16),
  car("car-sedan-2500-petrol", "Sedan <2500cc", "Gasoline", 0.163, 0.176),
  car("car-suv-3000-petrol", "SUV <3000cc", "Gasoline", 0.197, 0.213),
  car("car-suv-3000-diesel", "SUV <3000cc", "Diesel", 0.203, 0.22),
  car("car-muv-2000-petrol", "MUV <2000cc", "Gasoline", 0.213, 0.23),
  {
    id: "bus-city",
    category: "transport",
    label: "Bus (city/urban, per passenger)",
    group: "bus",
    factor: 0.015161,
    unit: "kgCO₂/passenger-km",
    activityUnit: "passenger-km",
    gasType: "CO2",
    source: "indiaghg",
    sourceYear: "2015 (v1.0)",
    geography: "India",
    boundary: "Tailpipe CO₂ allocated per passenger-km (not per vehicle-km).",
    page: "pp. 23–30 (bus section)",
    notes: "Source states the factor is not applicable to BRTS or intercity transport.",
  },
  ...(
    [
      ["wheat", "Wheat / roti", 351],
      ["rice", "Rice", 1424],
      ["pulse", "Pulses", 970],
      ["vegetable", "Vegetables", 171],
      ["milk", "Milk", 782],
      ["apple", "Apple", 357],
      ["sugar", "Sugar", 845],
      ["oil", "Oil", 423],
      ["mutton", "Mutton", 12352],
      ["egg", "Egg", 668],
    ] as const
  ).map(
    ([id, label, gPerKg]): EmissionFactor => ({
      id: `food-${id}`,
      category: "food",
      label,
      factor: gPerKg / 1000,
      unit: "kgCO₂e/kg",
      activityUnit: "kg",
      gasType: "CO2e",
      source: "pathak",
      sourceYear: "2010",
      geography: "India (study-specific)",
      boundary: "Production, processing, transportation and preparation; household purchase/storage and some losses excluded.",
      page: "Table 5, p. 72",
      notes: `Reported as ${gPerKg.toLocaleString("en-IN")} g CO₂e/kg.`,
    }),
  ),
];

export const getFactor = (id: string) => {
  const f = FACTOR_REGISTRY.find((x) => x.id === id);
  if (!f) throw new Error(`Unknown emission factor: ${id}`);
  return f;
};

export const ELECTRICITY_FACTOR_ID = "electricity-cea-grid";
export const BUS_FACTOR_ID = "bus-city";
export const FOOD_FACTORS = FACTOR_REGISTRY.filter((f) => f.category === "food");

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export type TransportMode = "motorcycle" | "scooter" | "car" | "bus" | "other";
export const TRANSPORT_MODES: { id: TransportMode; label: string }[] = [
  { id: "motorcycle", label: "Motorcycle" },
  { id: "scooter", label: "Scooter" },
  { id: "car", label: "Car" },
  { id: "bus", label: "Bus (city)" },
  { id: "other", label: "Other" },
];

export const vehiclesForMode = (mode: TransportMode) =>
  mode === "bus"
    ? [getFactor(BUS_FACTOR_ID)]
    : mode === "other"
      ? []
      : FACTOR_REGISTRY.filter((f) => f.category === "transport" && f.group === mode);

export type Trip = { mode: TransportMode; vehicleId: string | null; km: number };
export type FoodEntry = { itemId: string; grams: number };
export type WastePathway = "landfill" | "recycling" | "composting" | "other";

export const WASTE_PATHWAYS: { id: WastePathway; label: string }[] = [
  { id: "landfill", label: "Landfill" },
  { id: "recycling", label: "Recycling" },
  { id: "composting", label: "Composting" },
  { id: "other", label: "Other / Not specified" },
];

/** Waste-treatment pathways with a verified factor. Intentionally empty until one is added to the registry. */
export const WASTE_FACTOR_BY_PATHWAY: Partial<Record<WastePathway, string>> = {};

export const WASTE_NOT_QUANTIFIED =
  "Waste emissions are not currently quantified for this pathway because a verified factor has not been included.";

export type LifestyleInputs = {
  trips: Trip[];
  electricity: number;
  foods: FoodEntry[];
  waste: number;
  wastePathway: WastePathway;
};

const nonNegative = z.number().finite().min(0, "Please enter a value of 0 or more.");
export const lifestyleSchema = z.object({
  trips: z.array(z.object({ mode: z.enum(["motorcycle", "scooter", "car", "bus", "other"]), vehicleId: z.string().nullable(), km: nonNegative })),
  electricity: nonNegative,
  foods: z.array(z.object({ itemId: z.string(), grams: nonNegative })),
  waste: nonNegative,
  wastePathway: z.enum(["landfill", "recycling", "composting", "other"]),
});

/* ------------------------------------------------------------------ */
/* Calculation                                                         */
/* ------------------------------------------------------------------ */

export type CalculationLine = {
  category: Category;
  label: string;
  activity: number;
  activityUnit: string;
  input: string;
  factor: EmissionFactor | null;
  result: number | null;
  gasType: GasType | null;
  formula: string;
  note?: string;
};

export type CarbonResult = {
  transport: number;
  electricity: number;
  food: number;
  waste: number | null;
  total: number;
};

const fmt = (n: number, d = 4) => Number(n.toFixed(d)).toString();

function line(category: Category, label: string, activity: number, input: string, factor: EmissionFactor): CalculationLine {
  const result = activity * factor.factor;
  return {
    category,
    label,
    activity,
    activityUnit: factor.activityUnit,
    input,
    factor,
    result,
    gasType: factor.gasType,
    formula: `${fmt(activity)} ${factor.activityUnit} × ${factor.factor} ${factor.unit} = ${fmt(result)} ${factor.gasType === "CO2" ? "kgCO₂" : "kgCO₂e"}`,
  };
}

export function calculationLines(input: LifestyleInputs): CalculationLine[] {
  const lines: CalculationLine[] = [];
  for (const trip of input.trips) {
    if (trip.km <= 0) continue;
    if (trip.mode === "other" || !trip.vehicleId) {
      lines.push({
        category: "transport",
        label: trip.mode === "other" ? "Other transport" : "Vehicle not selected",
        activity: trip.km,
        activityUnit: "km",
        input: `${fmt(trip.km)} km`,
        factor: null,
        result: null,
        gasType: null,
        formula: "Not quantified — no verified factor selected.",
      });
      continue;
    }
    const f = getFactor(trip.vehicleId);
    const inputText = f.activityUnit === "passenger-km" ? `${fmt(trip.km)} km travelled as one passenger` : `${fmt(trip.km)} km`;
    lines.push(line("transport", f.label, trip.km, inputText, f));
  }
  if (input.electricity > 0) {
    lines.push(line("electricity", "Electricity", input.electricity, `${fmt(input.electricity)} kWh`, getFactor(ELECTRICITY_FACTOR_ID)));
  }
  for (const food of input.foods) {
    if (food.grams <= 0) continue;
    const f = getFactor(food.itemId);
    const kg = food.grams / 1000;
    lines.push(line("food", f.label, kg, `${fmt(food.grams, 1)} g`, f));
  }
  if (input.waste > 0) {
    const fid = WASTE_FACTOR_BY_PATHWAY[input.wastePathway];
    if (fid) lines.push(line("waste", "Waste", input.waste, `${fmt(input.waste)} kg`, getFactor(fid)));
    else
      lines.push({
        category: "waste",
        label: `Waste — ${WASTE_PATHWAYS.find((p) => p.id === input.wastePathway)?.label}`,
        activity: input.waste,
        activityUnit: "kg",
        input: `${fmt(input.waste)} kg`,
        factor: null,
        result: null,
        gasType: null,
        formula: "Not quantified.",
        note: WASTE_NOT_QUANTIFIED,
      });
  }
  return lines;
}

export function calculateFootprint(input: LifestyleInputs): CarbonResult {
  const lines = calculationLines(input);
  const sum = (c: Category) => lines.filter((l) => l.category === c).reduce((t, l) => t + (l.result ?? 0), 0);
  const wasteLines = lines.filter((l) => l.category === "waste");
  const waste = wasteLines.some((l) => l.result !== null) ? sum("waste") : null;
  const transport = sum("transport");
  const electricity = sum("electricity");
  const food = sum("food");
  return { transport, electricity, food, waste, total: transport + electricity + food + (waste ?? 0) };
}

export const hasActivity = (input: LifestyleInputs) =>
  input.trips.some((t) => t.km > 0) || input.electricity > 0 || input.foods.some((f) => f.grams > 0) || input.waste > 0;

/* ------------------------------------------------------------------ */
/* What-if scenarios — same registry, same engine                      */
/* ------------------------------------------------------------------ */

export type Scenario = { travelKmLess: number; kwhLess: number };

export function applyScenario(input: LifestyleInputs, s: Scenario): LifestyleInputs {
  let remaining = Math.max(0, s.travelKmLess);
  const order = input.trips
    .map((t, i) => ({ i, f: t.vehicleId && t.mode !== "other" ? getFactor(t.vehicleId).factor : 0 }))
    .sort((a, b) => b.f - a.f);
  const trips = input.trips.map((t) => ({ ...t }));
  for (const { i, f } of order) {
    if (remaining <= 0 || f === 0) continue;
    const cut = Math.min(trips[i]!.km, remaining);
    trips[i]!.km -= cut;
    remaining -= cut;
  }
  return { ...input, trips, electricity: Math.max(0, input.electricity - Math.max(0, s.kwhLess)) };
}

export function simulateScenario(input: LifestyleInputs, s: Scenario) {
  const current = calculateFootprint(input);
  const after = calculateFootprint(applyScenario(input, s));
  return { current: current.total, after: after.total, reduction: current.total - after.total, currentResult: current, afterResult: after };
}

export const quantifiedTripKm = (input: LifestyleInputs) =>
  input.trips.filter((t) => t.vehicleId && t.mode !== "other").reduce((t, x) => t + x.km, 0);

/* ------------------------------------------------------------------ */
/* Appliance calculator                                                */
/* ------------------------------------------------------------------ */

export function applianceEstimate(watts: number, hoursPerDay: number, days: number) {
  const f = getFactor(ELECTRICITY_FACTOR_ID);
  const dailyKwh = (watts * hoursPerDay) / 1000;
  return {
    dailyKwh,
    dailyCo2: dailyKwh * f.factor,
    periodKwh: dailyKwh * days,
    periodCo2: dailyKwh * days * f.factor,
    monthlyKwh: dailyKwh * 30,
    monthlyCo2: dailyKwh * 30 * f.factor,
    factor: f,
  };
}

/* ------------------------------------------------------------------ */
/* Labels & coach                                                      */
/* ------------------------------------------------------------------ */

export const CATEGORY_LABELS: Record<Category, string> = {
  transport: "Transportation",
  electricity: "Electricity",
  food: "Food",
  waste: "Waste",
};

export const CATEGORY_GAS: Record<Category, GasType> = {
  transport: "CO2",
  electricity: "CO2",
  food: "CO2e",
  waste: "CO2e",
};

export const CATEGORY_SOURCE: Record<Category, string> = {
  transport: SOURCES.indiaghg.short,
  electricity: SOURCES.cea.short,
  food: SOURCES.pathak.short,
  waste: "Not quantified",
};

export const gasUnit = (g: GasType) => (g === "CO2" ? "kgCO₂" : "kgCO₂e");

export function coachAdvice(input: LifestyleInputs, result: CarbonResult, top: Category | null): string[] {
  const out: string[] = [];
  if (top === "electricity") {
    out.push(
      `Your electricity estimate (${input.electricity} kWh/day → ${result.electricity.toFixed(2)} kgCO₂) is currently one of your larger categories. You could explore reducing appliance operating hours or improving energy efficiency.`,
      "Use the appliance check below to see which device contributes most of your kWh.",
    );
  } else if (top === "transport") {
    const km = quantifiedTripKm(input);
    out.push(
      `Transport contributes substantially to your current estimate (${km} km/day → ${result.transport.toFixed(2)} kgCO₂). Consider evaluating shorter trips, public transport or shared travel where practical.`,
      "Try the What-If slider to see how fewer km changes the estimate under the same factors.",
    );
  } else if (top === "food") {
    const biggest = input.foods
      .filter((f) => f.grams > 0)
      .map((f) => ({ f, e: (f.grams / 1000) * getFactor(f.itemId).factor }))
      .sort((a, b) => b.e - a.e)[0];
    out.push(
      `Food is your largest quantified category (${result.food.toFixed(2)} kgCO₂e).`,
      biggest
        ? `${getFactor(biggest.f.itemId).label} (${biggest.f.grams} g) is the largest food item in your entries under the cited study's factors.`
        : "Review which food items contribute most in the breakdown.",
      "Reducing avoidable food waste lowers the activity data behind this estimate.",
    );
  }
  if (result.waste === null && input.waste > 0) out.push(WASTE_NOT_QUANTIFIED);
  return out;
}

/* ------------------------------------------------------------------ */
/* GPS travel modes — mapped onto the same FACTOR_REGISTRY             */
/* ------------------------------------------------------------------ */

export type GpsTravelMode = "walking" | "bicycle" | "motorcycle" | "car" | "bus" | "auto" | "metro";

export const GPS_TRAVEL_MODES: { id: GpsTravelMode; label: string; factorId: string | null; zero?: boolean }[] = [
  { id: "walking", label: "Walking", factorId: null, zero: true },
  { id: "bicycle", label: "Bicycle", factorId: null, zero: true },
  { id: "motorcycle", label: "Motorcycle", factorId: "tw-moto-125" },
  { id: "car", label: "Car", factorId: "car-hatch-1400-petrol" },
  { id: "bus", label: "Bus", factorId: BUS_FACTOR_ID },
  { id: "auto", label: "Auto", factorId: null },
  { id: "metro", label: "Metro", factorId: null },
];

export function travelCarbon(mode: GpsTravelMode, km: number): { kg: number | null; factor: EmissionFactor | null } {
  const m = GPS_TRAVEL_MODES.find((x) => x.id === mode);
  if (!m || !(km >= 0)) return { kg: null, factor: null };
  if (m.zero) return { kg: 0, factor: null };
  if (!m.factorId) return { kg: null, factor: null };
  const f = getFactor(m.factorId);
  return { kg: km * f.factor, factor: f };
}

/* ------------------------------------------------------------------ */
/* Industrial Intelligence — Stationary Combustion, CEMS & Intensity  */
/* ------------------------------------------------------------------ */

export type IndustrialFuelId = "diesel" | "natural_gas" | "coal" | "furnace_oil" | "none";

/** IPCC AR6 WG1 Table 7.15 (100-year GWP, fossil methane). */
export const INDUSTRIAL_GWPS = {
  CO2: 1,
  CH4: 29.8,
  N2O: 273,
} as const;

export type IndustrialFuelSpec = {
  id: Exclude<IndustrialFuelId, "none">;
  label: string;
  unit: "L" | "m³" | "kg";
  ncvGjPerUnit: number;
  co2KgPerGj: number;
  ch4KgPerGj: number;
  n2oKgPerGj: number;
  sourceCitation: string;
};

/**
 * Stationary combustion defaults from IPCC 2006 Guidelines Vol. 2 Ch. 2 Table 2.2
 * (Manufacturing Industries and Construction). Pollutant emissions (PM, NOx, SO2, CO)
 * are tracked separately and NEVER converted into CO2e.
 */
export const INDUSTRIAL_FUEL_FACTORS: Record<Exclude<IndustrialFuelId, "none">, IndustrialFuelSpec> = {
  diesel: {
    id: "diesel",
    label: "Diesel / HSD",
    unit: "L",
    ncvGjPerUnit: 0.036,
    co2KgPerGj: 74.1,
    ch4KgPerGj: 0.003,
    n2oKgPerGj: 0.0006,
    sourceCitation: "IPCC 2006 Vol. 2 Ch. 2 Table 2.2 (Gas/Diesel Oil) + AR6 GWP100",
  },
  natural_gas: {
    id: "natural_gas",
    label: "Natural Gas",
    unit: "m³",
    ncvGjPerUnit: 0.038,
    co2KgPerGj: 56.1,
    ch4KgPerGj: 0.001,
    n2oKgPerGj: 0.0001,
    sourceCitation: "IPCC 2006 Vol. 2 Ch. 2 Table 2.2 (Natural Gas) + AR6 GWP100",
  },
  coal: {
    id: "coal",
    label: "Bituminous Coal",
    unit: "kg",
    ncvGjPerUnit: 0.0258,
    co2KgPerGj: 94.6,
    ch4KgPerGj: 0.001,
    n2oKgPerGj: 0.0015,
    sourceCitation: "IPCC 2006 Vol. 2 Ch. 2 Table 2.2 (Other Bituminous Coal) + AR6 GWP100",
  },
  furnace_oil: {
    id: "furnace_oil",
    label: "Furnace / Residual Oil",
    unit: "L",
    ncvGjPerUnit: 0.0404,
    co2KgPerGj: 77.4,
    ch4KgPerGj: 0.003,
    n2oKgPerGj: 0.0006,
    sourceCitation: "IPCC 2006 Vol. 2 Ch. 2 Table 2.2 (Residual Fuel Oil) + AR6 GWP100",
  },
};

export function calculateIndustrialFuelEmissions(fuelId: IndustrialFuelId, quantity: number) {
  if (fuelId === "none" || !Number.isFinite(quantity) || quantity <= 0) {
    return { co2Kg: 0, ch4Kg: 0, n2oKg: 0, co2eKg: 0, energyGj: 0, spec: null as IndustrialFuelSpec | null };
  }
  const spec = INDUSTRIAL_FUEL_FACTORS[fuelId];
  const energyGj = quantity * spec.ncvGjPerUnit;
  const co2Kg = energyGj * spec.co2KgPerGj;
  const ch4Kg = energyGj * spec.ch4KgPerGj;
  const n2oKg = energyGj * spec.n2oKgPerGj;
  const co2eKg =
    co2Kg * INDUSTRIAL_GWPS.CO2 +
    ch4Kg * INDUSTRIAL_GWPS.CH4 +
    n2oKg * INDUSTRIAL_GWPS.N2O;
  return { co2Kg, ch4Kg, n2oKg, co2eKg, energyGj, spec };
}

export function calculateIndustrialElectricityEmissions(kwh: number) {
  const f = getFactor(ELECTRICITY_FACTOR_ID);
  const safeKwh = Number.isFinite(kwh) && kwh > 0 ? kwh : 0;
  return {
    kwh: safeKwh,
    co2Kg: safeKwh * f.factor,
    factor: f,
  };
}

export function calculateEmissionIntensity(totalEmissionsKg: number, productionOutput: number): number | null {
  if (!Number.isFinite(totalEmissionsKg) || !Number.isFinite(productionOutput) || productionOutput <= 0) {
    return null;
  }
  return totalEmissionsKg / productionOutput;
}

export type StackGasInputs = {
  actualFlowM3PerHr: number | null;
  temperatureC: number | null;
  pressureKpa: number | null;
  moistureFraction: number | null;
  o2MeasuredPct: number | null;
  o2ReferencePct: number | null;
  applyO2Correction?: boolean;
  normalTempK?: number;
  normalPressureKpa?: number;
  coPpm: number | null;
  noxPpm: number | null;
  so2Ppm: number | null;
  pm25UgPerM3: number | null;
  pm10UgPerM3: number | null;
};

export type StackMassEmissionResult = {
  status: "VALID" | "INSUFFICIENT DATA";
  missingInputs: string[];
  normalTempK: number;
  normalPressureKpa: number;
  molarVolumeM3PerKmol: number;
  dryNormalFlowNm3PerHr: number | null;
  o2CorrectionFactor: number | null;
  coMgPerNm3: number | null;
  noxMgPerNm3: number | null;
  so2MgPerNm3: number | null;
  coKgPerHr: number | null;
  noxKgPerHr: number | null;
  so2KgPerHr: number | null;
  pm25KgPerHr: number | null;
  pm10KgPerHr: number | null;
};

export const GAS_MOLECULAR_WEIGHTS = {
  CO: 28.01,
  NO: 30.006,
  NO2: 46.0055,
  NOx_as_NO2: 46.0055,
  SO2: 64.066,
  CO2: 44.01,
} as const;

/**
 * Converts stack gas concentrations + volumetric flow into dry standard mass emission rates (kg/h).
 * Returns "INSUFFICIENT DATA" and null values whenever any required normalization or sensor input is unavailable.
 */
export function calculateStackMassEmission(input: StackGasInputs): StackMassEmissionResult {
  const normalTempK = input.normalTempK ?? 273.15;
  const normalPressureKpa = input.normalPressureKpa ?? 101.325;
  const molarVolumeM3PerKmol = (8.314462618 * normalTempK) / normalPressureKpa;
  const applyO2 = input.applyO2Correction ?? true;

  const missingInputs: string[] = [];
  if (input.actualFlowM3PerHr === null || !Number.isFinite(input.actualFlowM3PerHr)) missingInputs.push("Stack actual flow (m³/h)");
  if (input.temperatureC === null || !Number.isFinite(input.temperatureC) || input.temperatureC <= -273.15) missingInputs.push("Stack gas temperature (°C)");
  if (input.pressureKpa === null || !Number.isFinite(input.pressureKpa) || input.pressureKpa <= 0) missingInputs.push("Stack absolute pressure (kPa)");
  if (input.moistureFraction === null || !Number.isFinite(input.moistureFraction) || input.moistureFraction < 0 || input.moistureFraction >= 1) missingInputs.push("Moisture fraction (B_ws)");

  let o2CorrectionFactor: number | null = 1;
  if (applyO2) {
    if (
      input.o2MeasuredPct === null ||
      input.o2ReferencePct === null ||
      !Number.isFinite(input.o2MeasuredPct) ||
      !Number.isFinite(input.o2ReferencePct) ||
      input.o2MeasuredPct >= 20.95
    ) {
      o2CorrectionFactor = null;
      missingInputs.push("Valid O₂ analyzer & reference O₂%");
    } else {
      o2CorrectionFactor = (21 - input.o2ReferencePct) / (21 - input.o2MeasuredPct);
    }
  }

  if (
    input.actualFlowM3PerHr === null ||
    input.temperatureC === null ||
    input.pressureKpa === null ||
    input.moistureFraction === null ||
    !Number.isFinite(input.actualFlowM3PerHr) ||
    !Number.isFinite(input.temperatureC) ||
    !Number.isFinite(input.pressureKpa) ||
    !Number.isFinite(input.moistureFraction) ||
    input.pressureKpa <= 0 ||
    input.moistureFraction < 0 ||
    input.moistureFraction >= 1
  ) {
    return {
      status: "INSUFFICIENT DATA",
      missingInputs,
      normalTempK,
      normalPressureKpa,
      molarVolumeM3PerKmol,
      dryNormalFlowNm3PerHr: null,
      o2CorrectionFactor,
      coMgPerNm3: null,
      noxMgPerNm3: null,
      so2MgPerNm3: null,
      coKgPerHr: null,
      noxKgPerHr: null,
      so2KgPerHr: null,
      pm25KgPerHr: null,
      pm10KgPerHr: null,
    };
  }

  const tempK = 273.15 + input.temperatureC;
  const dryNormalFlowNm3PerHr =
    input.actualFlowM3PerHr *
    (normalTempK / tempK) *
    (input.pressureKpa / normalPressureKpa) *
    (1 - input.moistureFraction);

  const ppmToMgNm3 = (ppm: number | null, mw: number) =>
    ppm === null || !Number.isFinite(ppm) || o2CorrectionFactor === null
      ? null
      : ppm * (mw / molarVolumeM3PerKmol) * o2CorrectionFactor;

  const coMgPerNm3 = ppmToMgNm3(input.coPpm, GAS_MOLECULAR_WEIGHTS.CO);
  const noxMgPerNm3 = ppmToMgNm3(input.noxPpm, GAS_MOLECULAR_WEIGHTS.NOx_as_NO2);
  const so2MgPerNm3 = ppmToMgNm3(input.so2Ppm, GAS_MOLECULAR_WEIGHTS.SO2);

  const mgNm3ToKgHr = (mgNm3: number | null) =>
    mgNm3 === null ? null : (mgNm3 * dryNormalFlowNm3PerHr) / 1_000_000;

  const ugM3ToKgHr = (ugM3: number | null) =>
    ugM3 === null || !Number.isFinite(ugM3) || o2CorrectionFactor === null
      ? null
      : (ugM3 * o2CorrectionFactor * dryNormalFlowNm3PerHr) / 1_000_000_000;

  return {
    status: o2CorrectionFactor === null ? "INSUFFICIENT DATA" : "VALID",
    missingInputs,
    normalTempK,
    normalPressureKpa,
    molarVolumeM3PerKmol,
    dryNormalFlowNm3PerHr,
    o2CorrectionFactor,
    coMgPerNm3,
    noxMgPerNm3,
    so2MgPerNm3,
    coKgPerHr: mgNm3ToKgHr(coMgPerNm3),
    noxKgPerHr: mgNm3ToKgHr(noxMgPerNm3),
    so2KgPerHr: mgNm3ToKgHr(so2MgPerNm3),
    pm25KgPerHr: ugM3ToKgHr(input.pm25UgPerM3),
    pm10KgPerHr: ugM3ToKgHr(input.pm10UgPerM3),
  };
}

/**
 * Time-weighted trapezoidal integration over valid time-aligned mass-rate samples.
 * Never multiplies a single instantaneous reading by 24h.
 */
export function integrateTimeWeightedMass(
  samples: { timestampMs: number; rateKgPerHr: number | null }[],
): { totalKg: number | null; integratedHours: number; validIntervals: number; skippedIntervals: number } {
  const sorted = [...samples].sort((a, b) => a.timestampMs - b.timestampMs);
  let totalKg = 0;
  let integratedHours = 0;
  let validIntervals = 0;
  let skippedIntervals = 0;

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!;
    const curr = sorted[i]!;
    const dtHours = (curr.timestampMs - prev.timestampMs) / 3_600_000;
    if (
      dtHours <= 0 ||
      prev.rateKgPerHr === null ||
      curr.rateKgPerHr === null ||
      !Number.isFinite(prev.rateKgPerHr) ||
      !Number.isFinite(curr.rateKgPerHr)
    ) {
      skippedIntervals++;
      continue;
    }
    totalKg += ((prev.rateKgPerHr + curr.rateKgPerHr) / 2) * dtHours;
    integratedHours += dtHours;
    validIntervals++;
  }

  return {
    totalKg: validIntervals > 0 ? totalKg : null,
    integratedHours,
    validIntervals,
    skippedIntervals,
  };
}

/** Applies linear calibration correction only when explicitly approved. */
export function applyLinearCalibration(
  rawValue: number | null,
  slope: number,
  offset: number,
  approved: boolean,
): number | null {
  if (rawValue === null || !Number.isFinite(rawValue)) return null;
  if (!approved || !Number.isFinite(slope) || !Number.isFinite(offset)) return rawValue;
  return rawValue * slope + offset;
}

/** Separates verified, provisional (partially verified / unverified), and unquantified totals. */
export function calculateVerificationBreakdown(input: LifestyleInputs) {
  const lines = calculationLines(input);
  let verifiedTotal = 0;
  let provisionalTotal = 0;
  const unquantified: CalculationLine[] = [];

  for (const l of lines) {
    if (l.result === null || !l.factor) {
      unquantified.push(l);
      continue;
    }
    const status = SOURCES[l.factor.source].verificationStatus;
    if (status === "VERIFIED") {
      verifiedTotal += l.result;
    } else {
      provisionalTotal += l.result;
    }
  }

  return {
    lines,
    verifiedTotal,
    provisionalTotal,
    unquantified,
  };
}

