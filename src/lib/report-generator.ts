/**
 * EcoTrack Transparent Report Generation Engine (Section 13).
 *
 * Strictly separates Verified Totals, Provisional Estimates, and Unquantified Activities,
 * keeps pollutants (CO, NOx, SO2, PM2.5, PM10) separate from GHG CO2/CO2e,
 * and mandates Section 8 (Unverified Data & Missing Information) + Simulated Disclaimers.
 */
import { jsPDF } from "jspdf";
import {
  calculateVerificationBreakdown,
  SOURCES,
  type CarbonResult,
  type LifestyleInputs,
} from "@/lib/carbon-calculator";
import {
  generateIndustrialRecommendations,
  type IndustrialFactoryState,
  type IndustrialMetricsSummary,
} from "@/lib/industrial-simulation";
import type { RegisteredSensor } from "@/lib/sensor-registry";
import type { IntegratedSensorRecord } from "@/lib/storage/repository";

export type ReportKind =
  | "daily"
  | "weekly"
  | "monthly"
  | "custom"
  | "factory"
  | "machine"
  | "cems"
  | "air_quality"
  | "personal"
  | "energy_fuel"
  | "sensor_health";

export const REPORT_KINDS: { id: ReportKind; label: string }[] = [
  { id: "factory", label: "Factory Consolidated Report" },
  { id: "daily", label: "Daily Report" },
  { id: "weekly", label: "Weekly Report" },
  { id: "monthly", label: "Monthly Report" },
  { id: "custom", label: "Custom-Period Report" },
  { id: "machine", label: "Machine-Wise Report" },
  { id: "cems", label: "Chimney / CEMS Report" },
  { id: "air_quality", label: "Air-Quality Report" },
  { id: "personal", label: "Personal Footprint Report" },
  { id: "energy_fuel", label: "Energy & Fuel Report" },
  { id: "sensor_health", label: "Sensor Health & Calibration Report" },
];

export interface GeneratedReport {
  reportId: string;
  reportKind: ReportKind;
  reportTitle: string;
  version: string;
  generatedAt: string;
  facilityOrUser: string;
  reportingPeriod: string;
  dataModeBanner: string;
  containsSimulatedData: boolean;
  executiveSummary: {
    scope: string;
    verifiedTotalLabel: string;
    provisionalTotalLabel: string;
    unquantifiedCount: number;
    mainFindings: string[];
    limitations: string[];
  };
  dataAcquisition: {
    connectedSensors: number;
    simulatedSensors: number;
    manualInputs: number;
    importedData: number;
    disconnectedSensors: number;
    missingMeasurements: number;
  };
  rawMeasurements: {
    timestamp: string;
    sensorId: string;
    parameter: string;
    rawReading: string;
    unit: string;
    dataMode: string;
    qualityStatus: string;
  }[];
  validatedMeasurements: {
    sensorId: string;
    parameter: string;
    originalValue: string;
    normalizedValue: string;
    unitConversion: string;
    validationResult: string;
    calibrationStatus: string;
    qualityFlags: string;
  }[];
  methodologyCalculations: {
    label: string;
    inputs: string;
    formula: string;
    unitConversion: string;
    factor: string;
    source: string;
    verificationStatus: string;
    timestamp: string;
    result: string;
  }[];
  emissionResults: { category: string; value: string; unit: string; status: string }[];
  unverifiedAndMissing: { item: string; status: string; reason: string }[];
  recommendations: {
    condition: string;
    evidence: string;
    reason: string;
    action: string;
    expectedOutcome: string;
    verificationRequired: string;
  }[];
  disclaimerText: string;
}

