import { lazy, Suspense } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import HomePage from "@/pages/HomePage";
import { AchievementUnlockDialog } from "@/components/eco/achievement-unlock";

const MethodologyPage = lazy(() => import("@/pages/MethodologyPage"));
const ChallengesPage = lazy(() => import("@/pages/ChallengesPage"));
const TrackPage = lazy(() => import("@/pages/TrackPage"));
const IoTLabPage = lazy(() => import("@/pages/IoTLabPage"));
const IndustrialPage = lazy(() => import("@/pages/IndustrialPage"));
const ReportsPage = lazy(() => import("@/pages/ReportsPage"));
const CalibrationPage = lazy(() => import("@/pages/CalibrationPage"));

function PageFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center bg-background text-sm text-muted-foreground">
      Loading EcoTrack module…
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/methodology" element={<MethodologyPage />} />
          <Route path="/challenges" element={<ChallengesPage />} />
          <Route path="/track" element={<TrackPage />} />
          <Route path="/iot-lab" element={<IoTLabPage />} />
          <Route path="/industrial" element={<IndustrialPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/calibration" element={<CalibrationPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      <AchievementUnlockDialog />
    </BrowserRouter>
  );
}

export default App;
