/**
 * Active GPS Travel Tracking service (browser geolocation).
 * Replaceable later with a native background-GPS implementation exposing the same hook API.
 * Location is only collected between start() and stop().
 */
import { useCallback, useEffect, useRef, useState } from "react";

export const MAX_ACCURACY_M = 50;
export const MAX_JUMP_M = 200;

export type GpsPoint = { lat: number; lng: number; accuracy: number; timestamp: number };
export type GpsStatus = "ready" | "requesting" | "tracking" | "completed";
export type GpsErrorKind = "denied" | "unavailable" | "timeout" | "poor-accuracy" | "error";

export const GPS_ERROR_MESSAGES: Record<GpsErrorKind, string> = {
  denied: "Location permission is required for GPS travel tracking. Please allow location access and try again.",
  unavailable: "GPS location is currently unavailable. Please check your phone's location settings.",
  timeout: "GPS location is currently unavailable. Please check your phone's location settings.",
  "poor-accuracy": "GPS accuracy is currently low. Move to an open area and wait for a better signal.",
  error: "Unable to track your location. Please try again.",
};

/** Haversine distance in metres. */
export function haversineMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export type CompletedTrip = { distanceKm: number; durationSec: number; start: GpsPoint | null; end: GpsPoint | null };

export function useGpsTracker() {
  const [status, setStatus] = useState<GpsStatus>("ready");
  const [distanceM, setDistanceM] = useState(0);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<GpsErrorKind | null>(null);

  const watchId = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAt = useRef(0);
  const last = useRef<GpsPoint | null>(null);
  const first = useRef<GpsPoint | null>(null);
  const dist = useRef(0);

  const clear = useCallback(() => {
    if (watchId.current !== null && typeof navigator !== "undefined") navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  }, []);

  useEffect(() => clear, [clear]);

  const start = useCallback(() => {
    setError(null);
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setError("unavailable");
      return;
    }
    clear();
    dist.current = 0;
    last.current = null;
    first.current = null;
    setDistanceM(0);
    setAccuracy(null);
    setElapsed(0);
    setStatus("requesting");

    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        if (!timer.current) {
          startedAt.current = Date.now();
          timer.current = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt.current) / 1000)), 1000);
        }
        setStatus("tracking");
        const p: GpsPoint = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, timestamp: pos.timestamp };
        setAccuracy(p.accuracy);
        if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng) || !(p.accuracy <= MAX_ACCURACY_M)) {
          setError("poor-accuracy");
          return;
        }
        setError(null);
        if (!first.current) first.current = p;
        if (last.current) {
          const d = haversineMeters(last.current, p);
          if (!Number.isFinite(d) || d < 0) return;
          if (d > MAX_JUMP_M) {
            // Unrealistic jump: ignore, but re-anchor so a genuine new position isn't blocked forever.
            last.current = p;
            return;
          }
          dist.current += d;
          setDistanceM(dist.current);
        }
        last.current = p;
      },
      (err) => {
        const kind: GpsErrorKind = err.code === 1 ? "denied" : err.code === 2 ? "unavailable" : err.code === 3 ? "timeout" : "error";
        setError(kind);
        if (kind === "denied") {
          clear();
          setStatus("ready");
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    );
  }, [clear]);

  const stop = useCallback((): CompletedTrip => {
    clear();
    const durationSec = startedAt.current ? Math.floor((Date.now() - startedAt.current) / 1000) : 0;
    setStatus("completed");
    return { distanceKm: dist.current / 1000, durationSec, start: first.current, end: last.current };
  }, [clear]);

  const reset = useCallback(() => {
    clear();
    setStatus("ready");
    setDistanceM(0);
    setAccuracy(null);
    setElapsed(0);
    setError(null);
  }, [clear]);

  return { status, distanceKm: distanceM / 1000, accuracy, elapsed, error, start, stop, reset };
}
