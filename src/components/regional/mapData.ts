import { getInterpolatedFloodRing } from "@/lib/floodEngine";
import { DemandRuntime, Depot, ScenarioData, ScenarioNode, VehicleRuntime } from "@/types/scenario";

export function isWebGLSupported(): boolean {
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

export function buildRoadsGeoJSON(
  scenario: ScenarioData,
  edgeRisks: Record<string, number>
) {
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
            risk: edgeRisks[edge.id] ?? 0.05,
          },
        };
      })
      .filter((f): f is NonNullable<typeof f> => f !== null),
  };
}

export function buildFloodGeoJSON(scenario: ScenarioData, simTimeMin: number) {
  const ring = getInterpolatedFloodRing(scenario, simTimeMin);
  return {
    type: "FeatureCollection" as const,
    features: [
      {
        type: "Feature" as const,
        geometry: {
          type: "Polygon" as const,
          coordinates: [ring],
        },
        properties: { simTimeMin },
      },
    ],
  };
}

export function buildDepotsGeoJSON(depots: Depot[]) {
  return {
    type: "FeatureCollection" as const,
    features: depots.map((d) => ({
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [d.lng, d.lat] },
      properties: { id: d.id, name: d.name, icon: "icon-depot" },
    })),
  };
}

export function buildDemandGeoJSON(demandPoints: DemandRuntime[]) {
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

export function buildRoutesGeoJSON(vehicles: VehicleRuntime[]) {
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

export function buildVehiclesGeoJSON(vehicles: VehicleRuntime[]) {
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

export function createLabelElement(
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

