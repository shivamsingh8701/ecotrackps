import { z } from "zod";

export const EMISSION_FACTORS = {
  transport: {
    car: 0.192,
    twoWheeler: 0.103,
    bus: 0.089,
  },
  electricity: 0.716,
  food: {
    plantBased: 1.7,
    vegetarian: 2.5,
    mixed: 3.3,
    meatHeavy: 5.0,
  },
  waste: {
    recyclable: 0.12,
    mixed: 0.45,
    organic: 0.28,
  },
} as const;

export type FoodType = keyof typeof EMISSION_FACTORS.food;
export type WasteType = keyof typeof EMISSION_FACTORS.waste;

export type LifestyleInputs = {
  car: number;
  twoWheeler: number;
  bus: number;
  electricity: number;
  food: FoodType;
  waste: number;
  wasteType: WasteType;
};

export type CarbonResult = {
  transport: number;
  electricity: number;
  food: number;
  waste: number;
  total: number;
};

const nonNegativeNumber = z.number().finite().min(0, "Please enter a value of 0 or more.");

export const lifestyleSchema = z.object({
  car: nonNegativeNumber,
  twoWheeler: nonNegativeNumber,
  bus: nonNegativeNumber,
  electricity: nonNegativeNumber,
  food: z.enum(["plantBased", "vegetarian", "mixed", "meatHeavy"]),
  waste: nonNegativeNumber,
  wasteType: z.enum(["recyclable", "mixed", "organic"]),
});

export function calculateFootprint(input: LifestyleInputs): CarbonResult {
  const transport =
    input.car * EMISSION_FACTORS.transport.car +
    input.twoWheeler * EMISSION_FACTORS.transport.twoWheeler +
    input.bus * EMISSION_FACTORS.transport.bus;
  const electricity = input.electricity * EMISSION_FACTORS.electricity;
  const food = EMISSION_FACTORS.food[input.food];
  const waste = input.waste * EMISSION_FACTORS.waste[input.wasteType];
  const total = transport + electricity + food + waste;

  return { transport, electricity, food, waste, total };
}

export function simulateCarReduction(input: LifestyleInputs, reductionPercent: number) {
  const nextInput = {
    ...input,
    car: input.car * (1 - Math.min(100, Math.max(0, reductionPercent)) / 100),
  };
  const current = calculateFootprint(input);
  const after = calculateFootprint(nextInput);
  return { current: current.total, after: after.total, reduction: current.total - after.total };
}

export const CATEGORY_LABELS: Record<keyof Omit<CarbonResult, "total">, string> = {
  transport: "Transportation",
  electricity: "Electricity",
  food: "Food",
  waste: "Waste",
};

export const RECOMMENDATIONS: Record<keyof Omit<CarbonResult, "total">, string[]> = {
  transport: [
    "Walk or cycle for short trips where practical.",
    "Consider public transport or carpooling.",
    "Combine multiple short trips when possible.",
  ],
  electricity: [
    "Switch off appliances when they are not in use.",
    "Reduce unnecessary lighting.",
    "Choose energy-efficient appliances when replacing them.",
  ],
  food: [
    "Reduce avoidable food waste.",
    "Consider more plant-based meals when suitable.",
    "Plan portions before shopping or cooking.",
  ],
  waste: [
    "Reduce single-use products.",
    "Separate recyclable materials.",
    "Compost suitable organic waste where possible.",
  ],
};
