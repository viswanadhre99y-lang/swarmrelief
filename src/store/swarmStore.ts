import { create } from "zustand";
import { DISASTER_ZONES, DisasterZone } from "@/data/zones";
import { computeDijkstraRoute } from "@/lib/routing";
import { computeDemandUrgency, getScenarioData } from "@/lib/scenarioLoader";
import {
  DemandRuntime,
  Depot,
  ScenarioData,
  ScenarioEdge,
  ScenarioNode,
  SimLogEntry,
  VehicleRuntime,
} from "@/types/scenario";

export type AppView = "boot" | "globe" | "deploying" | "regional";
export type SimSpeed = 1 | 5 | 20;
export type RightPanelTab = "demand" | "fleet" | "inventory";

function formatSimTime(simTimeMin: number): string {
  const total = Math.max(0, Math.floor(simTimeMin));
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `T+${hh}:${mm}`;
}

function buildScenarioRuntime(zoneId: string): {
  scenario: ScenarioData;
  depots: Depot[];
  demandPoints: DemandRuntime[];
  vehicles: VehicleRuntime[];
  logs: SimLogEntry[];
} {
  const scenario = getScenarioData(zoneId);
  const nodeMap = new Map<string, ScenarioNode>(
    scenario.nodes.map((n) => [n.id, n])
  );
  const edgeMap = new Map<string, ScenarioEdge>(
    scenario.edges.map((e) => [e.id, e])
  );

  const depots: Depot[] = scenario.depots.map((d) => ({
    ...d,
    inventory: { ...d.inventory },
  }));

  const demandPoints: DemandRuntime[] = scenario.demandPoints
    .map((dp) => ({
      ...dp,
      requestedItems: { ...dp.requestedItems },
      status: "pending" as const,
      urgencyScore: computeDemandUrgency(dp),
      assignedVehicleId: null,
    }))
    .sort((a, b) => b.urgencyScore - a.urgencyScore);

  const logs: SimLogEntry[] = [
    {
      id: "init-sensing",
      ts: "T+00:00",
      agent: "SENSING",
      agentColor: "#00e5ff",
      message: `${scenario.name}: ${scenario.nodes.length} nodes, ${scenario.edges.length} edges, 3 flood-prone bridges mapped.`,
      reason: "Musi river corridor road graph loaded",
      score: "0.96",
      severity: "info",
    },
    {
      id: "init-demand",
      ts: "T+00:00",
      agent: "DEMAND",
      agentColor: "#1ea7ff",
      message: `Triaged ${demandPoints.length} relief points; top priority ${demandPoints[0]?.name}.`,
      reason: "0.35*pop + 0.25*vuln + 0.25*crit + 0.15*wait",
      score: demandPoints[0]?.urgencyScore.toFixed(2) ?? "0.90",
      severity: "critical",
    },
  ];

  // Assign each of the 7 vehicles to a distinct top-priority demand point using Dijkstra
  const assignedDemandIds = new Set<string>();
  const vehicles: VehicleRuntime[] = scenario.vehicles.map((seed) => {
    // Pick nearest unassigned demand point from top remaining priorities
    let chosenDemand: DemandRuntime | null = null;
    let chosenRoute: ReturnType<typeof computeDijkstraRoute> = null;

    for (const dp of demandPoints) {
      if (assignedDemandIds.has(dp.id)) continue;
      const route = computeDijkstraRoute(
        scenario.nodes,
        scenario.edges,
        seed.nodeId,
        dp.nodeId,
        seed.speedMultiplier
      );
      if (route) {
        chosenDemand = dp;
        chosenRoute = route;
        break;
      }
    }

    if (chosenDemand && chosenRoute && chosenRoute.edgeIds.length > 0) {
      assignedDemandIds.add(chosenDemand.id);
      chosenDemand.status = "assigned";
      chosenDemand.assignedVehicleId = seed.id;

      const firstEdge = edgeMap.get(chosenRoute.edgeIds[0]);
      const segDuration = firstEdge
        ? firstEdge.baseTimeMin / Math.max(0.25, seed.speedMultiplier)
        : 1;

      const startNode = nodeMap.get(seed.nodeId);
      logs.push({
        id: `init-route-${seed.id}`,
        ts: "T+00:00",
        agent: "ROUTING -> DISPATCH",
        agentColor: "#00ff9d",
        message: `${seed.callsign} (${seed.type.toUpperCase()}) routed to ${chosenDemand.name} (${chosenRoute.totalTimeMin}m, ${chosenRoute.totalDistanceKm}km).`,
        reason: `Dijkstra shortest path across ${chosenRoute.edgeIds.length} edges`,
        score: chosenDemand.urgencyScore.toFixed(2),
        severity: "info",
      });

      return {
        ...seed,
        lng: startNode ? startNode.lng : seed.lng,
        lat: startNode ? startNode.lat : seed.lat,
        status: "en_route",
        targetDemandId: chosenDemand.id,
        targetDemandName: chosenDemand.name,
        routeNodeIds: chosenRoute.nodeIds,
        routeEdgeIds: chosenRoute.edgeIds,
        routeCoordinates: chosenRoute.coordinates,
        segmentIndex: 0,
        segmentElapsedMin: 0,
        segmentDurationMin: segDuration,
        etaMin: chosenRoute.totalTimeMin,
        deliveringRemainingMin: 0,
        deliveriesCompleted: 0,
      };
    }

    return {
      ...seed,
      status: "idle",
      targetDemandId: null,
      targetDemandName: null,
      routeNodeIds: [seed.nodeId],
      routeEdgeIds: [],
      routeCoordinates: [[seed.lng, seed.lat]],
      segmentIndex: 0,
      segmentElapsedMin: 0,
      segmentDurationMin: 0,
      etaMin: 0,
      deliveringRemainingMin: 0,
      deliveriesCompleted: 0,
    };
  });

  return { scenario, depots, demandPoints, vehicles, logs };
}