export function buildEcoTrackReport(params: {
  kind: ReportKind;
  customStart?: string;
  customEnd?: string;
  industrialState: IndustrialFactoryState;
  industrialMetrics: IndustrialMetricsSummary;
  sensors: RegisteredSensor[];
  personalInputs: LifestyleInputs | null;
  personalResult: CarbonResult | null;
  personalIotRecords: IntegratedSensorRecord[];
}): GeneratedReport {
  const {
    kind,
    customStart,
    customEnd,
    industrialState,
    industrialMetrics,
    sensors,
    personalInputs,
    personalResult,
    personalIotRecords,
  } = params;

  const nowIso = new Date().toISOString();
  const reportId = `RPT-${Date.now().toString().slice(-6)}`;
  const kindLabel = REPORT_KINDS.find((k) => k.id === kind)?.label ?? "EcoTrack Report";
  const periodLabel =
    kind === "custom" && customStart && customEnd
      ? `${customStart} to ${customEnd}`
      : kind === "weekly"
        ? "7-day projection / active session"
        : kind === "monthly"
          ? "30-day projection / active session"
          : new Date().toLocaleDateString("en-IN");

  const mult = kind === "weekly" ? 7 : kind === "monthly" ? 30 : 1;

  // Personal verified vs provisional breakdown
  const personalBreakdown = personalInputs
    ? calculateVerificationBreakdown(personalInputs)
    : { lines: [], verifiedTotal: 0, provisionalTotal: 0, unquantified: [] };

  // Industrial electricity uses VERIFIED CEA 0.675 kgCO2/kWh; Industrial stationary fuels use PARTIALLY VERIFIED IPCC 2006 defaults.
  const indElecTotal = industrialMetrics.totalElectricityCo2Daily * mult;
  const indFuelTotal = industrialMetrics.totalDirectCo2eDaily * mult;

  const verifiedTotal =
    (kind === "personal" ? personalBreakdown.verifiedTotal * mult : indElecTotal + personalBreakdown.verifiedTotal * mult);
  const provisionalTotal =
    (kind === "personal" ? personalBreakdown.provisionalTotal * mult : indFuelTotal + personalBreakdown.provisionalTotal * mult);

  const rawMeasurements: GeneratedReport["rawMeasurements"] = [];
  const validatedMeasurements: GeneratedReport["validatedMeasurements"] = [];
  const methodologyCalculations: GeneratedReport["methodologyCalculations"] = [];
  const unverifiedAndMissing: GeneratedReport["unverifiedAndMissing"] = [];

  // Populate CEMS & Industrial telemetry rows
  const cems = industrialMetrics.cems;
  const pushIndRow = (
    sensorId: string,
    parameter: string,
    val: number | null,
    unit: string,
    normVal: string,
    conv: string,
  ) => {
    const reg = sensors.find((s) => s.sensorId === sensorId);
    const cal = reg?.calibration.status ?? "CALIBRATION UNAVAILABLE";
    rawMeasurements.push({
      timestamp: nowIso,
      sensorId,
      parameter,
      rawReading: val === null ? "MISSING" : val.toFixed(2),
      unit,
      dataMode: val === null ? "DISCONNECTED" : "SIMULATED",
      qualityStatus: val === null ? "INVALID / MISSING" : "SIMULATED",
    });
    validatedMeasurements.push({
      sensorId,
      parameter,
      originalValue: val === null ? "MISSING" : `${val.toFixed(2)} ${unit}`,
      normalizedValue: normVal,
      unitConversion: conv,
      validationResult: val === null ? "INCOMPLETE" : "VALID",
      calibrationStatus: cal,
      qualityFlags: cal === "CALIBRATED" ? "OK (Simulated)" : cal,
    });
  };

  pushIndRow(
    "CEMS-NDIR-CO2",
    "Stack CO₂",
    cems.co2Pct,
    "% vol",
    cems.co2Pct !== null ? `${cems.co2Pct.toFixed(2)} % vol` : "UNAVAILABLE",
    "None",
  );
  pushIndRow(
    "CEMS-EC-NOX",
    "Stack Total NOx",
    cems.noxPpm,
    "ppm",
    cems.massEmissions.noxMgPerNm3 !== null ? `${cems.massEmissions.noxMgPerNm3.toFixed(1)} mg/Nm³` : "INSUFFICIENT DATA",
    "ppmv × (MW/V_m) × O₂_corr",
  );
  pushIndRow(
    "CEMS-EC-SO2",
    "Stack SO₂",
    cems.so2Ppm,
    "ppm",
    cems.massEmissions.so2MgPerNm3 !== null ? `${cems.massEmissions.so2MgPerNm3.toFixed(1)} mg/Nm³` : "INSUFFICIENT DATA",
    "ppmv × (MW/V_m) × O₂_corr",
  );
  pushIndRow(
    "CEMS-OPT-PM",
    "Stack PM2.5",
    cems.pm25UgM3,
    "µg/m³",
    cems.massEmissions.pm25KgPerHr !== null ? `${cems.massEmissions.pm25KgPerHr.toFixed(4)} kg/h` : "INSUFFICIENT DATA",
    "µg/m³ → kg/h via Q_normal,dry",
  );
  pushIndRow(
    "CEMS-PITOT-F",
    "Stack Actual Flow",
    cems.actualFlowM3PerHr,
    "m³/h",
    cems.massEmissions.dryNormalFlowNm3PerHr !== null ? `${cems.massEmissions.dryNormalFlowNm3PerHr.toFixed(0)} Nm³/h` : "INSUFFICIENT DATA",
    "Actual m³/h → Dry Nm³/h (T, P, B_ws)",
  );

  // Add personal IoT records to raw & validated tables
  personalIotRecords.slice(0, 10).forEach((r) => {
    rawMeasurements.push({
      timestamp: r.timestamp,
      sensorId: r.deviceId,
      parameter: r.summaryLabel,
      rawReading: String(r.measurementValue),
      unit: r.measurementUnit,
      dataMode: r.dataSource,
      qualityStatus: r.calculatedCo2 === null ? "NOT QUANTIFIED" : r.dataSource,
    });
    validatedMeasurements.push({
      sensorId: r.deviceId,
      parameter: r.summaryLabel,
      originalValue: `${r.measurementValue} ${r.measurementUnit}`,
      normalizedValue:
        r.calculatedCo2 !== null ? `${r.calculatedCo2.toFixed(4)} ${r.gasType === "CO2" ? "kgCO₂" : "kgCO₂e"}` : "Not quantified",
      unitConversion: r.measurementUnit === "g" ? "g ÷ 1000 → kg" : "Direct activity unit",
      validationResult: "VALID",
      calibrationStatus: r.metadata?.["calibrated"] === true ? "CALIBRATED" : "CALIBRATION UNAVAILABLE",
      qualityFlags: r.dataSource,
    });
  });

  // Methodology calculations
  personalBreakdown.lines.forEach((l) => {
    methodologyCalculations.push({
      label: `Personal — ${l.label}`,
      inputs: l.input,
      formula: l.formula,
      unitConversion: l.activityUnit === "kg" && l.input.endsWith("g") ? "grams ÷ 1000 → kg" : "None",
      factor: l.factor ? `${l.factor.factor} ${l.factor.unit}` : "MISSING",
      source: l.factor ? SOURCES[l.factor.source].short : "None",
      verificationStatus: l.factor ? SOURCES[l.factor.source].verificationStatus : "MISSING",
      timestamp: nowIso,
      result: l.result === null ? "NOT QUANTIFIED" : `${(l.result * mult).toFixed(3)} ${l.gasType === "CO2" ? "kgCO₂" : "kgCO₂e"}`,
    });
  });

  industrialState.machines.forEach((m, idx) => {
    const t = industrialMetrics.machineTelemetry[idx]!;
    if (t.electricityCo2Daily !== null) {
      methodologyCalculations.push({
        label: `Industrial Electricity — ${m.name}`,
        inputs: `${((t.dailyKwh ?? 0) * mult).toFixed(1)} kWh`,
        formula: "kWh × 0.675 kgCO₂/kWh",
        unitConversion: "kW × operating hours → kWh",
        factor: "0.675 kgCO₂/kWh",
        source: SOURCES.cea.short,
        verificationStatus: "VERIFIED",
        timestamp: nowIso,
        result: `${(t.electricityCo2Daily * mult).toFixed(2)} kgCO₂`,
      });
    }
    if (m.fuelType !== "none" && t.directCo2eDaily > 0) {
      methodologyCalculations.push({
        label: `Industrial Fuel — ${m.name}`,
        inputs: `${(t.dailyFuel * mult).toFixed(1)} fuel units`,
        formula: "Fuel × NCV × Σ(Gas_EF × AR6_GWP100)",
        unitConversion: "Fuel units × NCV → GJ",
        factor: `IPCC 2006 (${m.fuelType})`,
        source: "IPCC 2006 Vol. 2 Ch. 2 Table 2.2",
        verificationStatus: "PARTIALLY VERIFIED",
        timestamp: nowIso,
        result: `${(t.directCo2eDaily * mult).toFixed(2)} kgCO₂e (Provisional)`,
      });
    }
  });

  // Mandatory Section 8: Unverified Data & Missing Information
  unverifiedAndMissing.push({
    item: "Industrial Stationary Fuel Factors (IPCC 2006 defaults)",
    status: "PARTIALLY VERIFIED",
    reason: "Global IPCC default NCV/EFs used pending site-specific fuel calorific lab certificates; reported under Provisional Estimate Total.",
  });
  if (personalBreakdown.unquantified.length > 0 || (personalResult && personalResult.waste === null)) {
    unverifiedAndMissing.push({
      item: "Personal Waste / Unverified Food or Transport Entries",
      status: "MISSING",
      reason: "Authoritative waste treatment or specific item factor is unavailable; excluded from verified total.",
    });
  }
  if (cems.massEmissions.status === "INSUFFICIENT DATA") {
    unverifiedAndMissing.push({
      item: "CEMS Stack Mass Emission Rate",
      status: "NOT CALCULATED",
      reason: `Normalized stack flow is unavailable (${cems.massEmissions.missingInputs.join(", ")}). Concentration alone cannot establish mass emission.`,
    });
  }
  sensors
    .filter((s) => s.calibration.status !== "CALIBRATED")
    .slice(0, 6)
    .forEach((s) => {
      unverifiedAndMissing.push({
        item: `${s.sensorName} (${s.sensorId})`,
        status: s.calibration.status,
        reason: `Calibration certificate: ${s.calibration.certificateRef}. Verify physical calibration before audit use.`,
      });
    });

  const indRecs = generateIndustrialRecommendations(industrialState, industrialMetrics);
  const recommendations = indRecs.map((r) => ({
    condition: r.detectedIssue,
    evidence: r.supportingReadings,
    reason: r.title,
    action: r.suggestedAction,
    expectedOutcome: r.estimatedSavings ?? r.expectedBenefit,
    verificationRequired: "Confirm with calibrated physical meters and post-change baseline comparison.",
  }));

  const disconnectedCount =
    Object.values(industrialState.cemsSensors).filter((s) => s.status !== "ONLINE").length +
    industrialState.airZones.filter((z) => z.enabled && z.status !== "ONLINE").length +
    industrialState.machines.filter((m) => m.energySensorStatus !== "ONLINE").length;

  const emissionResults: GeneratedReport["emissionResults"] = [
    { category: "Verified Industrial Electricity CO₂ (CEA)", value: indElecTotal.toFixed(2), unit: "kgCO₂", status: "VERIFIED" },
    { category: "Provisional Industrial Direct Fuel CO₂e (IPCC 2006)", value: indFuelTotal.toFixed(2), unit: "kgCO₂e", status: "PARTIALLY VERIFIED" },
    { category: "Personal Transport CO₂", value: personalResult ? (personalResult.transport * mult).toFixed(2) : "0.00", unit: "kgCO₂", status: "VERIFIED" },
    { category: "Personal Electricity CO₂", value: personalResult ? (personalResult.electricity * mult).toFixed(2) : "0.00", unit: "kgCO₂", status: "VERIFIED" },
    { category: "Personal Food CO₂e (Pathak et al. 2010)", value: personalResult ? (personalResult.food * mult).toFixed(2) : "0.00", unit: "kgCO₂e", status: "PARTIALLY VERIFIED" },
    { category: "Personal Waste", value: "Not quantified", unit: "kgCO₂e", status: "MISSING" },
    { category: "Stack CO (Criteria Pollutant — separate from CO₂e)", value: cems.massEmissions.coKgPerHr !== null ? cems.massEmissions.coKgPerHr.toFixed(4) : "NOT CALCULATED", unit: "kg/h", status: cems.massEmissions.coKgPerHr !== null ? "SIMULATED" : "INCOMPLETE" },
    { category: "Stack NOx as NO₂ (separate from CO₂e)", value: cems.massEmissions.noxKgPerHr !== null ? cems.massEmissions.noxKgPerHr.toFixed(4) : "NOT CALCULATED", unit: "kg/h", status: cems.massEmissions.noxKgPerHr !== null ? "SIMULATED" : "INCOMPLETE" },
    { category: "Stack SO₂ (separate from CO₂e)", value: cems.massEmissions.so2KgPerHr !== null ? cems.massEmissions.so2KgPerHr.toFixed(4) : "NOT CALCULATED", unit: "kg/h", status: cems.massEmissions.so2KgPerHr !== null ? "SIMULATED" : "INCOMPLETE" },
    { category: "Stack PM2.5 / PM10 (separate from CO₂e)", value: cems.massEmissions.pm25KgPerHr !== null ? `${cems.massEmissions.pm25KgPerHr.toFixed(4)} / ${cems.massEmissions.pm10KgPerHr?.toFixed(4)}` : "NOT CALCULATED", unit: "kg/h", status: cems.massEmissions.pm25KgPerHr !== null ? "SIMULATED" : "INCOMPLETE" },
  ];

  return {
    reportId,
    reportKind: kind,
    reportTitle: kindLabel,
    version: "2.0",
    generatedAt: nowIso,
    facilityOrUser: `${industrialState.factoryName} (${industrialState.factoryId})`,
    reportingPeriod: periodLabel,
    dataModeBanner: "DEMONSTRATION REPORT — SIMULATED DATA — NOT A VERIFIED ENVIRONMENTAL AUDIT",
    containsSimulatedData: true,
    executiveSummary: {
      scope: `${kindLabel} · Multi-domain telemetry & factor registry snapshot`,
      verifiedTotalLabel: `${verifiedTotal.toFixed(2)} kgCO₂ (VERIFIED factors only)`,
      provisionalTotalLabel: `${provisionalTotal.toFixed(2)} kgCO₂e (PARTIALLY VERIFIED / provisional factors)`,
      unquantifiedCount: unverifiedAndMissing.length,
      mainFindings: [
        `Industrial active power load is ${industrialMetrics.totalActivePowerKw.toFixed(1)} kW across ${industrialState.machines.filter((m) => m.running).length} running machines.`,
        `Stack CEMS normalization status: ${cems.massEmissions.status}.`,
        `${industrialMetrics.alerts.length} active alert(s) and ${disconnectedCount} disconnected industrial sensor(s) detected.`,
      ],
      limitations: [
        "Simulated sensor streams are demonstration inputs, not physical measurements.",
        "This draft report is NOT a certified regulatory submission and must not be auto-submitted to CPCB/SPCB portals.",
      ],
    },
    dataAcquisition: {
      connectedSensors: 0,
      simulatedSensors: industrialMetrics.onlineSensorsCount + personalIotRecords.filter((r) => r.dataSource === "SIMULATED").length,
      manualInputs: personalIotRecords.filter((r) => r.dataSource === "MANUAL").length + (personalInputs ? 1 : 0),
      importedData: 0,
      disconnectedSensors: disconnectedCount,
      missingMeasurements: rawMeasurements.filter((r) => r.rawReading === "MISSING").length,
    },
    rawMeasurements,
    validatedMeasurements,
    methodologyCalculations,
    emissionResults,
    unverifiedAndMissing,
    recommendations,
    disclaimerText:
      "DEMONSTRATION REPORT — SIMULATED DATA — NOT A VERIFIED ENVIRONMENTAL AUDIT. Criteria pollutants (CO, NOx, SO2, PM2.5, PM10) are reported separately and never converted into CO2e. Unverified or incomplete items are excluded from Verified Totals.",
  };
}

