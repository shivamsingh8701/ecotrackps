import { ExternalLink } from "lucide-react";
import {
  CATEGORY_LABELS,
  FACTOR_REGISTRY,
  SOURCES,
  WASTE_NOT_QUANTIFIED,
  type CalculationLine,
  type EmissionFactor,
} from "@/lib/carbon-calculator";

export const SCIENTIFIC_DISCLAIMER =
  "EcoTrack provides estimated carbon-footprint values based on published emission factors and user-provided activity data. Results depend on the selected source, assumptions, system boundaries and activity data. They should not be interpreted as direct measurements of an individual's actual greenhouse-gas emissions.";
export const FACTOR_VARIATION =
  "Emission factors may differ by vehicle type, electricity-generation mix, food supply chain and waste-treatment pathway.";

function Block({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-6 shadow-sm">
      <p className="text-xs font-semibold uppercase text-primary">{String(n).padStart(2, "0")}</p>
      <h3 className="mt-2 text-lg font-semibold">{title}</h3>
      <div className="mt-3 space-y-3 text-sm leading-6 text-muted-foreground">{children}</div>
    </section>
  );
}

const Mono = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-md bg-muted px-3 py-2 font-mono text-xs text-foreground sm:text-sm">{children}</p>
);

export function SourceLink({ factor }: { factor: EmissionFactor }) {
  const s = SOURCES[factor.source];
  return s.url ? (
    <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline">
      [{s.ref}] {s.short} <ExternalLink className="size-3" />
    </a>
  ) : (
    <span>[{s.ref}] {s.short}</span>
  );
}

export function FactorDetails({ factor }: { factor: EmissionFactor }) {
  return (
    <dl className="grid gap-x-4 gap-y-1.5 text-xs sm:grid-cols-[8rem_1fr]">
      <dt className="text-muted-foreground">Factor</dt>
      <dd className="font-medium">
        {factor.factor} {factor.unit}
        {factor.upliftFactor !== undefined && <span className="text-muted-foreground"> (uplift-adjusted: {factor.upliftFactor}, not used)</span>}
      </dd>
      <dt className="text-muted-foreground">Gas metric</dt>
      <dd>{factor.gasType === "CO2" ? "CO₂ only" : "CO₂e"}</dd>
      <dt className="text-muted-foreground">Source</dt>
      <dd><SourceLink factor={factor} /></dd>
      <dt className="text-muted-foreground">Year / version</dt>
      <dd>{factor.sourceYear}</dd>
      <dt className="text-muted-foreground">Page</dt>
      <dd>{factor.page}</dd>
      <dt className="text-muted-foreground">Geography</dt>
      <dd>{factor.geography}</dd>
      <dt className="text-muted-foreground">Boundary</dt>
      <dd>{factor.boundary}</dd>
      {factor.notes && (
        <>
          <dt className="text-muted-foreground">Notes</dt>
          <dd>{factor.notes}</dd>
        </>
      )}
    </dl>
  );
}

