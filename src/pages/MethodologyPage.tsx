import { Methodology } from "@/components/eco/methodology";
import { SiteHeader } from "@/components/eco/site-header";

export default function MethodologyPage() {
  return (
    <main id="top" className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <Methodology />
    </main>
  );
}
