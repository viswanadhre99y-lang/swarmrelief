"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  GeoJSONSource,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  DemandRuntime,
  Depot,
  ScenarioData,
  ScenarioNode,
  VehicleRuntime,
} from "@/types/scenario";

interface RegionalMapProps {
  scenario: ScenarioData;
  depots: Depot[];
  demandPoints: DemandRuntime[];
  vehicles: VehicleRuntime[];
}

function isWebGLSupported(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

/**
 * Generates crisp offscreen HUD icons for MapLibre symbol layers with zero external sprite fetches.
 */
function registerHudIcons(map: MapLibreMap) {
  const makeIcon = (
    name: string,
    size: number,
    draw: (ctx: CanvasRenderingContext2D, s: number) => void
  ) => {
    if (map.hasImage(name)) return;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    draw(ctx, size);
    const imgData = ctx.getImageData(0, 0, size, size);
    map.addImage(name, {
      width: size,
      height: size,
      data: imgData.data,
    });
  };

  // Depot: cyan/green diamond warehouse
  makeIcon("icon-depot", 32, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    ctx.moveTo(c, 3);
    ctx.lineTo(s - 3, c);
    ctx.lineTo(c, s - 3);
    ctx.lineTo(3, c);
    ctx.closePath();
    ctx.fillStyle = "rgba(0, 255, 157, 0.28)";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#00ff9d";
    ctx.stroke();
    ctx.fillStyle = "#c8f7ff";
    ctx.fillRect(c - 3, c - 3, 6, 6);
  });

  // Hospital: red circle + medical cross
  makeIcon("icon-hospital", 30, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    ctx.arc(c, c, c - 3, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 61, 61, 0.28)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ff3d3d";
    ctx.stroke();
    ctx.fillStyle = "#ff3d3d";
    ctx.fillRect(c - 2, c - 6, 4, 12);
    ctx.fillRect(c - 6, c - 2, 12, 4);
  });

  // Shelter: amber triangle
  makeIcon("icon-shelter", 30, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    ctx.moveTo(c, 4);
    ctx.lineTo(s - 4, s - 5);
    ctx.lineTo(4, s - 5);
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 179, 0, 0.25)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffb300";
    ctx.stroke();
  });

  // Village: cyan hex/circle
  makeIcon("icon-village", 28, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    ctx.arc(c, c, c - 5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(30, 167, 255, 0.28)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#1ea7ff";
    ctx.stroke();
  });

  // Served demand point: bright green check node
  makeIcon("icon-served", 28, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    ctx.arc(c, c, c - 4, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 255, 157, 0.25)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#00ff9d";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c - 5, c);
    ctx.lineTo(c - 1, c + 4);
    ctx.lineTo(c + 6, c - 4);
    ctx.strokeStyle = "#00ff9d";
    ctx.lineWidth = 2.2;
    ctx.stroke();
  });

  // Truck vehicle icon
  makeIcon("icon-truck", 28, (ctx, s) => {
    ctx.fillStyle = "#02060d";
    ctx.strokeStyle = "#00e5ff";
    ctx.lineWidth = 2;
    ctx.fillRect(4, 7, s - 8, s - 14);
    ctx.strokeRect(4, 7, s - 8, s - 14);
    ctx.fillStyle = "#00e5ff";
    ctx.fillRect(s - 10, 9, 4, s - 18);
  });

  // 4x4 vehicle icon
  makeIcon("icon-4x4", 28, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    ctx.arc(c, c, 9, 0, Math.PI * 2);
    ctx.fillStyle = "#02060d";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#00ff9d";
    ctx.stroke();
    ctx.fillStyle = "#00ff9d";
    ctx.fillRect(c - 3, c - 3, 6, 6);
  });

  // Boat vehicle icon
  makeIcon("icon-boat", 28, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    ctx.moveTo(c, 3);
    ctx.lineTo(s - 6, c + 2);
    ctx.lineTo(c + 4, s - 5);
    ctx.lineTo(c - 4, s - 5);
    ctx.lineTo(6, c + 2);
    ctx.closePath();
    ctx.fillStyle = "rgba(30, 167, 255, 0.35)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#1ea7ff";
    ctx.stroke();
  });
}

function buildRoadsGeoJSON(scenario: ScenarioData) {
  const nodeMap = new Map<string, ScenarioNode>(
    scenario.nodes.map((n) => [n.id, n])
  );
  return {
    type: "FeatureCollection" as const,
    features: scenario.edges
      .map((edge) => {
        const a = nodeMap.get(edge.from);
        const b = nodeMap.get(edge.to);
        if (!a || !b) return null;
        return {
          type: "Feature" as const,
          geometry: {
            type: "LineString" as const,
            coordinates: [
              [a.lng, a.lat],
              [b.lng, b.lat],
            ],
          },
          properties: {
            id: edge.id,
            name: edge.name,
            roadClass: edge.roadClass,
            floodProne: edge.floodProne,
            isBridge: edge.isBridgeOrUnderpass,
          },
        };
      })
      .filter((f): f is NonNullable<typeof f> => f !== null),
  };
}