export function VerificationTable({ lines }: { lines: CalculationLine[] }) {
  if (!lines.length) return <p className="text-sm text-muted-foreground">No activity entered.</p>;
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full min-w-[720px] text-left text-xs">
        <caption className="sr-only">Calculation verification for each activity</caption>
        <thead className="bg-muted text-muted-foreground">
          <tr>
            {["Category", "Input", "Activity data", "Emission factor", "Formula", "Result", "Source"].map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i} className="border-t border-border align-top">
              <td className="px-3 py-2">{CATEGORY_LABELS[l.category]}<div className="text-muted-foreground">{l.label}</div></td>
              <td className="px-3 py-2">{l.input}</td>
              <td className="px-3 py-2">{Number(l.activity.toFixed(4))} {l.activityUnit}</td>
              <td className="px-3 py-2">{l.factor ? `${l.factor.factor} ${l.factor.unit}` : "—"}</td>
              <td className="px-3 py-2 font-mono">{l.formula}{l.note && <div className="mt-1 font-sans text-muted-foreground">{l.note}</div>}</td>
              <td className="px-3 py-2 font-medium">{l.result === null ? "Not quantified" : `${Number(l.result.toFixed(4))} ${l.gasType === "CO2" ? "kgCO₂" : "kgCO₂e"}`}</td>
              <td className="px-3 py-2">{l.factor ? <SourceLink factor={l.factor} /> : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Methodology() {
  return (
    <section id="methodology" className="scroll-mt-20 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase text-primary">Transparent by default</p>
          <h2 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">Methodology</h2>
          <p className="mt-3 leading-7 text-muted-foreground">Every factor below is source-traceable. Units and gas metrics are kept exactly as reported by each source.</p>
        </div>

        <div className="mt-9 grid gap-5 lg:grid-cols-2">
          <Block n={1} title="Calculation framework">
            <Mono>Emissions = Activity data × Emission factor</Mono>
            <Mono>E_total = E_transport + E_electricity + E_food + E_waste</Mono>
            <p>Activity-based model following GHG Protocol GPC, Equation 5.1 [1]. Results are labelled “Estimated carbon footprint”.</p>
          </Block>
          <Block n={2} title="Electricity">
            <Mono>Electricity (kWh) × 0.675 kgCO₂/kWh</Mono>
            <Mono>0.675 tCO₂/MWh = 0.675 kgCO₂/kWh</Mono>
            <p>CEA weighted-average grid factor for FY 2025–26, Version 22.0, August 2026 [2]. It is a CO₂ factor, not CO₂e.</p>
            <Mono>Appliance: Energy (kWh) = Power (W) × Hours ÷ 1000</Mono>
          </Block>
          <Block n={3} title="Transportation">
            <Mono>Distance (km) × Vehicle factor (kgCO₂/km)</Mono>
            <p>Vehicle-specific tailpipe CO₂ factors from India Specific Road Transport Emission Factors, v1.0, 2015 [3]. Factors are chosen per vehicle category — never averaged into one “car factor”. Uplift-adjusted values are stored separately and not used by default.</p>
            <Mono>Bus: Passenger-km × 0.015161 kgCO₂/passenger-km</Mono>
            <p>The bus factor is per passenger-km (your share as one passenger), not per vehicle-km. The source notes it does not apply to BRTS or intercity transport, so those are not supported.</p>
          </Block>
          <Block n={4} title="Food">
            <Mono>Quantity (kg) × Food factor (kgCO₂e/kg)</Mono>
            <p>The food factors are based on a peer-reviewed study of Indian food items. The study considered production, processing, transportation and preparation, while household purchasing/storage and some losses were outside its boundary [4].</p>
            <p>Quantities are entered in grams and converted to kg. These are source-specific lifecycle estimates from the cited study, not current universal Indian food factors.</p>
          </Block>
          <Block n={5} title="Waste">
            <p>Waste is entered as mass plus treatment pathway (landfill, recycling, composting, other).</p>
            <p>{WASTE_NOT_QUANTIFIED} No waste factor is included yet, so waste is reported but not added to totals.</p>
          </Block>
          <Block n={6} title="CO₂ vs CO₂e">
            <p><strong className="text-foreground">CO₂</strong> counts carbon dioxide only. <strong className="text-foreground">CO₂e</strong> expresses several greenhouse gases as a CO₂-equivalent.</p>
            <p>Electricity and transport factors are CO₂; food factors are CO₂e. EcoTrack does not convert CO₂ into CO₂e. Category totals are reported separately because their source boundaries and gas metrics differ; the combined figure is an indicative arithmetic sum only.</p>
          </Block>
          <Block n={7} title="System boundary">
            <p>Electricity: grid generation CO₂. Transport: tailpipe combustion CO₂. Food: production to preparation (study boundary). Waste: not yet quantified.</p>
            <p>Daily values are multiplied by 7 and 30 for weekly and monthly projections.</p>
          </Block>
          <Block n={8} title="Data sources">
            <ol className="space-y-3">
              {Object.values(SOURCES).map((s) => (
                <li key={s.id}>
                  <span className="font-medium text-foreground">[{s.ref}]</span> {s.citation} <span className="block text-xs">{s.location}</span>
                  {s.url && <a className="inline-flex items-center gap-1 text-xs text-primary hover:underline" href={s.url} target="_blank" rel="noreferrer">View source <ExternalLink className="size-3" /></a>}
                </li>
              ))}
            </ol>
          </Block>
          <div className="lg:col-span-2">
            <Block n={9} title="Limitations">
              <p>{SCIENTIFIC_DISCLAIMER}</p>
              <p>{FACTOR_VARIATION}</p>
              <p>What-If results are calculated scenarios under the selected assumptions, not measured reductions. No independent validation of EcoTrack's results has been performed.</p>
            </Block>
          </div>
        </div>

        <section className="mt-5 rounded-lg border border-border bg-card p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase text-primary">10</p>
          <h3 className="mt-2 text-lg font-semibold">Factor registry</h3>
          <p className="mt-2 text-sm text-muted-foreground">All {FACTOR_REGISTRY.length} active factors. Every calculation in the app reads from this list.</p>
          <div className="mt-4 overflow-x-auto rounded-md border border-border">
            <table className="w-full min-w-[820px] text-left text-xs">
              <caption className="sr-only">Emission factor registry</caption>
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  {["Factor", "Value", "Unit", "Status", "Uplift-adjusted", "Source", "Year", "Page", "Geography", "Boundary"].map((h) => (
                    <th key={h} scope="col" className="px-3 py-2 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {FACTOR_REGISTRY.map((f) => {
                  const status = SOURCES[f.source].verificationStatus;
                  return (
                    <tr key={f.id} className="border-t border-border align-top">
                      <td className="px-3 py-2 font-medium">{f.label}</td>
                      <td className="px-3 py-2">{f.factor}</td>
                      <td className="px-3 py-2">{f.unit}</td>
                      <td className="px-3 py-2">
                        <span className={status === "VERIFIED" ? "rounded bg-surface-soft px-1.5 py-0.5 font-semibold text-primary" : "rounded bg-accent px-1.5 py-0.5 font-semibold text-accent-foreground"}>
                          {status}
                        </span>
                      </td>
                      <td className="px-3 py-2">{f.upliftFactor ?? "—"}</td>
                      <td className="px-3 py-2"><SourceLink factor={f} /></td>
                      <td className="px-3 py-2">{f.sourceYear}</td>
                      <td className="px-3 py-2">{f.page}</td>
                      <td className="px-3 py-2">{f.geography}</td>
                      <td className="px-3 py-2 text-muted-foreground">{f.boundary}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </section>
  );
}
