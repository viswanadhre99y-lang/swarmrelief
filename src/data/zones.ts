export type ZoneSeverity = "CRITICAL" | "SEVERE" | "HIGH";

export interface DisasterZone {
  id: string;
  name: string;
  shortName: string;
  country: string;
  hazardType: string;
  lat: number;
  lng: number;
  zoom: number;
  affectedPopulation: number;
  severityScore: number;
  severityLevel: ZoneSeverity;
  summary: string;
  isPriority?: boolean;
}

export interface AgentCardData {
  id: "sensing" | "demand" | "supply" | "routing" | "dispatch" | "commander";
  name: string;
  code: string;
  status: "ACTIVE" | "STANDBY" | "ALERT";
  task: string;
  confidence: number;
  color: string;
}

export interface StaticDemandItem {
  id: string;
  location: string;
  category: string;
  items: string;
  population: number;
  urgency: number;
  status: "PENDING" | "ASSIGNED" | "EN ROUTE";
}

export interface StaticFleetItem {
  id: string;
  callsign: string;
  type: "4x4" | "TRUCK" | "BOAT";
  status: "EN ROUTE" | "LOADING" | "STAGED";
  assignedTo: string;
  etaMin: number;
}

export interface StaticInventoryItem {
  depot: string;
  item: string;
  quantity: number;
  unit: string;
  confidence: number;
}

export interface StaticLogEntry {
  id: string;
  ts: string;
  agent: string;
  agentColor: string;
  message: string;
  reason: string;
  score: string;
  severity: "info" | "warn" | "critical";
}

export { DISASTER_ZONES } from "./disasterZones";

export const STATIC_AGENTS: AgentCardData[] = [
  {
    id: "sensing",
    name: "Sensing",
    code: "SENSING",
    status: "ACTIVE",
    task: "Monitoring Musi basin flood gauges & bridge risk",
    confidence: 96,
    color: "#00e5ff",
  },
  {
    id: "demand",
    name: "Demand",
    code: "DEMAND",
    status: "ACTIVE",
    task: "Scoring 10 shelter & hospital relief requests",
    confidence: 94,
    color: "#1ea7ff",
  },
  {
    id: "supply",
    name: "Supply",
    code: "SUPPLY",
    status: "ACTIVE",
    task: "Matching ORS, clean water & trauma kits across 3 depots",
    confidence: 91,
    color: "#00ff9d",
  },
  {
    id: "routing",
    name: "Routing",
    code: "ROUTING",
    status: "ALERT",
    task: "Computing risk-weighted A* corridors around low bridges",
    confidence: 93,
    color: "#ffb300",
  },
  {
    id: "dispatch",
    name: "Dispatch",
    code: "DISPATCH",
    status: "ACTIVE",
    task: "Staging 6 relief units (4x4, Trucks, Rescue Boats)",
    confidence: 92,
    color: "#00e5ff",
  },
  {
    id: "commander",
    name: "Commander",
    code: "COMMANDER",
    status: "ACTIVE",
    task: "Supervising risk gate (0.50–0.80) & live sitrep",
    confidence: 98,
    color: "#c8f7ff",
  },
];

export const STATIC_DEMAND_QUEUE: StaticDemandItem[] = [
  {
    id: "DEM-01",
    location: "Osmania General Ward Shelter",
    category: "Hospital",
    items: "ORS + Trauma Kits + Water",
    population: 1450,
    urgency: 0.91,
    status: "EN ROUTE",
  },
  {
    id: "DEM-02",
    location: "Malakpet Relief Camp",
    category: "Shelter",
    items: "Water Purification + Dry Rations",
    population: 2100,
    urgency: 0.86,
    status: "ASSIGNED",
  },
  {
    id: "DEM-03",
    location: "Amberpet Riverside School",
    category: "Shelter",
    items: "Drinking Water + Blankets",
    population: 980,
    urgency: 0.78,
    status: "PENDING",
  },
  {
    id: "DEM-04",
    location: "Chaderghat Clinic Hub",
    category: "Clinic",
    items: "Insulin Cold-Pack + ORS",
    population: 620,
    urgency: 0.74,
    status: "PENDING",
  },
];

export const STATIC_FLEET: StaticFleetItem[] = [
  {
    id: "VEH-01",
    callsign: "TRUCK-1",
    type: "TRUCK",
    status: "EN ROUTE",
    assignedTo: "Osmania General Ward Shelter",
    etaMin: 14,
  },
  {
    id: "VEH-02",
    callsign: "4X4-ALPHA",
    type: "4x4",
    status: "LOADING",
    assignedTo: "Malakpet Relief Camp",
    etaMin: 19,
  },
  {
    id: "VEH-03",
    callsign: "BOAT-01",
    type: "BOAT",
    status: "STAGED",
    assignedTo: "Musi Crossing Standby",
    etaMin: 8,
  },
  {
    id: "VEH-04",
    callsign: "TRUCK-3",
    type: "TRUCK",
    status: "STAGED",
    assignedTo: "Depot North Staging",
    etaMin: 22,
  },
];

export const STATIC_INVENTORY: StaticInventoryItem[] = [
  {
    depot: "Depot North (Secunderabad)",
    item: "ORS Sachets",
    quantity: 4800,
    unit: "packs",
    confidence: 97,
  },
  {
    depot: "Depot North (Secunderabad)",
    item: "Water Purification Tablets",
    quantity: 12000,
    unit: "tabs",
    confidence: 95,
  },
  {
    depot: "Depot East (Uppal)",
    item: "Emergency Rations",
    quantity: 3200,
    unit: "kits",
    confidence: 92,
  },
  {
    depot: "Depot West (Gachibowli)",
    item: "Trauma & First-Aid Kits",
    quantity: 740,
    unit: "kits",
    confidence: 94,
  },
];

export function getStaticLogsForZone(zone: DisasterZone): StaticLogEntry[] {
  return [
    {
      id: "log-1",
      ts: "T+00:00",
      agent: "SENSING",
      agentColor: "#00e5ff",
      message: `${zone.shortName} sector telemetry locked (${zone.lat.toFixed(2)}, ${zone.lng.toFixed(2)}).`,
      reason: "Initial flood horizon scan complete (t+60/120/180 min)",
      score: "0.74",
      severity: "warn",
    },
    {
      id: "log-2",
      ts: "T+00:01",
      agent: "DEMAND",
      agentColor: "#1ea7ff",
      message: "Ranked 4 priority shelters/hospitals; Osmania Ward #1.",
      reason: "0.35*pop + 0.25*vuln + 0.25*crit + 0.15*wait",
      score: "0.91",
      severity: "critical",
    },
    {
      id: "log-3",
      ts: "T+00:02",
      agent: "ROUTING -> DISPATCH",
      agentColor: "#ffb300",
      message: "Musi Bridge risk elevated; corridor weighted for 4x4/Truck.",
      reason: "edge_cost = time * (1 + 6 * risk)",
      score: "0.62",
      severity: "warn",
    },
    {
      id: "log-4",
      ts: "T+00:03",
      agent: "COMMANDER",
      agentColor: "#00ff9d",
      message: `Swarm synchronized for ${zone.name}. Ready for simulation.`,
      reason: "6/6 agents nominal; static baseline initialized",
      score: "0.98",
      severity: "info",
    },
  ];
}