function buildDepotsGeoJSON(depots: Depot[]) {
  return {
    type: "FeatureCollection" as const,
    features: depots.map((d) => ({
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [d.lng, d.lat] },
      properties: { id: d.id, name: d.name, icon: "icon-depot" },
    })),
  };
}

function buildDemandGeoJSON(demandPoints: DemandRuntime[]) {
  return {
    type: "FeatureCollection" as const,
    features: demandPoints.map((dp) => ({
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [dp.lng, dp.lat] },
      properties: {
        id: dp.id,
        name: dp.name,
        status: dp.status,
        icon:
          dp.status === "served"
            ? "icon-served"
            : dp.type === "hospital"
              ? "icon-hospital"
              : dp.type === "shelter"
                ? "icon-shelter"
                : "icon-village",
      },
    })),
  };
}

function buildRoutesGeoJSON(vehicles: VehicleRuntime[]) {
  return {
    type: "FeatureCollection" as const,
    features: vehicles
      .filter((v) => v.status === "en_route" && v.routeCoordinates.length >= 2)
      .map((v) => ({
        type: "Feature" as const,
        geometry: {
          type: "LineString" as const,
          coordinates: v.routeCoordinates,
        },
        properties: {
          id: v.id,
          callsign: v.callsign,
        },
      })),
  };
}

function buildVehiclesGeoJSON(vehicles: VehicleRuntime[]) {
  return {
    type: "FeatureCollection" as const,
    features: vehicles.map((v) => ({
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [v.lng, v.lat] },
      properties: {
        id: v.id,
        callsign: v.callsign,
        status: v.status,
        icon:
          v.type === "boat"
            ? "icon-boat"
            : v.type === "4x4"
              ? "icon-4x4"
              : "icon-truck",
      },
    })),
  };
}

function createLabelElement(
  text: string,
  color: string,
  border: string,
  offsetY = 18
): HTMLDivElement {
  const el = document.createElement("div");
  el.textContent = text;
  el.style.cssText = `
    transform: translateY(${offsetY}px);
    padding: 1px 5px;
    border-radius: 2px;
    background: rgba(2, 6, 13, 0.86);
    border: 1px solid ${border};
    color: ${color};
    font-family: monospace;
    font-size: 9.5px;
    font-weight: 700;
    letter-spacing: 0.04em;
    white-space: nowrap;
    pointer-events: none;
    box-shadow: 0 0 8px rgba(0, 0, 0, 0.65);
  `;
  return el;
}