interface SwarmState {
  view: AppView;
  selectedZoneId: string;
  hoveredZoneId: string | null;
  simSpeed: SimSpeed;
  simRunning: boolean;
  simTimeMin: number;
  simTick: number;
  muted: boolean;
  rightTab: RightPanelTab;
  approvalModalOpen: boolean;
  lastActionNotice: string | null;

  scenario: ScenarioData;
  depots: Depot[];
  demandPoints: DemandRuntime[];
  vehicles: VehicleRuntime[];
  logs: SimLogEntry[];

  finishBoot: () => void;
  setHoveredZone: (id: string | null) => void;
  selectZoneAndDeploy: (id: string) => void;
  selectZoneImmediate: (id: string) => void;
  enterRegionalView: () => void;
  exitToGlobe: () => void;
  setSimSpeed: (speed: SimSpeed) => void;
  toggleSimRunning: () => void;
  resetScenario: () => void;
  stepSimulation: (dtRealSec: number) => void;
  toggleMute: () => void;
  setRightTab: (tab: RightPanelTab) => void;
  setApprovalModalOpen: (open: boolean) => void;
  setLastActionNotice: (msg: string | null) => void;
  getSelectedZone: () => DisasterZone;
}

const initialRuntime = buildScenarioRuntime("hyderabad");

