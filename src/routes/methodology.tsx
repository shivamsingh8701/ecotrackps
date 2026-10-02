import { createFileRoute } from "@tanstack/react-router";

import { Methodology } from "@/components/eco/methodology";
import { SiteHeader } from "@/components/eco/site-header";

export const Route = createFileRoute("/methodology")({
  head: () => ({
    meta: [
      { title: "Methodology & Sources — EcoTrack" },
      {
        name: "description",
        content:
          "How EcoTrack estimates emissions: formulas, emission factors, assumptions, system boundaries, and references.",
      },
      { property: "og:title", content: "Methodology & Sources — EcoTrack" },
      {
        property: "og:description",
        content:
          "How EcoTrack estimates emissions: formulas, emission factors, assumptions, system boundaries, and references.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MethodologyPage,
});

function MethodologyPage() {
  return (
    <main id="top" className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <Methodology />
    </main>
  );
}
