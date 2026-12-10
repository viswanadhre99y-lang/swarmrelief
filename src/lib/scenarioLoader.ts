import hyderabadRaw from "../../data/scenarios/hyderabad.json";
import { DISASTER_ZONES } from "@/data/zones";
import { DemandPoint, ScenarioData } from "@/types/scenario";

const HYDERABAD_SCENARIO = hyderabadRaw as unknown as ScenarioData;

/**
 * Deterministic urgency score formula from Section 7 (normalized 0..1).
 */
export function computeDemandUrgency(d: DemandPoint): number {
  const popNorm = Math.min(1, d.population / 2200);
  const waitNorm = Math.min(1, d.hoursSinceLastDelivery / 10);
  const score =
    0.35 * popNorm +
    0.25 * d.vulnerableShare +
    0.25 * d.itemCriticality +
    0.15 * waitNorm;
  return Number(Math.min(1, Math.max(0, score)).toFixed(2));
}

/**
 * Returns the seeded scenario data for a given zone ID.
 * Step 4 provides the full Hyderabad Musi river corridor JSON;
 * other zones receive a deterministic fallback wrapper until Step 12.
 */
export function getScenarioData(zoneId: string): ScenarioData {
  if (zoneId === "hyderabad") {
    return HYDERABAD_SCENARIO;
  }

  const zone = DISASTER_ZONES.find((z) => z.id === zoneId) ?? DISASTER_ZONES[0];
  const dLng = zone.lng - HYDERABAD_SCENARIO.center[0];
  const dLat = zone.lat - HYDERABAD_SCENARIO.center[1];

  return {
    ...HYDERABAD_SCENARIO,
    id: zone.id,
    name: zone.name,
    corridor: zone.hazardType,
    center: [zone.lng, zone.lat],
    zoom: zone.zoom,
    nodes: HYDERABAD_SCENARIO.nodes.map((n) => ({
      ...n,
      lng: Number((n.lng + dLng).toFixed(5)),
      lat: Number((n.lat + dLat).toFixed(5)),
    })),
    depots: HYDERABAD_SCENARIO.depots.map((d) => ({
      ...d,
      lng: Number((d.lng + dLng).toFixed(5)),
      lat: Number((d.lat + dLat).toFixed(5)),
    })),
    demandPoints: HYDERABAD_SCENARIO.demandPoints.map((dp) => ({
      ...dp,
      lng: Number((dp.lng + dLng).toFixed(5)),
      lat: Number((dp.lat + dLat).toFixed(5)),
    })),
    vehicles: HYDERABAD_SCENARIO.vehicles.map((v) => ({
      ...v,
      lng: Number((v.lng + dLng).toFixed(5)),
      lat: Number((v.lat + dLat).toFixed(5)),
    })),
  };
}
