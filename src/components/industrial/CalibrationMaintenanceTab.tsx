import { useState } from "react";
import { RotateCcw, ShieldAlert, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { applyLinearCalibration } from "@/lib/carbon-calculator";
import {
  resetSensorRegistry,
  updateSensorCalibration,
  useSensorRegistry,
  type CalibrationLifecycleStatus,
  type RegisteredSensor,
} from "@/lib/sensor-registry";
import { cn } from "@/lib/utils";

export function CalibrationMaintenanceTab() {
  const sensors = useSensorRegistry();
  const [scopeFilter, setScopeFilter] = useState<"all" | "personal" | "industrial">("all");
  const [editing, setEditing] = useState<RegisteredSensor | null>(null);
  const [slopeInput, setSlopeInput] = useState("1");
  const [offsetInput, setOffsetInput] = useState("0");
  const [calStatus, setCalStatus] = useState<CalibrationLifecycleStatus>("CALIBRATED");
  const [notesInput, setNotesInput] = useState("");
  const [approved, setApproved] = useState(false);

  const visible = sensors.filter((s) => scopeFilter === "all" || s.scope === scopeFilter);

  const openEditor = (s: RegisteredSensor) => {
    setEditing(s);
    setSlopeInput(String(s.calibration.slope));
    setOffsetInput(String(s.calibration.offset));
    setCalStatus(s.calibration.status);
    setNotesInput(s.calibration.notes);
    setApproved(s.calibration.approved);
  };

  const saveCalibration = () => {
    if (!editing) return;
    const slope = Number(slopeInput);
    const offset = Number(offsetInput);
    if (!Number.isFinite(slope) || !Number.isFinite(offset)) return;
    updateSensorCalibration(editing.sensorId, {
      status: calStatus,
      slope,
      offset,
      approved,
      calibrationDate: calStatus === "CALIBRATED" ? new Date().toISOString().slice(0, 10) : editing.calibration.calibrationDate,
      notes: notesInput,
    });
    setEditing(null);
  };

  const sampleRaw = 100;
  const previewCorrected = applyLinearCalibration(
    sampleRaw,
    Number(slopeInput) || 1,
    Number(offsetInput) || 0,
    approved,
  );

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-primary/30 bg-surface-soft p-4 text-xs leading-5 text-muted-foreground">
        <p className="flex items-center gap-1.5 font-semibold text-primary">
          <ShieldAlert className="size-4" /> Centralized Sensor Registry &amp; Calibration Lifecycle
        </p>
        <p className="mt-1">
          Unknown manufacturer models, calibration certificates, and reference instruments are explicitly listed as{" "}
          <strong className="text-foreground">NOT CONFIGURED</strong> or <strong className="text-foreground">NOT AVAILABLE</strong>. Linear correction{" "}
          <span className="font-mono">Corrected = (Raw × Slope) + Offset</span> is applied only when explicitly approved.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Label htmlFor="reg-scope" className="text-xs">Scope</Label>
          <Select value={scopeFilter} onValueChange={(v) => setScopeFilter(v as "all" | "personal" | "industrial")}>
            <SelectTrigger id="reg-scope" className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All sensors ({sensors.length})</SelectItem>
              <SelectItem value="industrial">Industrial CEMS &amp; Plant</SelectItem>
              <SelectItem value="personal">Personal Virtual IoT Lab</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={resetSensorRegistry}>
          <RotateCcw /> Reset sensor registry
        </Button>
      </div>

      {editing && (
        <section className="rounded-lg border border-primary bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <p className="font-mono text-xs text-primary">{editing.sensorId}</p>
              <h3 className="text-base font-semibold">Configure calibration: {editing.sensorName}</h3>
            </div>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>Close</Button>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="grid gap-1">
              <Label htmlFor="cal-status">Calibration status</Label>
              <Select value={calStatus} onValueChange={(v) => setCalStatus(v as CalibrationLifecycleStatus)}>
                <SelectTrigger id="cal-status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="CALIBRATED">CALIBRATED</SelectItem>
                  <SelectItem value="CALIBRATION OVERDUE">CALIBRATION OVERDUE</SelectItem>
                  <SelectItem value="NOT CALIBRATED">NOT CALIBRATED</SelectItem>
                  <SelectItem value="CALIBRATION UNAVAILABLE">CALIBRATION UNAVAILABLE</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1">
              <Label htmlFor="cal-slope">Calibration slope</Label>
              <Input id="cal-slope" type="number" step="0.01" value={slopeInput} onChange={(e) => setSlopeInput(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="cal-offset">Calibration offset</Label>
              <Input id="cal-offset" type="number" step="0.1" value={offsetInput} onChange={(e) => setOffsetInput(e.target.value)} />
            </div>
            <div className="flex items-end gap-2 pb-2">
              <label className="flex items-center gap-2 text-xs font-medium">
                <Switch checked={approved} onCheckedChange={setApproved} /> Approve linear correction
              </label>
            </div>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
            <div className="grid gap-1">
              <Label htmlFor="cal-notes">Technician / maintenance notes</Label>
              <Input id="cal-notes" value={notesInput} onChange={(e) => setNotesInput(e.target.value)} />
            </div>
            <Button type="button" onClick={saveCalibration}>Save calibration record</Button>
          </div>
          <p className="mt-2 font-mono text-xs text-muted-foreground">
            Preview for Raw = {sampleRaw}: Corrected = {previewCorrected?.toFixed(2)} ({approved ? "correction applied" : "unapproved — raw value unchanged"})
          </p>
        </section>
      )}

      <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-sm">
        <table className="w-full min-w-[980px] text-left text-xs">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              {["Sensor ID", "Name & Purpose", "Parameter / Unit", "Range / Model", "Protocol & Location", "Data Mode", "Calibration", "Verification", ""].map((h) => (
                <th key={h} className="px-3 py-2.5 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((s) => (
              <tr key={s.sensorId} className="border-t border-border align-top">
                <td className="px-3 py-2.5 font-mono font-semibold">{s.sensorId}</td>
                <td className="px-3 py-2.5">
                  <div className="font-medium">{s.sensorName}</div>
                  <div className="mt-0.5 text-muted-foreground">{s.measurementPurpose}</div>
                </td>
                <td className="px-3 py-2.5">
                  <div>{s.parameterMeasured}</div>
                  <div className="text-muted-foreground">{s.unit}</div>
                </td>
                <td className="px-3 py-2.5">
                  <div>{s.configuredRange}</div>
                  <div className="text-muted-foreground">{s.manufacturerModel}</div>
                </td>
                <td className="px-3 py-2.5">
                  <div className="font-mono">{s.protocol}</div>
                  <div className="text-muted-foreground">{s.location} ({s.associatedAsset})</div>
                </td>
                <td className="px-3 py-2.5">
                  <span className="rounded bg-surface-soft px-1.5 py-0.5 font-semibold text-primary">{s.dataMode}</span>
                </td>
                <td className="px-3 py-2.5">
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 font-semibold",
                      s.calibration.status === "CALIBRATED"
                        ? "bg-surface-soft text-primary"
                        : s.calibration.status === "CALIBRATION OVERDUE"
                          ? "bg-destructive/10 text-destructive"
                          : "bg-muted text-muted-foreground",
                    )}
                  >
                    {s.calibration.status}
                  </span>
                  <div className="mt-1 text-muted-foreground">Cert: {s.calibration.certificateRef}</div>
                </td>
                <td className="px-3 py-2.5">{s.verificationStatus}</td>
                <td className="px-3 py-2.5">
                  <Button type="button" size="sm" variant="outline" onClick={() => openEditor(s)}>
                    <Wrench className="size-3" /> Edit
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
