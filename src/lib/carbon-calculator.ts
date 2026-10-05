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

export type Source = {
  id: SourceId;
  ref: number;
  short: string;
  citation: string;
  location: string;
  url?: string;
};

export const SOURCES: Record<SourceId, Source> = {
  ghgp: {
    id: "ghgp",
    ref: 1,
    short: "GHG Protocol GPC",
    citation: "GHG Protocol. Global Protocol for Community-Scale Greenhouse Gas Emission Inventories.",
    location: "Equation 5.1, printed p. 52: GHG emissions = Activity data × Emission factor.",
    url: "https://ghgprotocol.org/ghg-protocol-cities",
  },
  cea: {
    id: "cea",
    ref: 2,
    short: "CEA India — FY2025–26",
    citation:
      "Central Electricity Authority, Government of India. CO₂ Baseline Database for the Indian Power Sector. User Guide, Version 22.0, August 2026.",
    location: "Printed p. 1 (0.675 tCO₂/MWh value); printed p. 7 (weighted-average method).",
    url: "https://cea.nic.in/cdm-co2-baseline-database/?lang=en",
  },
  indiaghg: {
    id: "indiaghg",
    ref: 3,
    short: "India GHG Program / WRI — 2015",
    citation: "India GHG Program / WRI. India Specific Road Transport Emission Factors. Version 1.0, 2015.",
    location: "Transport methodology and factor tables, printed pp. 23–30.",
    url: "https://indiaghgp.org/road-transport-emission-factors",
  },
  pathak: {
    id: "pathak",
    ref: 4,
    short: "Pathak et al. — 2010",
    citation:
      "Pathak, H., Jain, N., Bhatia, A., Patel, J., Aggarwal, P.K. Carbon footprints of Indian food items. Agriculture, Ecosystems & Environment, 139(1–2), 66–73, 2010. DOI: 10.1016/j.agee.2010.07.002",
    location: "Table 5, printed p. 72.",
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
  /** Value in the unit below. */
  factor: number;
  /** Source-reported uplift-adjusted value (kept separately, not used by default). */
  upliftFactor?: number;
  unit: string;
  /** Activity unit the factor multiplies (km, passenger-km, kWh, kg). */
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
  // Two-wheelers
  tw("tw-scooter-110", "Scooter <110cc", "scooter", 0.0334, 0.0368),
  tw("tw-scooter-150", "Scooter <150cc", "scooter", 0.0351, 0.0387),
  tw("tw-moto-100", "Motorcycle <100cc", "motorcycle", 0.0325, 0.0358),
  tw("tw-moto-125", "Motorcycle <125cc", "motorcycle", 0.029, 0.0319),
  tw("tw-moto-135", "Motorcycle <135cc", "motorcycle", 0.0324, 0.0356),
  tw("tw-moto-200", "Motorcycle <200cc", "motorcycle", 0.0417, 0.0458),
  tw("tw-moto-300", "Motorcycle <300cc", "motorcycle", 0.054, 0.0595),
  tw("tw-moto-500", "Motorcycle <500cc", "motorcycle", 0.0542, 0.0597),
  // Four-wheelers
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
  // Bus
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
  // Food (Pathak et al. 2010, Table 5 — g CO₂e/kg converted to kg CO₂e/kg)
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
  /** null when no verified factor exists for the selected pathway. */
  waste: number | null;
  /** Indicative arithmetic sum of quantified categories (mixes CO₂ and CO₂e). */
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
    const input = f.activityUnit === "passenger-km" ? `${fmt(trip.km)} km travelled as one passenger` : `${fmt(trip.km)} km`;
    lines.push(line("transport", f.label, trip.km, input, f));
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
  // Reduce the highest-emitting quantified trips first.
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

/** Coach text references only the user's own inputs. */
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

/**
 * Single editable mapping from a GPS trip mode to a registry factor.
 * - walking / bicycle: no fuel combustion → 0 tailpipe CO₂ (factorId null, zero = true).
 * - auto / metro: no verified factor in the registry yet → not quantified (factorId null).
 * - motorcycle / car use a representative registry entry; change it here when needed.
 */
export const GPS_TRAVEL_MODES: { id: GpsTravelMode; label: string; factorId: string | null; zero?: boolean }[] = [
  { id: "walking", label: "Walking", factorId: null, zero: true },
  { id: "bicycle", label: "Bicycle", factorId: null, zero: true },
  { id: "motorcycle", label: "Motorcycle", factorId: "tw-moto-125" },
  { id: "car", label: "Car", factorId: "car-hatch-1400-petrol" },
  { id: "bus", label: "Bus", factorId: BUS_FACTOR_ID },
  { id: "auto", label: "Auto", factorId: null },
  { id: "metro", label: "Metro", factorId: null },
];

/** CO₂ = distance_km × emission_factor, using the registry. Returns null when not quantified. */
export function travelCarbon(mode: GpsTravelMode, km: number): { kg: number | null; factor: EmissionFactor | null } {
  const m = GPS_TRAVEL_MODES.find((x) => x.id === mode);
  if (!m || !(km >= 0)) return { kg: null, factor: null };
  if (m.zero) return { kg: 0, factor: null };
  if (!m.factorId) return { kg: null, factor: null };
  const f = getFactor(m.factorId);
  return { kg: km * f.factor, factor: f };
}
