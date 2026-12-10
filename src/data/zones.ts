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

export const DISASTER_ZONES: DisasterZone[] = [
  {
    id: "hyderabad",
    name: "Hyderabad Flood, India",
    shortName: "Hyderabad",
    country: "India",
    hazardType: "Musi River Flash Flood",
    lat: 17.385,
    lng: 78.4867,
    zoom: 12.2,
    affectedPopulation: 420000,
    severityScore: 9.2,
    severityLevel: "CRITICAL",
    summary:
      "Musi river corridor surge threatening low-lying bridges, underpasses, and East/South hospital access.",
    isPriority: true,
  },
  {
    id: "kerala",
    name: "Kerala Floods, India",
    shortName: "Kerala",
    country: "India",
    hazardType: "Coastal & Backwater Inundation",
    lat: 9.9312,
    lng: 76.2673,
    zoom: 11.4,
    affectedPopulation: 310000,
    severityScore: 8.4,
    severityLevel: "SEVERE",
    summary:
      "Monsoon surge across Ernakulam backwaters isolating coastal clinics and island shelters.",
  },
  {
    id: "assam",
    name: "Assam Brahmaputra Flood, India",
    shortName: "Assam",
    country: "India",
    hazardType: "Riverine Embankment Breach",
    lat: 26.1445,
    lng: 91.7362,
    zoom: 11.2,
    affectedPopulation: 540000,
    severityScore: 8.8,
    severityLevel: "CRITICAL",
    summary:
      "Brahmaputra high-water breach cutting rural feeder roads and highland relief staging.",
  },
  {
    id: "mozambique",
    name: "Mozambique Cyclone",
    shortName: "Beira",
    country: "Mozambique",
    hazardType: "Cyclone Landfall & Storm Surge",
    lat: -19.8436,
    lng: 34.8389,
    zoom: 11.5,
    affectedPopulation: 285000,
    severityScore: 8.1,
    severityLevel: "HIGH",
    summary:
      "Coastal storm surge damaging port access corridors and peri-urban medical shelters.",
  },
  {
    id: "bangladesh",
    name: "Bangladesh Delta Flood",
    shortName: "Khulna",
    country: "Bangladesh",
    hazardType: "Tidal Surge & Monsoon Overflow",
    lat: 22.8456,
    lng: 89.5403,
    zoom: 11.3,
    affectedPopulation: 680000,
    severityScore: 9.0,
    severityLevel: "CRITICAL",
    summary:
      "Delta tidal surge submerging river crossings; boat and 4x4 amphibious dispatch prioritized.",
  },
];

export const STATIC_AGENTS: AgentCardData[] = [
  {
    id: "sensing",
    name: "Sensing Agent",
    code: "SENSING",
    status: "ACTIVE",
    task: "Monitoring Musi basin flood gauges & bridge risk",
    confidence: 96,
    color: "#00e5ff",
  },
  {
    id: "demand",
    name: "Demand Agent",
    code: "DEMAND",
    status: "ACTIVE",
    task: "Scoring 10 shelter & hospital relief requests",
    confidence: 94,
    color: "#1ea7ff",
  },
  {
    id: "supply",
    name: "Supply Agent",
    code: "SUPPLY",
    status: "ACTIVE",
    task: "Matching ORS, clean water & trauma kits across 3 depots",
    confidence: 91,
    color: "#00ff9d",
  },
  {
    id: "routing",
    name: "Routing Agent",
    code: "ROUTING",
    status: "ALERT",
    task: "Computing risk-weighted A* corridors around low bridges",
    confidence: 93,
    color: "#ffb300",
  },
  {
    id: "dispatch",
    name: "Dispatch Agent",
    code: "DISPATCH",
    status: "ACTIVE",
    task: "Staging 6 relief units (4x4, Trucks, Rescue Boats)",
    confidence: 92,
    color: "#00e5ff",
  },
  {
    id: "commander",
    name: "Commander Agent",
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