export function downloadReportCsv(report: GeneratedReport) {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lines: string[] = [
    [esc("EcoTrack Report ID"), esc(report.reportId), esc("Banner"), esc(report.dataModeBanner)].join(","),
    [esc("Facility/User"), esc(report.facilityOrUser), esc("Period"), esc(report.reportingPeriod)].join(","),
    [esc("Verified Total"), esc(report.executiveSummary.verifiedTotalLabel), esc("Provisional Total"), esc(report.executiveSummary.provisionalTotalLabel)].join(","),
    "",
    "SECTION 4: RAW MEASUREMENTS",
    "Timestamp,Sensor ID,Parameter,Raw Reading,Unit,Data Mode,Quality Status",
    ...report.rawMeasurements.map((r) =>
      [r.timestamp, r.sensorId, r.parameter, r.rawReading, r.unit, r.dataMode, r.qualityStatus].map(esc).join(","),
    ),
    "",
    "SECTION 7: EMISSION RESULTS",
    "Category,Value,Unit,Verification Status",
    ...report.emissionResults.map((e) => [e.category, e.value, e.unit, e.status].map(esc).join(",")),
    "",
    "SECTION 8: UNVERIFIED & MISSING DATA",
    "Item,Status,Reason",
    ...report.unverifiedAndMissing.map((u) => [u.item, u.status, u.reason].map(esc).join(",")),
  ];

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${report.reportId}-ecotrack-${report.reportKind}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadReportPdf(report: GeneratedReport) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 40;
  let y = 44;
  const lineH = 14;
  const pageH = doc.internal.pageSize.getHeight();

  const writeLine = (text: string, bold = false, size = 10) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    const wrapped = doc.splitTextToSize(text, 515) as string[];
    for (const line of wrapped) {
      if (y > pageH - 44) {
        doc.addPage();
        y = 44;
      }
      doc.text(line, margin, y);
      y += lineH;
    }
  };

  writeLine("ECOTRACK — ENVIRONMENTAL INTELLIGENCE REPORT", true, 14);
  writeLine(report.dataModeBanner, true, 10);
  y += 6;
  writeLine(`Report ID: ${report.reportId} | Type: ${report.reportTitle} | Version: ${report.version}`);
  writeLine(`Generated: ${report.generatedAt}`);
  writeLine(`Facility / Scope: ${report.facilityOrUser} | Period: ${report.reportingPeriod}`);
  y += 8;

  writeLine("EXECUTIVE SUMMARY", true, 11);
  writeLine(`Verified Total: ${report.executiveSummary.verifiedTotalLabel}`);
  writeLine(`Provisional Estimate Total: ${report.executiveSummary.provisionalTotalLabel}`);
  writeLine(`Unquantified / Missing Items: ${report.executiveSummary.unquantifiedCount}`);
  report.executiveSummary.mainFindings.forEach((f) => writeLine(`- ${f}`));
  y += 6;

  writeLine("EMISSION RESULTS (SEPARATED BY GAS & VERIFICATION)", true, 11);
  report.emissionResults.forEach((e) => writeLine(`- ${e.category}: ${e.value} ${e.unit} [${e.status}]`));
  y += 6;

  writeLine("UNVERIFIED DATA & MISSING INFORMATION", true, 11);
  report.unverifiedAndMissing.forEach((u) => writeLine(`- ${u.item} (${u.status}): ${u.reason}`));
  y += 6;

  writeLine("RECOMMENDATIONS", true, 11);
  report.recommendations.slice(0, 6).forEach((r) => writeLine(`- ${r.reason}: ${r.action} (${r.evidence})`));
  y += 8;

  writeLine("LIMITATIONS & DISCLAIMER", true, 11);
  writeLine(report.disclaimerText);

  doc.save(`${report.reportId}-ecotrack-${report.reportKind}.pdf`);
}