export const useSwarmStore = create<SwarmState>((set, get) => ({
  view: "boot",
  selectedZoneId: "hyderabad",
  hoveredZoneId: null,
  simSpeed: 1,
  simRunning: true,
  simTimeMin: 0,
  simTick: 0,
  muted: true,
  rightTab: "demand",
  approvalModalOpen: false,
  lastActionNotice: null,

  scenario: initialRuntime.scenario,
  depots: initialRuntime.depots,
  demandPoints: initialRuntime.demandPoints,
  vehicles: initialRuntime.vehicles,
  logs: initialRuntime.logs,

  finishBoot: () => set({ view: "globe" }),
  setHoveredZone: (id) => set({ hoveredZoneId: id }),
  selectZoneAndDeploy: (id) => {
    const runtime = buildScenarioRuntime(id);
    set({
      selectedZoneId: id,
      hoveredZoneId: null,
      view: "deploying",
      simRunning: true,
      simTimeMin: 0,
      simTick: 0,
      ...runtime,
    });
  },
  selectZoneImmediate: (id) => {
    const runtime = buildScenarioRuntime(id);
    set({
      selectedZoneId: id,
      hoveredZoneId: null,
      lastActionNotice: null,
      simRunning: true,
      simTimeMin: 0,
      simTick: 0,
      ...runtime,
    });
  },
  enterRegionalView: () => set({ view: "regional", simRunning: true }),
  exitToGlobe: () =>
    set({
      view: "globe",
      simRunning: false,
      approvalModalOpen: false,
      lastActionNotice: null,
    }),
  setSimSpeed: (simSpeed) => set({ simSpeed }),
  toggleSimRunning: () => set((s) => ({ simRunning: !s.simRunning })),
  resetScenario: () => {
    const { selectedZoneId } = get();
    const runtime = buildScenarioRuntime(selectedZoneId);
    set({
      simRunning: true,
      simTimeMin: 0,
      simTick: 0,
      approvalModalOpen: false,
      lastActionNotice: null,
      ...runtime,
    });
  },

  stepSimulation: (dtRealSec) => {
    const state = get();
    if (!state.simRunning || state.view !== "regional") return;

    const clampedDt = Math.min(0.25, Math.max(0, dtRealSec));
    const dtSimMin = clampedDt * state.simSpeed;
    if (dtSimMin <= 0) return;

    const nextSimTimeMin = state.simTimeMin + dtSimMin;
    const nextSimTick = Math.floor(nextSimTimeMin);
    const tsLabel = formatSimTime(nextSimTimeMin);

    const { scenario } = state;
    const nodeMap = new Map<string, ScenarioNode>(
      scenario.nodes.map((n) => [n.id, n])
    );
    const edgeMap = new Map<string, ScenarioEdge>(
      scenario.edges.map((e) => [e.id, e])
    );

    const nextDepots = state.depots.map((d) => ({
      ...d,
      inventory: { ...d.inventory },
    }));
    const nextDemand = state.demandPoints.map((dp) => ({ ...dp }));
    const newLogs: SimLogEntry[] = [];

    const nextVehicles: VehicleRuntime[] = state.vehicles.map((veh) => {
      const v = { ...veh };

      if (v.status === "en_route") {
        let elapsed = v.segmentElapsedMin + dtSimMin;
        let segIdx = v.segmentIndex;
        let segDur = v.segmentDurationMin;

        while (segIdx < v.routeEdgeIds.length && elapsed >= segDur) {
          elapsed -= segDur;
          segIdx += 1;
          v.nodeId = v.routeNodeIds[Math.min(segIdx, v.routeNodeIds.length - 1)];

          if (segIdx < v.routeEdgeIds.length) {
            const nxtEdge = edgeMap.get(v.routeEdgeIds[segIdx]);
            segDur = nxtEdge
              ? nxtEdge.baseTimeMin / Math.max(0.25, v.speedMultiplier)
              : 1;
          }
        }

        if (segIdx >= v.routeEdgeIds.length) {
          const destNode = nodeMap.get(v.nodeId);
          v.lng = destNode ? destNode.lng : v.lng;
          v.lat = destNode ? destNode.lat : v.lat;
          v.segmentIndex = segIdx;
          v.segmentElapsedMin = 0;
          v.segmentDurationMin = 0;
          v.etaMin = 0;
          v.status = "delivering";
          v.deliveringRemainingMin = 1.5;

          newLogs.push({
            id: `arr-${v.id}-${Math.round(nextSimTimeMin * 100)}`,
            ts: tsLabel,
            agent: "DISPATCH",
            agentColor: "#00e5ff",
            message: `${v.callsign} arrived at ${v.targetDemandName ?? "demand point"}; unloading cargo.`,
            reason: "Route completed; status -> delivering",
            score: "1.00",
            severity: "info",
          });
          return v;
        }

        // Smooth linear interpolation along current edge
        const fromNode = nodeMap.get(v.routeNodeIds[segIdx]);
        const toNode = nodeMap.get(v.routeNodeIds[segIdx + 1]);
        const ratio = segDur > 0 ? Math.min(1, Math.max(0, elapsed / segDur)) : 0;

        if (fromNode && toNode) {
          v.lng = fromNode.lng + (toNode.lng - fromNode.lng) * ratio;
          v.lat = fromNode.lat + (toNode.lat - fromNode.lat) * ratio;
        }

        // Recompute remaining ETA across remaining edges
        let remainingMin = Math.max(0, segDur - elapsed);
        for (let i = segIdx + 1; i < v.routeEdgeIds.length; i++) {
          const e = edgeMap.get(v.routeEdgeIds[i]);
          if (e) {
            remainingMin += e.baseTimeMin / Math.max(0.25, v.speedMultiplier);
          }
        }

        v.segmentIndex = segIdx;
        v.segmentElapsedMin = elapsed;
        v.segmentDurationMin = segDur;
        v.etaMin = Number(remainingMin.toFixed(1));
        return v;
      }

      if (v.status === "delivering") {
        const rem = v.deliveringRemainingMin - dtSimMin;
        if (rem > 0) {
          v.deliveringRemainingMin = rem;
          return v;
        }

        // Complete delivery: mark demand served & decrement source depot stock
        const servedDemand = nextDemand.find((d) => d.id === v.targetDemandId);
        if (servedDemand && servedDemand.status !== "served") {
          servedDemand.status = "served";
          const depot = nextDepots.find((d) => d.id === v.depotId);
          if (depot) {
            depot.inventory.water = Math.max(
              0,
              depot.inventory.water - servedDemand.requestedItems.water
            );
            depot.inventory.food = Math.max(
              0,
              depot.inventory.food - servedDemand.requestedItems.food
            );
            depot.inventory.ors = Math.max(
              0,
              depot.inventory.ors - servedDemand.requestedItems.ors
            );
            depot.inventory.medicine = Math.max(
              0,
              depot.inventory.medicine - servedDemand.requestedItems.medicine
            );
            depot.inventory.blankets = Math.max(
              0,
              depot.inventory.blankets - servedDemand.requestedItems.blankets
            );
          }
        }

        v.deliveriesCompleted += 1;
        v.deliveringRemainingMin = 0;

        newLogs.push({
          id: `deliv-${v.id}-${Math.round(nextSimTimeMin * 100)}`,
          ts: tsLabel,
          agent: "SUPPLY",
          agentColor: "#00ff9d",
          message: `${v.callsign} completed delivery at ${v.targetDemandName ?? "target"}.`,
          reason: "Inventory handed over; checking pending demand queue",
          score: servedDemand ? servedDemand.urgencyScore.toFixed(2) : "0.95",
          severity: "info",
        });

        // Immediately check for next unassigned pending demand point
        const nextPending = nextDemand.find((d) => d.status === "pending");
        if (nextPending) {
          const nextRoute = computeDijkstraRoute(
            scenario.nodes,
            scenario.edges,
            v.nodeId,
            nextPending.nodeId,
            v.speedMultiplier
          );
          if (nextRoute && nextRoute.edgeIds.length > 0) {
            nextPending.status = "assigned";
            nextPending.assignedVehicleId = v.id;
            const firstEdge = edgeMap.get(nextRoute.edgeIds[0]);
            v.status = "en_route";
            v.targetDemandId = nextPending.id;
            v.targetDemandName = nextPending.name;
            v.routeNodeIds = nextRoute.nodeIds;
            v.routeEdgeIds = nextRoute.edgeIds;
            v.routeCoordinates = nextRoute.coordinates;
            v.segmentIndex = 0;
            v.segmentElapsedMin = 0;
            v.segmentDurationMin = firstEdge
              ? firstEdge.baseTimeMin / Math.max(0.25, v.speedMultiplier)
              : 1;
            v.etaMin = nextRoute.totalTimeMin;

            newLogs.push({
              id: `redispatch-${v.id}-${Math.round(nextSimTimeMin * 100)}`,
              ts: tsLabel,
              agent: "ROUTING -> DISPATCH",
              agentColor: "#1ea7ff",
              message: `${v.callsign} re-dispatched to ${nextPending.name} (${nextRoute.totalTimeMin}m).`,
              reason: "Dijkstra next-highest pending demand",
              score: nextPending.urgencyScore.toFixed(2),
              severity: "info",
            });
            return v;
          }
        }

        v.status = "idle";
        v.targetDemandId = null;
        v.targetDemandName = null;
        v.routeNodeIds = [v.nodeId];
        v.routeEdgeIds = [];
        v.routeCoordinates = [[v.lng, v.lat]];
        v.etaMin = 0;
        return v;
      }

      // If idle and a pending demand exists (e.g. after reset), pick it up
      const pending = nextDemand.find((d) => d.status === "pending");
      if (pending) {
        const route = computeDijkstraRoute(
          scenario.nodes,
          scenario.edges,
          v.nodeId,
          pending.nodeId,
          v.speedMultiplier
        );
        if (route && route.edgeIds.length > 0) {
          pending.status = "assigned";
          pending.assignedVehicleId = v.id;
          const firstEdge = edgeMap.get(route.edgeIds[0]);
          v.status = "en_route";
          v.targetDemandId = pending.id;
          v.targetDemandName = pending.name;
          v.routeNodeIds = route.nodeIds;
          v.routeEdgeIds = route.edgeIds;
          v.routeCoordinates = route.coordinates;
          v.segmentIndex = 0;
          v.segmentElapsedMin = 0;
          v.segmentDurationMin = firstEdge
            ? firstEdge.baseTimeMin / Math.max(0.25, v.speedMultiplier)
            : 1;
          v.etaMin = route.totalTimeMin;
        }
      }

      return v;
    });

    const mergedLogs =
      newLogs.length > 0
        ? [...newLogs.reverse(), ...state.logs].slice(0, 60)
        : state.logs;

    set({
      simTimeMin: nextSimTimeMin,
      simTick: nextSimTick,
      depots: nextDepots,
      demandPoints: nextDemand,
      vehicles: nextVehicles,
      logs: mergedLogs,
    });
  },

  toggleMute: () => set((state) => ({ muted: !state.muted })),
  setRightTab: (rightTab) => set({ rightTab }),
  setApprovalModalOpen: (approvalModalOpen) => set({ approvalModalOpen }),
  setLastActionNotice: (lastActionNotice) => set({ lastActionNotice }),
  getSelectedZone: () => {
    const { selectedZoneId } = get();
    return (
      DISASTER_ZONES.find((z) => z.id === selectedZoneId) ?? DISASTER_ZONES[0]
    );
  },
}));
