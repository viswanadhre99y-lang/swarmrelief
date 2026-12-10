export type RoadClass = "highway" | "arterial" | "bridge" | "secondary" | "local";
export type DemandType = "hospital" | "shelter" | "village";
export type VehicleType = "truck" | "4x4" | "boat";
export type VehicleStatus = "idle" | "en_route" | "delivering";
export type DemandStatus = "pending" | "assigned" | "served";

export interface SupplyBundle {
  water: number;
  food: number;
  ors: number;
  medicine: number;
  blankets: number;
}

export interface ScenarioNode {
  id: string;
  name: string;
  lng: number;
  lat: number;
  elevationM: number;
  zone: string;
}

export interface ScenarioEdge {
  id: string;
  name: string;
  from: string;
  to: string;
  roadClass: RoadClass;
  distanceKm: number;
  baseTimeMin: number;
  floodProne: boolean;
  isBridgeOrUnderpass: boolean;
}

export interface Depot {
  id: string;
  name: string;
  area: string;
  nodeId: string;
  lng: number;
  lat: number;
  inventory: SupplyBundle;
}

export interface DemandPoint {
  id: string;
  name: string;
  type: DemandType;
  area: string;
  nodeId: string;
  lng: number;
  lat: number;
  population: number;
  vulnerableShare: number;
  itemCriticality: number;
  hoursSinceLastDelivery: number;
  requestedItems: SupplyBundle;
}

export interface VehicleSeed {
  id: string;
  callsign: string;
  type: VehicleType;
  depotId: string;
  nodeId: string;
  lng: number;
  lat: number;
  capacity: number;
  speedMultiplier: number;
}

export interface ScenarioData {
  id: string;
  name: string;
  corridor: string;
  center: [number, number];
  zoom: number;
  nodes: ScenarioNode[];
  edges: ScenarioEdge[];
  depots: Depot[];
  demandPoints: DemandPoint[];
  vehicles: VehicleSeed[];
  floodPolygons: {
    t0: number[][][];
    t60: number[][][];
    t120: number[][][];
    t180: number[][][];
  };
}

export interface DemandRuntime extends DemandPoint {
  status: DemandStatus;
  urgencyScore: number;
  assignedVehicleId: string | null;
}

export interface VehicleRuntime extends VehicleSeed {
  status: VehicleStatus;
  targetDemandId: string | null;
  targetDemandName: string | null;
  routeNodeIds: string[];
  routeEdgeIds: string[];
  routeCoordinates: [number, number][];
  segmentIndex: number;
  segmentElapsedMin: number;
  segmentDurationMin: number;
  etaMin: number;
  deliveringRemainingMin: number;
  deliveriesCompleted: number;
}

export interface SimLogEntry {
  id: string;
  ts: string;
  agent: string;
  agentColor: string;
  message: string;
  reason: string;
  score: string;
  severity: "info" | "warn" | "critical";
}
