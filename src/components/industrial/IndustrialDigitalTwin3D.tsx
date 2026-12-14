import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Box, Eye, Layers, Network, RotateCcw, Tag, Wind } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useSensorRegistry } from "@/lib/sensor-registry";
import type { AirZoneId, IndustrialFactoryState, IndustrialMetricsSummary } from "@/lib/industrial-simulation";
import { cn } from "@/lib/utils";

type SelectionTarget =
  | { kind: "machine"; id: string }
  | { kind: "sensor"; id: string }
  | { kind: "zone"; id: AirZoneId }
  | null;

type SceneNodeMeta = {
  kind: "machine" | "sensor" | "zone";
  id: string;
  label: string;
};

function checkWebGLAvailable(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(window.WebGLRenderingContext && (canvas.getContext("webgl") || canvas.getContext("webgl2")));
  } catch {
    return false;
  }
}

export function IndustrialDigitalTwin3D({
  state,
  metrics,
}: {
  state: IndustrialFactoryState;
  metrics: IndustrialMetricsSummary;
}) {
  const [viewMode, setViewMode] = useState<"3d" | "2d">(() => (checkWebGLAvailable() ? "3d" : "2d"));
  const [showLabels, setShowLabels] = useState(true);
  const [showConnections, setShowConnections] = useState(true);
  const [exploded, setExploded] = useState(false);
  const [focusZone, setFocusZone] = useState<AirZoneId | "all">("all");
  const [selection, setSelection] = useState<SelectionTarget>({ kind: "machine", id: "MCH-BOIL-01" });

  const containerRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const connectionsGroupRef = useRef<THREE.Group | null>(null);
  const explodableRefs = useRef<{ obj: THREE.Object3D; base: THREE.Vector3; offset: THREE.Vector3 }[]>([]);
  const zoneOverlaysRef = useRef<Map<AirZoneId, THREE.Mesh>>(new Map());
  const plumeGroupRef = useRef<THREE.Group | null>(null);

  const registry = useSensorRegistry();

  // Live sensor readout resolver (strictly connected to real dashboard state — never fabricated).
  const getLiveSensorReadout = (sensorId: string): { value: string; status: string } => {
    const c = metrics.cems;
    if (sensorId === "CEMS-PRB-01") return { value: "Sampling Probe Active", status: state.cemsSensors.probe.status };
    if (sensorId === "CEMS-NDIR-CO2") return { value: c.co2Pct !== null ? `${c.co2Pct.toFixed(2)} %` : "UNAVAILABLE", status: state.cemsSensors.co2.status };
    if (sensorId === "CEMS-EC-CO") return { value: c.coPpm !== null ? `${c.coPpm.toFixed(1)} ppm` : "UNAVAILABLE", status: state.cemsSensors.co.status };
    if (sensorId === "CEMS-EC-NOX") return { value: c.noxPpm !== null ? `${c.noxPpm.toFixed(1)} ppm` : "UNAVAILABLE", status: state.cemsSensors.nox.status };
    if (sensorId === "CEMS-EC-SO2") return { value: c.so2Ppm !== null ? `${c.so2Ppm.toFixed(1)} ppm` : "UNAVAILABLE", status: state.cemsSensors.so2.status };
    if (sensorId === "CEMS-OPT-PM") return { value: c.pm25UgM3 !== null ? `${c.pm25UgM3.toFixed(1)} µg/m³` : "UNAVAILABLE", status: state.cemsSensors.pm.status };
    if (sensorId === "CEMS-RTD-T") return { value: c.temperatureC !== null ? `${c.temperatureC.toFixed(1)} °C` : "UNAVAILABLE", status: state.cemsSensors.temp.status };
    if (sensorId === "CEMS-PITOT-F") return { value: c.actualFlowM3PerHr !== null ? `${c.actualFlowM3PerHr.toFixed(0)} m³/h` : "UNAVAILABLE", status: state.cemsSensors.flow.status };
    if (sensorId === "CEMS-PT-ABS") return { value: c.pressureKpa !== null ? `${c.pressureKpa} kPa` : "UNAVAILABLE", status: state.pressureSensorOnline ? "ONLINE" : "DISCONNECTED" };
    if (sensorId === "CEMS-H2O-M") return { value: c.moistureFraction !== null ? `${(c.moistureFraction * 100).toFixed(0)}%` : "UNAVAILABLE", status: state.moistureSensorOnline ? "ONLINE" : "DISCONNECTED" };
    if (sensorId === "CEMS-O2-ANL") return { value: c.o2MeasuredPct !== null ? `${c.o2MeasuredPct.toFixed(1)}%` : "UNAVAILABLE", status: state.o2SensorOnline ? "ONLINE" : "DISCONNECTED" };
    if (sensorId === "IND-3PH-MTR-01") return { value: `${metrics.totalActivePowerKw.toFixed(1)} kW (${metrics.threePhaseCurrentA.toFixed(1)} A)`, status: "ONLINE" };
    return { value: "Configured node", status: "SIMULATED" };
  };

  // Build Three.js scene once when in 3D mode
  useEffect(() => {
    if (viewMode !== "3d" || !containerRef.current) return;
    const container = containerRef.current;
    const width = Math.max(320, container.clientWidth);
    const height = 460;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f3f8f4");

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 200);
    camera.position.set(16, 13, 18);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 7;
    controls.maxDistance = 38;
    controlsRef.current = controls;

    // Lighting tailored for clean laptops
    const ambient = new THREE.AmbientLight("#ffffff", 0.78);
    scene.add(ambient);
    const dir = new THREE.DirectionalLight("#fffdf5", 0.95);
    dir.position.set(14, 20, 12);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    scene.add(dir);

    // 1 & 2. Production Floor & Factory Building Shell
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 24),
      new THREE.MeshStandardMaterial({ color: "#e8efe9", roughness: 0.9 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const grid = new THREE.GridHelper(32, 16, "#b7cbbd", "#d4e2d7");
    grid.position.y = 0.01;
    scene.add(grid);

    const floorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(22, 0.25, 14),
      new THREE.MeshStandardMaterial({ color: "#f9fbf9", roughness: 0.85 }),
    );
    floorSlab.position.set(0, 0.125, 0);
    floorSlab.receiveShadow = true;
    scene.add(floorSlab);

    const buildingWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(22, 5.5, 14)),
      new THREE.LineBasicMaterial({ color: "#2d6a4f", transparent: true, opacity: 0.45 }),
    );
    buildingWire.position.set(0, 2.9, 0);
    scene.add(buildingWire);

    const interactiveMeshes: THREE.Object3D[] = [];
    const registerInteractive = (mesh: THREE.Object3D, meta: SceneNodeMeta) => {
      mesh.userData["meta"] = meta;
      interactiveMeshes.push(mesh);
    };

    const explodables: { obj: THREE.Object3D; base: THREE.Vector3; offset: THREE.Vector3 }[] = [];
    const addExplodable = (obj: THREE.Object3D, offset: THREE.Vector3) => {
      explodables.push({ obj, base: obj.position.clone(), offset });
    };

    // 4. Boiler / Burner (MCH-BOIL-01)
    const boiler = new THREE.Group();
    boiler.position.set(-6.5, 1.3, -2.5);
    const boilerBody = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 2.4, 20),
      new THREE.MeshStandardMaterial({ color: "#1b4332", metalness: 0.25, roughness: 0.5 }),
    );
    boilerBody.castShadow = true;
    boiler.add(boilerBody);
    registerInteractive(boilerBody, { kind: "machine", id: "MCH-BOIL-01", label: "Steam Boiler #1" });
    scene.add(boiler);
    addExplodable(boiler, new THREE.Vector3(-1.2, 0.8, -0.8));

    // 7. Diesel Generator (MCH-DG-01)
    const dg = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.5, 1.4),
      new THREE.MeshStandardMaterial({ color: "#3a5a40", roughness: 0.55 }),
    );
    dg.position.set(-6.2, 0.9, 2.6);
    dg.castShadow = true;
    registerInteractive(dg, { kind: "machine", id: "MCH-DG-01", label: "Diesel Generator #1" });
    scene.add(dg);
    addExplodable(dg, new THREE.Vector3(-1.2, 0.4, 0.9));

    // 5. CNC Machining Line (MCH-CNC-01)
    const cnc = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 1.9, 2.2),
      new THREE.MeshStandardMaterial({ color: "#52796f", roughness: 0.45 }),
    );
    cnc.position.set(1.5, 1.1, -2.4);
    cnc.castShadow = true;
    registerInteractive(cnc, { kind: "machine", id: "MCH-CNC-01", label: "CNC Machining Line #1" });
    scene.add(cnc);
    addExplodable(cnc, new THREE.Vector3(0.4, 0.9, -0.7));

    // 6. Rotary Air Compressor (MCH-CMP-01)
    const comp = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.6, 1.6),
      new THREE.MeshStandardMaterial({ color: "#40916c", roughness: 0.5 }),
    );
    comp.position.set(1.8, 0.95, 2.4);
    comp.castShadow = true;
    registerInteractive(comp, { kind: "machine", id: "MCH-CMP-01", label: "Rotary Air Compressor #1" });
    scene.add(comp);
    addExplodable(comp, new THREE.Vector3(0.6, 0.5, 0.9));

    // 8. Electrical Distribution Panel (IND-3PH-MTR-01)
    const elecPanel = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 2.2, 0.7),
      new THREE.MeshStandardMaterial({ color: "#2b2d42", roughness: 0.4 }),
    );
    elecPanel.position.set(7.5, 1.25, -3.5);
    elecPanel.castShadow = true;
    registerInteractive(elecPanel, { kind: "sensor", id: "IND-3PH-MTR-01", label: "3-Phase Energy Meter" });
    scene.add(elecPanel);

    // 9. Fuel Storage & Flow Skid
    const fuelTank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 2.6, 16),
      new THREE.MeshStandardMaterial({ color: "#bc6c25", roughness: 0.55 }),
    );
    fuelTank.rotation.z = Math.PI / 2;
    fuelTank.position.set(-9.5, 1.1, 0.2);
    fuelTank.castShadow = true;
    scene.add(fuelTank);

    // 3. Industrial Chimney / Stack + Sampling Probe + Line + CEMS Cabinet
    const chimneyGroup = new THREE.Group();
    chimneyGroup.position.set(-9.2, 0, -4.6);

    const stack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.78, 9.2, 20),
      new THREE.MeshStandardMaterial({ color: "#ced4da", roughness: 0.6 }),
    );
    stack.position.y = 4.6;
    stack.castShadow = true;
    chimneyGroup.add(stack);

    const cemsCabinet = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.5, 0.8),
      new THREE.MeshStandardMaterial({ color: "#1b4332" }),
    );
    cemsCabinet.position.set(1.6, 0.85, 0);
    chimneyGroup.add(cemsCabinet);

    // Heated gas sampling line
    const sampleLine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 3.6, 8),
      new THREE.MeshStandardMaterial({ color: "#52b788" }),
    );
    sampleLine.position.set(1.0, 2.7, 0);
    sampleLine.rotation.z = 0.42;
    chimneyGroup.add(sampleLine);

    // Exhaust plume puffs
    const plume = new THREE.Group();
    plume.position.set(0, 9.6, 0);
    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.55 + i * 0.2, 12, 12),
        new THREE.MeshStandardMaterial({ color: "#adb5bd", transparent: true, opacity: 0.35 }),
      );
      puff.position.set(i * 0.7, i * 0.65, 0);
      plume.add(puff);
    }
    plumeGroupRef.current = plume;
    chimneyGroup.add(plume);
    scene.add(chimneyGroup);
    addExplodable(chimneyGroup, new THREE.Vector3(-1.3, 0.6, -1.2));

    // 11. Clickable Chimney Sensor Nodes
    const sensorCoords: { id: string; label: string; pos: [number, number, number]; color: string }[] = [
      { id: "CEMS-PRB-01", label: "Sampling Probe", pos: [-8.6, 4.2, -4.6], color: "#2d6a4f" },
      { id: "CEMS-NDIR-CO2", label: "NDIR CO₂", pos: [-7.6, 1.8, -4.2], color: "#40916c" },
      { id: "CEMS-EC-NOX", label: "NOx Analyzer", pos: [-7.6, 1.8, -4.7], color: "#52b788" },
      { id: "CEMS-EC-SO2", label: "SO₂ Analyzer", pos: [-7.6, 1.4, -4.7], color: "#74c69d" },
      { id: "CEMS-OPT-PM", label: "Optical PM", pos: [-8.6, 5.4, -4.6], color: "#e76f51" },
      { id: "CEMS-RTD-T", label: "Temp Sensor", pos: [-9.8, 3.8, -4.6], color: "#f4a261" },
      { id: "CEMS-PITOT-F", label: "Flow Sensor", pos: [-9.8, 5.2, -4.6], color: "#2a9d8f" },
    ];

    sensorCoords.forEach((sc) => {
      const node = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 14, 14),
        new THREE.MeshStandardMaterial({ color: sc.color }),
      );
      node.position.set(...sc.pos);
      registerInteractive(node, { kind: "sensor", id: sc.id, label: sc.label });
      scene.add(node);
    });

    // 12. IoT Gateway Tower & Network Links
    const gateway = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.8, 0.9),
      new THREE.MeshStandardMaterial({ color: "#14213d" }),
    );
    gateway.position.set(7.5, 1.05, 2.5);
    scene.add(gateway);

    const connGroup = new THREE.Group();
    const linkTargets = [
      boiler.position,
      dg.position,
      cnc.position,
      comp.position,
      elecPanel.position,
      new THREE.Vector3(-7.6, 1.5, -4.6),
    ];
    linkTargets.forEach((pt) => {
      const geom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(pt.x, 1.3, pt.z),
        new THREE.Vector3(gateway.position.x, 1.5, gateway.position.z),
      ]);
      connGroup.add(new THREE.Line(geom, new THREE.LineBasicMaterial({ color: "#2d6a4f", transparent: true, opacity: 0.65 })));
    });
    connectionsGroupRef.current = connGroup;
    scene.add(connGroup);

    // 10. Air Quality Monitoring Zone Overlays
    const zoneSpecs: { id: AirZoneId; label: string; pos: [number, number, number]; size: [number, number] }[] = [
      { id: "boiler_room", label: "Boiler Room Zone", pos: [-6.5, 0.28, -2.5], size: [5.5, 4.5] },
      { id: "production_area", label: "Production Area Zone", pos: [1.5, 0.28, -2.2], size: [6.2, 5.2] },
      { id: "factory_floor", label: "Factory Floor Zone", pos: [1.5, 0.28, 2.6], size: [6.2, 4.6] },
      { id: "near_exhaust", label: "Near Exhaust Zone", pos: [-8.8, 0.28, -4.5], size: [4.2, 4.0] },
    ];
    const overlayMap = new Map<AirZoneId, THREE.Mesh>();
    zoneSpecs.forEach((zs) => {
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(zs.size[0], zs.size[1]),
        new THREE.MeshBasicMaterial({ color: "#52b788", transparent: true, opacity: 0.18, side: THREE.DoubleSide }),
      );
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(...zs.pos);
      registerInteractive(plane, { kind: "zone", id: zs.id, label: zs.label });
      scene.add(plane);
      overlayMap.set(zs.id, plane);
    });
    zoneOverlaysRef.current = overlayMap;
    explodableRefs.current = explodables;

    // Raycast click handler
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0) {
        const meta = hits[0]!.object.userData["meta"] as SceneNodeMeta | undefined;
        if (meta) setSelection({ kind: meta.kind, id: meta.id } as SelectionTarget);
      }
    };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth);
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };
    window.addEventListener("resize", onResize);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      if (plumeGroupRef.current) {
        const t = Date.now() * 0.0012;
        plumeGroupRef.current.children.forEach((child, i) => {
          child.position.y = ((t + i * 0.4) % 1.8);
        });
      }
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      controls.dispose();
      renderer.dispose();
    };
  }, [viewMode]);

  // Synchronize live props -> 3D scene without rebuilding WebGL context
  useEffect(() => {
    if (connectionsGroupRef.current) {
      connectionsGroupRef.current.visible = showConnections;
    }
    explodableRefs.current.forEach(({ obj, base, offset }) => {
      obj.position.copy(exploded ? base.clone().add(offset) : base);
    });
    zoneOverlaysRef.current.forEach((mesh, zId) => {
      const reading = metrics.airReadings.find((r) => r.zoneId === zId);
      const mat = mesh.material as THREE.MeshBasicMaterial;
      const dimmed = focusZone !== "all" && focusZone !== zId;
      if (!reading || reading.status !== "ONLINE") {
        mat.color.set("#9ca3af");
      } else if (reading.alerts.length > 0) {
        mat.color.set("#dc2626");
      } else {
        mat.color.set("#40916c");
      }
      mat.opacity = dimmed ? 0.05 : 0.25;
    });
    if (plumeGroupRef.current) {
      plumeGroupRef.current.visible = state.simStatus !== "STOPPED";
    }
  }, [showConnections, exploded, focusZone, metrics.airReadings, state.simStatus]);

  const resetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(16, 13, 18);
      controlsRef.current.target.set(0, 1.5, 0);
      controlsRef.current.update();
    }
  };

  const selectedMachine = useMemo(() => {
    if (selection?.kind !== "machine") return null;
    const idx = state.machines.findIndex((m) => m.id === selection.id);
    if (idx < 0) return null;
    return { m: state.machines[idx]!, t: metrics.machineTelemetry[idx]! };
  }, [selection, state.machines, metrics.machineTelemetry]);

  const selectedSensor = useMemo(() => {
    if (selection?.kind !== "sensor") return null;
    const reg = registry.find((s) => s.sensorId === selection.id);
    const live = getLiveSensorReadout(selection.id);
    return { reg, live, id: selection.id };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection, registry, metrics, state]);

  const selectedZone = useMemo(() => {
    if (selection?.kind !== "zone") return null;
    return metrics.airReadings.find((r) => r.zoneId === selection.id) ?? null;
  }, [selection, metrics.airReadings]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <Button type="button" size="sm" variant={viewMode === "3d" ? "default" : "outline"} onClick={() => setViewMode(viewMode === "3d" ? "2d" : "3d")}>
            <Box className="size-3.5" /> {viewMode === "3d" ? "Switch to 2D Schematic" : "Switch to 3D Twin"}
          </Button>
          <label className="flex items-center gap-1.5 font-medium">
            <Switch checked={showLabels} onCheckedChange={setShowLabels} /> <Tag className="size-3.5" /> Labels
          </label>
          <label className="flex items-center gap-1.5 font-medium">
            <Switch checked={showConnections} onCheckedChange={setShowConnections} /> <Network className="size-3.5" /> Sensor Links
          </label>
          <label className="flex items-center gap-1.5 font-medium">
            <Switch checked={exploded} onCheckedChange={setExploded} /> <Layers className="size-3.5" /> Exploded View
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Button type="button" size="sm" variant="outline" onClick={() => setFocusZone(focusZone === "all" ? "boiler_room" : "all")}>
            <Wind className="size-3.5" /> Zone Overlay: {focusZone === "all" ? "All" : focusZone}
          </Button>
          {viewMode === "3d" && (
            <Button type="button" size="sm" variant="outline" onClick={resetCamera}>
              <RotateCcw className="size-3.5" /> Reset Camera
            </Button>
          )}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.35fr_.65fr]">
        {/* Viewport: 3D WebGL Canvas OR 2D Interactive Fallback */}
        <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
          {viewMode === "3d" ? (
            <div className="relative">
              <div ref={containerRef} className="h-[460px] w-full cursor-grab active:cursor-grabbing" />
              {showLabels && (
                <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5 text-[10px]">
                  <span className="rounded bg-card/90 px-2 py-1 font-semibold shadow-sm">Drag: Rotate · Scroll: Zoom · Right-Drag: Pan</span>
                  <span className="rounded bg-card/90 px-2 py-1 font-semibold text-primary shadow-sm">Click any 3D machine, sensor, or zone</span>
                </div>
              )}
            </div>
          ) : (
            <div className="p-5">
              <p className="text-xs font-semibold uppercase text-primary">2D Plant Layout Schematic (Fallback / Low-Power View)</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {state.machines.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelection({ kind: "machine", id: m.id })}
                    className={cn(
                      "cursor-pointer rounded-md border p-3 text-left text-xs",
                      selection?.id === m.id ? "border-primary bg-surface-soft" : "border-border bg-background",
                    )}
                  >
                    <p className="font-semibold">{m.name}</p>
                    <p className="mt-0.5 text-muted-foreground">{m.id} · {m.running ? "RUNNING" : "STOPPED"} · {m.loadPct}% load</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quick-Select Strip for easy access on mobile or keyboard */}
          <div className="flex flex-wrap gap-1.5 border-t border-border bg-background px-4 py-3 text-xs">
            <span className="mr-1 self-center font-semibold text-muted-foreground">Quick Inspect:</span>
            {state.machines.map((m) => (
              <Button key={m.id} type="button" size="sm" variant={selection?.id === m.id ? "default" : "outline"} onClick={() => setSelection({ kind: "machine", id: m.id })}>
                {m.name.split(" ")[0]}
              </Button>
            ))}
            <Button type="button" size="sm" variant={selection?.id === "CEMS-EC-NOX" ? "default" : "outline"} onClick={() => setSelection({ kind: "sensor", id: "CEMS-EC-NOX" })}>
              CEMS NOx
            </Button>
            <Button type="button" size="sm" variant={selection?.id === "CEMS-OPT-PM" ? "default" : "outline"} onClick={() => setSelection({ kind: "sensor", id: "CEMS-OPT-PM" })}>
              CEMS PM
            </Button>
            <Button type="button" size="sm" variant={selection?.id === "boiler_room" ? "default" : "outline"} onClick={() => setSelection({ kind: "zone", id: "boiler_room" })}>
              Boiler Zone
            </Button>
          </div>
        </section>

        {/* Live Telemetry Inspector */}
        <aside className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-primary">
            <Eye className="size-3.5" /> Digital Twin Inspector (SIMULATED)
          </p>

          {selectedMachine && (
            <div className="mt-3 space-y-3 text-xs">
              <h3 className="text-base font-semibold">{selectedMachine.m.name}</h3>
              <p className="font-mono text-muted-foreground">{selectedMachine.m.id} · {selectedMachine.m.productionUnitId}</p>
              <dl className="grid grid-cols-2 gap-2.5">
                <Cell label="Status" value={selectedMachine.m.running ? "RUNNING" : "STOPPED"} />
                <Cell label="Runtime" value={`${selectedMachine.m.operatingHoursPerDay} h/day`} />
                <Cell label="Energy" value={selectedMachine.t.dailyKwh !== null ? `${selectedMachine.t.dailyKwh.toFixed(1)} kWh/d` : "UNAVAILABLE"} />
                <Cell label="Fuel" value={selectedMachine.m.fuelType === "none" ? "Electric only" : `${selectedMachine.t.dailyFuel.toFixed(1)} units/d`} />
                <Cell label="Output" value={`${selectedMachine.t.dailyOutput.toFixed(0)} ${selectedMachine.m.outputUnit}/d`} />
                <Cell label="CO₂e Est." value={`${selectedMachine.t.totalCo2eDaily.toFixed(1)} kgCO₂e/d`} />
              </dl>
              <p className="text-muted-foreground">
                Data Quality: {selectedMachine.m.energySensorStatus === "ONLINE" ? "VALID (SIMULATED)" : "SENSOR DISCONNECTED — Electricity excluded"}
              </p>
            </div>
          )}

          {selectedSensor && (
            <div className="mt-3 space-y-3 text-xs">
              <h3 className="text-base font-semibold">{selectedSensor.reg?.sensorName ?? selectedSensor.id}</h3>
              <p className="font-mono text-muted-foreground">{selectedSensor.id}</p>
              <dl className="grid gap-2">
                <Cell label="Live Reading" value={selectedSensor.live.value} />
                <Cell label="Parameter & Unit" value={`${selectedSensor.reg?.parameterMeasured ?? "—"} (${selectedSensor.reg?.unit ?? "—"})`} />
                <Cell label="Data Mode & Status" value={`${selectedSensor.reg?.dataMode ?? "SIMULATED"} · ${selectedSensor.live.status}`} />
                <Cell label="Calibration" value={selectedSensor.reg?.calibration.status ?? "NOT CONFIGURED"} />
                <Cell label="Verification" value={selectedSensor.reg?.verificationStatus ?? "NOT VERIFIED"} />
              </dl>
            </div>
          )}

          {selectedZone && (
            <div className="mt-3 space-y-3 text-xs">
              <h3 className="text-base font-semibold">{selectedZone.label}</h3>
              <p className="font-mono text-muted-foreground">{selectedZone.sensorId} · Ambient IAQ (not stack CEMS)</p>
              <dl className="grid grid-cols-2 gap-2.5">
                <Cell label="PM2.5" value={selectedZone.pm25 !== null ? `${selectedZone.pm25.toFixed(1)} µg/m³` : "UNAVAILABLE"} />
                <Cell label="PM10" value={selectedZone.pm10 !== null ? `${selectedZone.pm10.toFixed(1)} µg/m³` : "UNAVAILABLE"} />
                <Cell label="CO" value={selectedZone.coPpm !== null ? `${selectedZone.coPpm.toFixed(2)} ppm` : "UNAVAILABLE"} />
                <Cell label="Alert State" value={selectedZone.alerts.length ? "THRESHOLD EXCEEDED" : "WITHIN ILLUSTRATIVE LIMIT"} />
              </dl>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  const err = value.includes("UNAVAILABLE") || value.includes("DISCONNECTED");
  return (
    <div className="rounded border border-border bg-background px-2.5 py-2">
      <span className="block text-[11px] text-muted-foreground">{label}</span>
      <span className={err ? "font-semibold text-destructive" : "font-semibold"}>{value}</span>
    </div>
  );
}
