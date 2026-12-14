import { useMemo, useState } from "react";
import { Download, FileSpreadsheet, FileText, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  buildEcoTrackReport,
  downloadReportCsv,
  downloadReportPdf,
  REPORT_KINDS,
  type ReportKind,
} from "@/lib/report-generator";
import { useSensorRegistry } from "@/lib/sensor-registry";
import { useSensorRecords } from "@/lib/sensor-integration";
import {
  computeIndustrialMetrics,
  createInitialIndustrialState,
  type IndustrialFactoryState,
  type IndustrialMetricsSummary,
} from "@/lib/industrial-simulation";
import { useProgress } from "@/lib/gamification";
import { calculateFootprint } from "@/lib/carbon-calculator";

export function ReportGeneratorPanel({
  industrialState,
  industrialMetrics,
}: {
  industrialState?: IndustrialFactoryState;
  industrialMetrics?: IndustrialMetricsSummary;
}) {
  const [kind, setKind] = useState<ReportKind>("factory");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [expandedCalc, setExpandedCalc] = useState(false);

  const sensors = useSensorRegistry();
  const personalIot = useSensorRecords();
  const progress = useProgress();

  const fallbackState = useMemo(() => createInitialIndustrialState(), []);
  const activeState = industrialState ?? fallbackState;
  const activeMetrics = useMemo(
    () => industrialMetrics ?? computeIndustrialMetrics(activeState),
    [industrialMetrics, activeState],
  );

  const personalInputs = progress?.baseline ?? null;
  const personalResult = useMemo(
    () => (personalInputs ? calculateFootprint(personalInputs) : null),
    [personalInputs],
  );

  const report = useMemo(
    () =>
      buildEcoTrackReport({
        kind,
        customStart,
        customEnd,
        industrialState: activeState,
        industrialMetrics: activeMetrics,
        sensors,
        personalInputs,
        personalResult,
        personalIotRecords: personalIot,
      }),
    [kind, customStart, customEnd, activeState, activeMetrics, sensors, personalInputs, personalResult, personalIot],
  );

  return (
    <div className="space-y-6">
      {/* Controls & Export Actions */}
      <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="rpt-kind">Report type</Label>
              <Select value={kind} onValueChange={(v) => setKind(v as ReportKind)}>
                <SelectTrigger id="rpt-kind"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {REPORT_KINDS.map((k) => <SelectItem key={k.id} value={k.id}>{k.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {kind === "custom" && (
              <>
                <div className="grid gap-1.5">
                  <Label htmlFor="rpt-start">Start date</Label>
                  <Input id="rpt-start" type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="rpt-end">End date</Label>
                  <Input id="rpt-end" type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
                </div>
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => downloadReportPdf(report)}>
              <Download /> Download PDF
            </Button>
            <Button type="button" variant="outline" onClick={() => downloadReportCsv(report)}>
              <FileSpreadsheet /> Download CSV
            </Button>
          </div>
        </div>
      </section>

      {/* 1. Report Cover & Mandatory Demonstration Banner */}
      <section className="rounded-lg border border-primary/40 bg-card p-6 shadow-sm">
        <div className="flex items-start gap-3 rounded-md border border-primary/30 bg-surface-soft px-4 py-3 text-xs">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-primary" />
          <p className="font-bold uppercase text-primary">{report.dataModeBanner}</p>
        </div>
        <div className="mt-5 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-primary">
              <FileText className="size-3.5" /> 1. Report Cover
            </p>
            <h2 className="mt-1 text-2xl font-semibold">{report.reportTitle}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{report.facilityOrUser}</p>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
            <dt className="text-muted-foreground">Report ID</dt><dd className="font-mono font-semibold">{report.reportId}</dd>
            <dt className="text-muted-foreground">Period</dt><dd>{report.reportingPeriod}</dd>
            <dt className="text-muted-foreground">Generated</dt><dd>{new Date(report.generatedAt).toLocaleString("en-IN")}</dd>
            <dt className="text-muted-foreground">Version</dt><dd>{report.version}</dd>
          </dl>
        </div>

        {/* 2. Executive Summary */}
        <div className="mt-5">
          <h3 className="text-sm font-semibold uppercase text-primary">2. Executive Summary</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-md bg-primary p-4 text-primary-foreground">
              <p className="text-xs text-primary-foreground/80">Verified Emissions Total</p>
              <p className="mt-1 text-lg font-semibold">{report.executiveSummary.verifiedTotalLabel}</p>
            </div>
            <div className="rounded-md border border-border bg-surface-soft p-4">
              <p className="text-xs text-muted-foreground">Provisional Estimates (Excluded from Verified)</p>
              <p className="mt-1 text-lg font-semibold">{report.executiveSummary.provisionalTotalLabel}</p>
            </div>
            <div className="rounded-md border border-border bg-background p-4">
              <p className="text-xs text-muted-foreground">Unquantified / Incomplete Items</p>
              <p className="mt-1 text-lg font-semibold">{report.executiveSummary.unquantifiedCount} items disclosed</p>
            </div>
          </div>
          <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
            {report.executiveSummary.mainFindings.map((f, i) => <li key={i}>• {f}</li>)}
          </ul>
        </div>

        {/* 3. Data Acquisition Summary */}
        <div className="mt-6 border-t border-border pt-5">
          <h3 className="text-sm font-semibold uppercase text-primary">3. Data Acquisition Summary</h3>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-6">
            <AcqCell label="Connected Live" value={report.dataAcquisition.connectedSensors} />
            <AcqCell label="Simulated" value={report.dataAcquisition.simulatedSensors} />
            <AcqCell label="Manual Inputs" value={report.dataAcquisition.manualInputs} />
            <AcqCell label="Imported" value={report.dataAcquisition.importedData} />
            <AcqCell label="Disconnected" value={report.dataAcquisition.disconnectedSensors} />
            <AcqCell label="Missing" value={report.dataAcquisition.missingMeasurements} />
          </div>
        </div>

        {/* 4. Raw Measurement Table */}
        <div className="mt-6 border-t border-border pt-5">
          <h3 className="text-sm font-semibold uppercase text-primary">4. Raw Measurement Table</h3>
          <div className="mt-3 overflow-x-auto rounded border border-border">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  {["Timestamp", "Sensor ID", "Parameter", "Raw Reading", "Unit", "Data Mode", "Quality Status"].map((h) => (
                    <th key={h} className="px-3 py-2 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.rawMeasurements.map((r, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="px-3 py-2">{new Date(r.timestamp).toLocaleTimeString("en-IN")}</td>
                    <td className="px-3 py-2 font-mono">{r.sensorId}</td>
                    <td className="px-3 py-2">{r.parameter}</td>
                    <td className="px-3 py-2 font-mono">{r.rawReading}</td>
                    <td className="px-3 py-2">{r.unit}</td>
                    <td className="px-3 py-2">{r.dataMode}</td>
                    <td className="px-3 py-2">{r.qualityStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 5. Validated Measurement Table */}
        <div className="mt-6 border-t border-border pt-5">
          <h3 className="text-sm font-semibold uppercase text-primary">5. Validated &amp; Normalized Measurements</h3>
          <div className="mt-3 overflow-x-auto rounded border border-border">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  {["Sensor", "Parameter", "Original", "Normalized", "Conversion", "Validation", "Calibration", "Flags"].map((h) => (
                    <th key={h} className="px-3 py-2 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.validatedMeasurements.map((v, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="px-3 py-2 font-mono">{v.sensorId}</td>
                    <td className="px-3 py-2">{v.parameter}</td>
                    <td className="px-3 py-2">{v.originalValue}</td>
                    <td className="px-3 py-2 font-medium">{v.normalizedValue}</td>
                    <td className="px-3 py-2">{v.unitConversion}</td>
                    <td className="px-3 py-2">{v.validationResult}</td>
                    <td className="px-3 py-2">{v.calibrationStatus}</td>
                    <td className="px-3 py-2">{v.qualityFlags}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 6. Calculation Methodology */}
        <div className="mt-6 border-t border-border pt-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold uppercase text-primary">6. Calculation Methodology &amp; Traceability</h3>
            <Button type="button" size="sm" variant="outline" onClick={() => setExpandedCalc((v) => !v)}>
              {expandedCalc ? "Collapse formulas" : "Expand calculation details"}
            </Button>
          </div>
          {expandedCalc && (
            <div className="mt-3 overflow-x-auto rounded border border-border">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="bg-muted text-muted-foreground">
                  <tr>
                    {["Item", "Inputs", "Formula", "Factor", "Source", "Status", "Result"].map((h) => (
                      <th key={h} className="px-3 py-2 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.methodologyCalculations.map((c, i) => (
                    <tr key={i} className="border-t border-border">
                      <td className="px-3 py-2 font-medium">{c.label}</td>
                      <td className="px-3 py-2">{c.inputs}</td>
                      <td className="px-3 py-2 font-mono">{c.formula}</td>
                      <td className="px-3 py-2">{c.factor}</td>
                      <td className="px-3 py-2">{c.source}</td>
                      <td className="px-3 py-2">{c.verificationStatus}</td>
                      <td className="px-3 py-2 font-semibold">{c.result}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* 7. Emission Results */}
        <div className="mt-6 border-t border-border pt-5">
          <h3 className="text-sm font-semibold uppercase text-primary">7. Separated Emission Results (GHG vs Pollutants)</h3>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {report.emissionResults.map((er) => (
              <div key={er.category} className="rounded border border-border bg-background p-3">
                <p className="text-muted-foreground">{er.category}</p>
                <p className="mt-1 text-base font-semibold">{er.value} {er.unit}</p>
                <p className="mt-0.5 text-[11px] text-primary">{er.status}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 8. Unverified Data & Missing Information */}
        <div className="mt-6 border-t border-border pt-5">
          <h3 className="text-sm font-semibold uppercase text-destructive">8. Unverified Data &amp; Missing Information (Mandatory Disclosure)</h3>
          <div className="mt-3 space-y-2 text-xs">
            {report.unverifiedAndMissing.map((u, i) => (
              <div key={i} className="rounded border border-destructive/30 bg-destructive/5 p-3">
                <p className="font-semibold text-destructive">{u.item} — {u.status}</p>
                <p className="mt-0.5 text-muted-foreground">{u.reason}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 9. Recommendations */}
        <div className="mt-6 border-t border-border pt-5">
          <h3 className="text-sm font-semibold uppercase text-primary">9. Evidence-Based Recommendations</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">
            {report.recommendations.map((r, i) => (
              <div key={i} className="rounded border border-border bg-background p-3">
                <p className="font-semibold">{r.reason}</p>
                <p className="mt-1 text-muted-foreground">Condition: {r.condition}</p>
                <p className="mt-1 text-muted-foreground">Action: {r.action}</p>
                <p className="mt-1 text-primary">Verification needed: {r.verificationRequired}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 10. Report Limitations & Disclaimer */}
        <div className="mt-6 border-t border-border pt-5 text-xs leading-5 text-muted-foreground">
          <h3 className="text-sm font-semibold uppercase text-foreground">10. Report Limitations &amp; Disclaimer</h3>
          <p className="mt-2">{report.disclaimerText}</p>
        </div>
      </section>
    </div>
  );
}

function AcqCell({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded border border-border bg-background p-2.5 text-center">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-1 text-base font-semibold tabular-nums">{value}</p>
    </div>
  );
}
