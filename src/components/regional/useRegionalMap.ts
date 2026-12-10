"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GeoJSONSource, Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl } from "maplibre-gl";
import { DemandRuntime, Depot, ScenarioData, VehicleRuntime } from "@/types/scenario";
import {
  buildDemandGeoJSON, buildDepotsGeoJSON, buildFloodGeoJSON, buildRoadsGeoJSON,
  buildRoutesGeoJSON, buildVehiclesGeoJSON, isWebGLSupported,
} from "./mapData";
import { initializeMapLayers } from "./mapSetup";

export interface RegionalMapProps {
  scenario: ScenarioData;
  depots: Depot[];
  demandPoints: DemandRuntime[];
  vehicles: VehicleRuntime[];
  edgeRisks: Record<string, number>;
  simTimeMin: number;
}

export function useRegionalMap({ scenario, depots, demandPoints, vehicles, edgeRisks, simTimeMin }: RegionalMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const mapReadyRef = useRef(false);
  const staticMarkersRef = useRef<Marker[]>([]);
  const vehicleMarkersRef = useRef<globalThis.Map<string, Marker>>(
    new globalThis.Map()
  );

  const [webglReady] = useState<boolean>(() => isWebGLSupported());
  const [tileMode, setTileMode] = useState<
    "CHECKING" | "OSM DARK" | "DEGRADED MODE (GRID)"
  >("CHECKING");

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
  const floodData = useMemo(() => buildFloodGeoJSON(scenario, simTimeMin), [scenario, simTimeMin]);
  const roadsData = useMemo(() => buildRoadsGeoJSON(scenario, edgeRisks), [scenario, edgeRisks]);
  const depotsData = useMemo(() => buildDepotsGeoJSON(depots), [depots]);
  const demandsData = useMemo(() => buildDemandGeoJSON(demandPoints), [demandPoints]);
  const vehiclesData = useMemo(() => buildVehiclesGeoJSON(vehicles), [vehicles]);
  const routesData = useMemo(() => buildRoutesGeoJSON(vehicles), [vehicles]);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || !webglReady) return;

    const staticMarkers = staticMarkersRef.current;
    const vehicleMarkers = vehicleMarkersRef.current;
    let dashTimer: number | null = null;

    setWorkerUrl("/maplibre-gl-worker.mjs");
    let cancelled = false;
  
    mapReadyRef.current = false;

    const map = new MapLibreMap({
      container,
      style: {
        version: 8,
        sources: {
          flood: {
            type: "geojson",
            data: floodData,
          },
          roads: {
            type: "geojson",
            data: roadsData,
          },
          routes: {
            type: "geojson",
            data: routesData,
          },
          depots: {
            type: "geojson",
            data: depotsData,
          },
          demands: {
            type: "geojson",
            data: demandsData,
          },
          vehicles: {
            type: "geojson",
            data: vehiclesData,
          },
        },
        layers: [
          {
            id: "hud-bg",
            type: "background",
            paint: { "background-color": "#020814" },
          },
          {
            id: "flood-fill",
            type: "fill",
            source: "flood",
            paint: {
              "fill-color": "#1ea7ff",
              "fill-opacity": 0.24,
            },
          },
          {
            id: "flood-outline",
            type: "line",
            source: "flood",
            paint: {
              "line-color": "#00e5ff",
              "line-opacity": 0.65,
              "line-width": 1.8,
            },
          },
          {
            id: "roads-risk-heat",
            type: "line",
            source: "roads",
            paint: {
              "line-color": [
                "interpolate",
                ["linear"],
                ["get", "risk"],
                0.0,
                "#1ea7ff",
                0.5,
                "#ffb300",
                0.8,
                "#ff3d3d",
              ],
              "line-opacity": [
                "case",
                [">", ["get", "risk"], 0.8],
                0.92,
                [">", ["get", "risk"], 0.45],
                0.78,
                0.34,
              ],
              "line-width": [
                "case",
                ["==", ["get", "isBridge"], true],
                4.4,
                [">", ["get", "risk"], 0.5],
                2.4,
                1.6,
              ],
            },
          },
          {
            id: "active-routes",
            type: "line",
            source: "routes",
            paint: {
              "line-color": "#00e5ff",
              "line-opacity": 0.9,
              "line-width": 2.8,
              "line-dasharray": [2.5, 2],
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

    map.on("load", () => {
      void initializeMapLayers({
        map,
        depots,
        demandPoints,
        vehicles,
        bridges,
        setTileMode,
        isCancelled: () => cancelled,
        onDashTimer: (timer) => { dashTimer = timer; },
        refs: {
          mapReady: mapReadyRef,
          staticMarkers: staticMarkersRef,
          vehicleMarkers: vehicleMarkersRef,
        },
      });
    });

    return () => {
      cancelled = true;
      if (dashTimer !== null) window.clearInterval(dashTimer);
      mapReadyRef.current = false;
      staticMarkers.forEach((m) => m.remove());
      staticMarkers.length = 0;
      vehicleMarkers.forEach((m) => m.remove());
      vehicleMarkers.clear();
      mapRef.current = null;
      map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglReady, scenario.id]);

  // Live updates for vehicles, routes, demand status, flood polygon, and road risk heat
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;

    (map.getSource("flood") as GeoJSONSource | undefined)?.setData(floodData);
    (map.getSource("roads") as GeoJSONSource | undefined)?.setData(roadsData);
    (map.getSource("vehicles") as GeoJSONSource | undefined)?.setData(vehiclesData);
    (map.getSource("routes") as GeoJSONSource | undefined)?.setData(routesData);
    (map.getSource("demands") as GeoJSONSource | undefined)?.setData(demandsData);

    for (const v of vehicles) {
      const marker = vehicleMarkersRef.current.get(v.id);
      if (marker) {
        marker.setLngLat([v.lng, v.lat]);
      }
    }
  }, [floodData, roadsData, vehiclesData, routesData, demandsData, vehicles]);

  return { mapContainerRef, tileMode, webglReady };
}