export function RegionalMap({
  scenario,
  depots,
  demandPoints,
  vehicles,
}: RegionalMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const mapReadyRef = useRef(false);
  const staticMarkersRef = useRef<Marker[]>([]);
  const vehicleMarkersRef = useRef<globalThis.Map<string, Marker>>(new globalThis.Map());

  const [webglReady] = useState<boolean>(() => isWebGLSupported());
  const [tileMode, setTileMode] = useState<"CHECKING" | "OSM DARK" | "GRID FALLBACK">(
    "CHECKING"
  );

  const bridges = useMemo(() => {
    const nodeMap = new Map(scenario.nodes.map((n) => [n.id, n]));
    return scenario.edges
      .filter((e) => e.isBridgeOrUnderpass)
      .map((e) => {
        const a = nodeMap.get(e.from);
        const b = nodeMap.get(e.to);
        if (!a || !b) return null;
        return {
          id: e.id,
          name: e.name,
          lng: (a.lng + b.lng) / 2,
          lat: (a.lat + b.lat) / 2,
        };
      })
      .filter((b): b is NonNullable<typeof b> => b !== null);
  }, [scenario]);

  // Initialize MapLibre instance per scenario
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || !webglReady) return;

    setWorkerUrl("/maplibre-gl-worker.mjs");
    let cancelled = false;
    mapReadyRef.current = false;

    const map = new MapLibreMap({
      container,
      style: {
        version: 8,
        sources: {
          roads: {
            type: "geojson",
            data: buildRoadsGeoJSON(scenario),
          },
          routes: {
            type: "geojson",
            data: buildRoutesGeoJSON(vehicles),
          },
          depots: {
            type: "geojson",
            data: buildDepotsGeoJSON(depots),
          },
          demands: {
            type: "geojson",
            data: buildDemandGeoJSON(demandPoints),
          },
          vehicles: {
            type: "geojson",
            data: buildVehiclesGeoJSON(vehicles),
          },
        },
        layers: [
          {
            id: "hud-bg",
            type: "background",
            paint: { "background-color": "#020814" },
          },
          {
            id: "roads-dry",
            type: "line",
            source: "roads",
            filter: ["==", ["get", "floodProne"], false],
            paint: {
              "line-color": "#1ea7ff",
              "line-opacity": 0.34,
              "line-width": 1.6,
            },
          },
          {
            id: "roads-flood-prone",
            type: "line",
            source: "roads",
            filter: [
              "all",
              ["==", ["get", "floodProne"], true],
              ["==", ["get", "isBridge"], false],
            ],
            paint: {
              "line-color": "#ffb300",
              "line-opacity": 0.62,
              "line-width": 2,
              "line-dasharray": [2, 1.5],
            },
          },
          {
            id: "roads-bridges",
            type: "line",
            source: "roads",
            filter: ["==", ["get", "isBridge"], true],
            paint: {
              "line-color": "#ff3d3d",
              "line-opacity": 0.9,
              "line-width": 4.2,
            },
          },
          {
            id: "active-routes",
            type: "line",
            source: "routes",
            paint: {
              "line-color": "#00e5ff",
              "line-opacity": 0.85,
              "line-width": 2.6,
              "line-dasharray": [3, 2],
            },
          },
        ],
      },
      center: scenario.center,
      zoom: scenario.zoom,
      pitch: 24,
      bearing: 0,
      attributionControl: false,
    });

    map.addControl(
      new NavigationControl({ showCompass: true, showZoom: true }),
      "top-right"
    );

    mapRef.current = map;

    map.on("load", async () => {
      if (cancelled) return;
      registerHudIcons(map);

      map.addLayer({
        id: "depots-layer",
        type: "symbol",
        source: "depots",
        layout: {
          "icon-image": ["get", "icon"],
          "icon-size": 1,
          "icon-allow-overlap": true,
        },
      });

      map.addLayer({
        id: "demands-layer",
        type: "symbol",
        source: "demands",
        layout: {
          "icon-image": ["get", "icon"],
          "icon-size": 0.92,
          "icon-allow-overlap": true,
        },
      });

      map.addLayer({
        id: "vehicles-layer",
        type: "symbol",
        source: "vehicles",
        layout: {
          "icon-image": ["get", "icon"],
          "icon-size": 1,
          "icon-allow-overlap": true,
        },
      });

      mapReadyRef.current = true;

      // Static HUD labels for Depots, Bridges, and Demand Points
      const createdMarkers: Marker[] = [];

      for (const d of depots) {
        const el = createLabelElement(
          `DEPOT: ${d.area.toUpperCase()}`,
          "#00ff9d",
          "rgba(0, 255, 157, 0.55)",
          -20
        );
        createdMarkers.push(
          new Marker({ element: el, anchor: "center" })
            .setLngLat([d.lng, d.lat])
            .addTo(map)
        );
      }

      for (const b of bridges) {
        const el = createLabelElement(
          `BRIDGE: ${b.name.replace(" Bridge", "").toUpperCase()}`,
          "#ff3d3d",
          "rgba(255, 61, 61, 0.65)",
          0
        );
        createdMarkers.push(
          new Marker({ element: el, anchor: "center" })
            .setLngLat([b.lng, b.lat])
            .addTo(map)
        );
      }

      for (const dp of demandPoints) {
        const short = dp.name.split(" ").slice(0, 2).join(" ");
        const color =
          dp.type === "hospital"
            ? "#ff8080"
            : dp.type === "shelter"
              ? "#ffb300"
              : "#c8f7ff";
        const border =
          dp.type === "hospital"
            ? "rgba(255, 61, 61, 0.5)"
            : "rgba(0, 229, 255, 0.4)";
        const el = createLabelElement(short, color, border, 18);
        createdMarkers.push(
          new Marker({ element: el, anchor: "center" })
            .setLngLat([dp.lng, dp.lat])
            .addTo(map)
        );
      }

      staticMarkersRef.current = createdMarkers;

      // Moving vehicle callsign markers
      const vMap = new globalThis.Map<string, Marker>();
      for (const v of vehicles) {
        const el = createLabelElement(
          v.callsign,
          "#00e5ff",
          "rgba(0, 229, 255, 0.7)",
          -18
        );
        const marker = new Marker({ element: el, anchor: "center" })
          .setLngLat([v.lng, v.lat])
          .addTo(map);
        vMap.set(v.id, marker);
      }
      vehicleMarkersRef.current = vMap;

      // Gently probe OSM dark raster layer with clean fallback
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 2000);
        const res = await fetch("https://tile.openstreetmap.org/0/0/0.png", {
          signal: controller.signal,
          mode: "cors",
        });
        window.clearTimeout(timer);
        if (!res.ok || cancelled) {
          setTileMode("GRID FALLBACK");
          return;
        }
        if (!map.getSource("osm-dark")) {
          map.addSource("osm-dark", {
            type: "raster",
            tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
            tileSize: 256,
            attribution: "© OpenStreetMap",
          });
          map.addLayer(
            {
              id: "osm-dark-layer",
              type: "raster",
              source: "osm-dark",
              paint: {
                "raster-opacity": 0.3,
                "raster-saturation": -0.88,
                "raster-brightness-max": 0.38,
                "raster-contrast": 0.25,
                "raster-hue-rotate": 185,
              },
            },
            "roads-dry"
          );
          setTileMode("OSM DARK");
        }
      } catch {
        if (!cancelled) setTileMode("GRID FALLBACK");
      }
    });

    return () => {
      cancelled = true;
      mapReadyRef.current = false;
      staticMarkersRef.current.forEach((m) => m.remove());
      staticMarkersRef.current = [];
      vehicleMarkersRef.current.forEach((m) => m.remove());
      vehicleMarkersRef.current.clear();
      mapRef.current = null;
      map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglReady, scenario.id]);

  // Smoothly update live vehicle positions, routes, and demand point statuses
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;

    const vehiclesSrc = map.getSource("vehicles") as GeoJSONSource | undefined;
    if (vehiclesSrc) {
      vehiclesSrc.setData(buildVehiclesGeoJSON(vehicles));
    }

    const routesSrc = map.getSource("routes") as GeoJSONSource | undefined;
    if (routesSrc) {
      routesSrc.setData(buildRoutesGeoJSON(vehicles));
    }

    const demandsSrc = map.getSource("demands") as GeoJSONSource | undefined;
    if (demandsSrc) {
      demandsSrc.setData(buildDemandGeoJSON(demandPoints));
    }

    for (const v of vehicles) {
      const marker = vehicleMarkersRef.current.get(v.id);
      if (marker) {
        marker.setLngLat([v.lng, v.lat]);
      }
    }
  }, [vehicles, demandPoints]);

  if (!webglReady) {
    return (
      <div className="relative flex h-full min-h-[320px] w-full flex-col items-center justify-center bg-[#020814] p-6 text-center">
        <p className="font-mono text-xs tracking-widest text-[#00e5ff] uppercase">
          REGIONAL TACTICAL MAP — {scenario.name.toUpperCase()}
        </p>
        <p className="mt-2 font-mono text-xs text-[#c8f7ff]/75">
          {scenario.nodes.length} Nodes • {scenario.edges.length} Edges •{" "}
          {vehicles.length} Vehicles Active
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-[340px] w-full overflow-hidden rounded-[4px]">
      <div
        ref={mapContainerRef}
        className="h-full w-full"
        aria-label={`Regional tactical map for ${scenario.name}`}
      />

      {/* Top-Left Telemetry & Tile Status */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2">
        <span className="rounded-[2px] border border-[#00e5ff]/35 bg-[#02060d]/85 px-2.5 py-1 font-mono text-[11px] text-[#00e5ff]">
          {scenario.center[1].toFixed(4)}, {scenario.center[0].toFixed(4)}
        </span>
        <span
          className={`rounded-[2px] border px-2 py-1 font-mono text-[10px] tracking-wider ${
            tileMode === "GRID FALLBACK"
              ? "border-[#ffb300]/45 bg-[#02060d]/85 text-[#ffb300]"
              : "border-[#00ff9d]/40 bg-[#02060d]/85 text-[#00ff9d]"
          }`}
        >
          {tileMode === "CHECKING" ? "LINKING TILES..." : tileMode}
        </span>
        <span className="rounded-[2px] border border-[#00e5ff]/25 bg-[#02060d]/85 px-2 py-1 font-mono text-[10px] text-[#c8f7ff]/80">
          {scenario.nodes.length} NODES • {scenario.edges.length} EDGES
        </span>
      </div>

      {/* Bottom-Left Map Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden sm:flex flex-wrap items-center gap-3 rounded-[3px] border border-[#00e5ff]/25 bg-[#02060d]/85 px-2.5 py-1.5 font-mono text-[10px] text-[#c8f7ff]/85">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rotate-45 bg-[#00ff9d]" /> Depot (3)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#ff3d3d]" /> Hospital / Bridge
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#ffb300]" /> Shelter / Flood-Prone
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-3 bg-[#00e5ff]" /> Active Route
        </span>
      </div>
    </div>
  );
}
