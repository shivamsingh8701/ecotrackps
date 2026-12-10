import { ShieldAlert, ShieldCheck, Wrench } from "lucide-react";
import type { IndustrialFactoryState } from "@/lib/industrial-simulation";

export function IndustrialComplianceSafety({ state }: { state: IndustrialFactoryState }) {
  return (
    <div className="space-y-6">
      {/* Safety & Hardware Readiness */}
      <section className="rounded-lg border border-primary/30 bg-surface-soft p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 size-6 shrink-0 text-primary" />
          <div>
            <h2 className="text-lg font-semibold">Safety, Regulatory Compliance &amp; Physical Hardware Readiness</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              This simulation environment is strictly for educational demonstration, architecture validation, and software testing. It must{" "}
              <strong className="text-foreground">never</strong> be presented as certified industrial regulatory monitoring equipment.
            </p>
            <ul className="mt-4 grid gap-2 text-xs leading-5 text-muted-foreground sm:grid-cols-2">
              <li className="rounded border border-border bg-card p-3">
                <strong className="text-foreground">No consumer microcontrollers on live stacks:</strong> Never install consumer electronics or an unprotected ESP32 directly onto a live industrial chimney or high-temperature flue duct.
              </li>
              <li className="rounded border border-border bg-card p-3">
                <strong className="text-foreground">Certified CEMS &amp; CPCB/SPCB compliance:</strong> Real industrial plants must deploy certified Continuous Emission Monitoring Systems (CEMS) compliant with Central Pollution Control Board (CPCB) &amp; State Pollution Control Board (SPCB) standards.
              </li>
              <li className="rounded border border-border bg-card p-3">
                <strong className="text-foreground">Electrical isolation &amp; hazardous enclosures:</strong> Physical field gateways require industrial 4–20 mA / RS-485 isolation, surge protection, IP65/IP67 enclosures, and qualified commissioning engineers.
              </li>
              <li className="rounded border border-border bg-card p-3">
                <strong className="text-foreground">Data integrity &amp; missing readings:</strong> Estimated and simulated values are never labeled as verified regulatory measurements. Disconnected sensors are explicitly marked UNAVAILABLE.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Central Gateway Architecture */}
      <section className="rounded-lg border border-border bg-card p-6 shadow-sm">
        <h3 className="flex items-center gap-2 text-base font-semibold">
          <ShieldCheck className="size-4 text-primary" /> Industrial Data Integration &amp; Gateway Architecture
        </h3>
        <p className="mt-2 font-mono text-xs text-primary">
          Field Sensors (4–20 mA / RS-485) → Industrial Gateway (MQTT / HTTP REST / Modbus TCP) → Validation → Industrial DB → Carbon &amp; Mass Engine → Unified Dashboard
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded border border-border bg-background p-3">
            <p className="font-semibold">Supported Data Sources</p>
            <p className="mt-1 text-muted-foreground">SIMULATED (active), PHYSICAL (gateway-ready), and MANUAL entries stored with source tags and organization scope separation.</p>
          </div>
          <div className="rounded border border-border bg-background p-3">
            <p className="font-semibold">Future Protocol Adapters</p>
            <p className="mt-1 text-muted-foreground">Schema includes protocol (`MQTT`, `HTTP_REST`, `MODBUS_TCP`), `factoryId`, `productionUnitId`, `machineId`, `sensorStatus`, and `calibrationStatus`.</p>
          </div>
          <div className="rounded border border-border bg-background p-3">
            <p className="font-semibold">GHG vs Pollutant Accounting</p>
            <p className="mt-1 text-muted-foreground">CO₂e uses IPCC 2006 / CEA factors &amp; AR6 GWP100. PM2.5, PM10, NOx, SO₂, and CO are tracked separately and never arbitrarily converted to CO₂e.</p>
          </div>
        </div>
      </section>

      {/* Calibration & Maintenance Register */}
      <section className="rounded-lg border border-border bg-card p-6 shadow-sm">
        <h3 className="flex items-center gap-2 text-base font-semibold">
          <Wrench className="size-4 text-primary" /> Sensor Calibration &amp; Maintenance Log (Simulated)
        </h3>
        <div className="mt-4 overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-muted text-muted-foreground">
              <tr>
                {["Sensor ID", "Component", "Hardware Spec", "Status", "Calibration", "Last Calibrated"].map((h) => (
                  <th key={h} className="px-3 py-2 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.values(state.cemsSensors).map((s) => (
                <tr key={s.id} className="border-t border-border">
                  <td className="px-3 py-2 font-mono">{s.id}</td>
                  <td className="px-3 py-2 font-medium">{s.name}</td>
                  <td className="px-3 py-2 text-muted-foreground">{s.hardwareSpec}</td>
                  <td className="px-3 py-2">{s.status}</td>
                  <td className="px-3 py-2">{s.calibration}</td>
                  <td className="px-3 py-2">{s.lastCalibrated}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
