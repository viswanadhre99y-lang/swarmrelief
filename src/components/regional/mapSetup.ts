import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { Map as MapLibreMap, Marker } from "maplibre-gl";
import { DemandRuntime, Depot, VehicleRuntime } from "@/types/scenario";
import { createLabelElement } from "./mapData";
import { registerHudIcons } from "./mapIcons";

type TileMode = "CHECKING" | "OSM DARK" | "DEGRADED MODE (GRID)";
interface BridgeMarker { id: string; name: string; lng: number; lat: number }
interface MapRuntimeRefs {
  mapReady: MutableRefObject<boolean>;
  staticMarkers: MutableRefObject<Marker[]>;
  vehicleMarkers: MutableRefObject<globalThis.Map<string, Marker>>;
}
interface InitializeMapArgs {
  map: MapLibreMap;
  depots: Depot[];
  demandPoints: DemandRuntime[];
  vehicles: VehicleRuntime[];
  bridges: BridgeMarker[];
  setTileMode: Dispatch<SetStateAction<TileMode>>;
  isCancelled: () => boolean;
  onDashTimer: (timer: number) => void;
  refs: MapRuntimeRefs;
}

export async function initializeMapLayers({ map, depots, demandPoints, vehicles, bridges, setTileMode, isCancelled, onDashTimer, refs }: InitializeMapArgs): Promise<void> {
  if (isCancelled()) return;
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

  refs.mapReady.current = true;

  // Step 7: Animated dashed cyan route pulse
  const dashSeq = [
    [0, 4, 3],
    [0.5, 4, 2.5],
    [1, 4, 2],
    [1.5, 4, 1.5],
    [2, 4, 1],
    [2.5, 4, 0.5],
    [3, 4, 0],
    [0, 0.5, 3, 3.5],
    [0, 1, 3, 3],
    [0, 1.5, 3, 2.5],
    [0, 2, 3, 2],
    [0, 2.5, 3, 1.5],
    [0, 3, 3, 1],
    [0, 3.5, 3, 0.5],
  ];
  let dashStep = 0;
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const timer = window.setInterval(() => {
      if (isCancelled() || !map.getLayer("active-routes")) return;
      dashStep = (dashStep + 1) % dashSeq.length;
      map.setPaintProperty("active-routes", "line-dasharray", dashSeq[dashStep]);
    }, 90);
    onDashTimer(timer);
  }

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

  refs.staticMarkers.current.push(...createdMarkers);

  const vMap = refs.vehicleMarkers.current;
  vMap.clear();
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

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setTileMode("DEGRADED MODE (GRID)");
    return;
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1800);
    const res = await fetch("https://tile.openstreetmap.org/0/0/0.png", {
      signal: controller.signal,
      mode: "cors",
    });
    window.clearTimeout(timer);
    if (!res.ok || isCancelled()) {
      setTileMode("DEGRADED MODE (GRID)");
      return;
    }
    if (!map.getSource("osm-dark")) {
      map.addSource("osm-dark", {
        type: "raster",
        tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
        tileSize: 256,
        attribution: "Â© OpenStreetMap",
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
        "flood-fill"
      );
      setTileMode("OSM DARK");
    }
  } catch {
    if (!isCancelled()) setTileMode("DEGRADED MODE (GRID)");
  }
}
