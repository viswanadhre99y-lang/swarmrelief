import { create } from "zustand";
import { DISASTER_ZONES, DisasterZone } from "@/data/zones";
import { computeEdgeRisks } from "@/lib/floodEngine";
import { computeDijkstraRoute } from "@/lib/routing";
import { computeDemandUrgency, getScenarioData } from "@/lib/scenarioLoader";
import {
  DemandRuntime,
  Depot,
  ScenarioData,
  ScenarioEdge,
  ScenarioNode,
  SimLogEntry,
  SupplyBundle,
  VehicleRuntime,
} from "@/types/scenario";

export type AppView = "boot" | "globe" | "deploying" | "regional";
export type SimSpeed = 1 | 5 | 20;
export type RightPanelTab = "demand" | "fleet" | "inventory";
export type DisasterInjectionType =
  | "bridge_floods"
  | "truck_breakdown"
  | "supplier_declines"
  | "demand_surge";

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
  edgeRisks: Record<string, number>;
  floodedBridgeIds: string[];
  reroutesCount: number;
  timeLostMin: number;
  logs: SimLogEntry[];
} {
  const scenario = getScenarioData(zoneId);
  const edgeRisks = computeEdgeRisks(scenario, 0);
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
      reason: "Musi river corridor flood horizon initialized",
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

  // Greedy Dispatch: assign 7 vehicles to top 7 demand points via risk-aware Dijkstra
  const assignedDemandIds = new Set<string>();
  const vehicles: VehicleRuntime[] = scenario.vehicles.map((seed) => {
    let chosenDemand: DemandRuntime | null = null;
    let chosenRoute: ReturnType<typeof computeDijkstraRoute> = null;

    for (const dp of demandPoints) {
      if (assignedDemandIds.has(dp.id)) continue;
      const route = computeDijkstraRoute(
        scenario.nodes,
        scenario.edges,
        seed.nodeId,
        dp.nodeId,
        seed.speedMultiplier,
        edgeRisks,
        seed.type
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
        reason: `edge_cost = time*(1+6*risk), maxRisk=${chosenRoute.maxRisk.toFixed(2)}`,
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

  return {
    scenario,
    depots,
    demandPoints,
    vehicles,
    edgeRisks,
    floodedBridgeIds: [],
    reroutesCount: 0,
    timeLostMin: 0,
    logs,
  };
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
  aboutOpen: boolean;
  guidedDemoActive: boolean;
  guidedDemoCaption: string | null;
  lastActionNotice: string | null;
  flashingAlert: string | null;
  sitrepText: string;
  sitrepMode: "llm" | "fallback";

  scenario: ScenarioData;
  depots: Depot[];
  demandPoints: DemandRuntime[];
  vehicles: VehicleRuntime[];
  edgeRisks: Record<string, number>;
  floodedBridgeIds: string[];
  reroutesCount: number;
  timeLostMin: number;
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
  setAboutOpen: (open: boolean) => void;
  startGuidedDemo: () => void;
  stopGuidedDemo: () => void;
  setGuidedDemoCaption: (caption: string | null) => void;
  setLastActionNotice: (msg: string | null) => void;
  clearAlert: () => void;
  injectDisaster: (type: DisasterInjectionType) => void;
  applyParsedSupply: (depotId: string, bundle: SupplyBundle) => void;
  approveAmberRoute: () => void;
  rejectAmberRoute: () => void;
  setSitrep: (text: string, mode: "llm" | "fallback") => void;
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
  aboutOpen: false,
  guidedDemoActive: false,
  guidedDemoCaption: null,
  lastActionNotice: null,
  flashingAlert: null,
  sitrepText: "SITREP [T+00:00] Hyderabad Flood, India: 6/6 swarm agents active along Musi corridor.",
  sitrepMode: "fallback",

  scenario: initialRuntime.scenario,
  depots: initialRuntime.depots,
  demandPoints: initialRuntime.demandPoints,
  vehicles: initialRuntime.vehicles,
  edgeRisks: initialRuntime.edgeRisks,
  floodedBridgeIds: initialRuntime.floodedBridgeIds,
  reroutesCount: initialRuntime.reroutesCount,
  timeLostMin: initialRuntime.timeLostMin,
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
      guidedDemoActive: false,
      guidedDemoCaption: null,
      lastActionNotice: null,
    }),
  setSimSpeed: (simSpeed) => set({ simSpeed }),
  toggleSimRunning: () => set((s) => ({ simRunning: !s.simRunning })),
  resetScenario: () => {
    const { selectedZoneId } = get();
    const runtime = buildScenarioRuntime(selectedZoneId);
    set({
      simRunning: true,
      simSpeed: 1,
      simTimeMin: 0,
      simTick: 0,
      approvalModalOpen: false,
      guidedDemoActive: false,
      guidedDemoCaption: null,
      lastActionNotice: "Scenario reset to T+00:00.",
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
    const tickChanged = nextSimTick > state.simTick;
    const tsLabel = formatSimTime(nextSimTimeMin);

    const { scenario } = state;
    const nextEdgeRisks = tickChanged
      ? computeEdgeRisks(scenario, nextSimTimeMin)
      : state.edgeRisks;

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
    const nextFloodedBridges = [...state.floodedBridgeIds];
    let nextReroutesCount = state.reroutesCount;
    let nextTimeLostMin = state.timeLostMin;

    // Step 6: Sensing Agent checks if any bridge just crossed risk > 0.80
    if (tickChanged) {
      for (const edge of scenario.edges) {
        if (!edge.isBridgeOrUnderpass) continue;
        const risk = nextEdgeRisks[edge.id] ?? 0;
        if (risk > 0.8 && !nextFloodedBridges.includes(edge.id)) {
          nextFloodedBridges.push(edge.id);
          newLogs.push({
            id: `flood-bridge-${edge.id}-${nextSimTick}`,
            ts: tsLabel,
            agent: "SENSING",
            agentColor: "#ff3d3d",
            message: `${edge.name} flooded (risk ${risk.toFixed(2)} > 0.80); blocked for trucks/4x4s.`,
            reason: "Musi flood polygon engulfed bridge deck",
            score: risk.toFixed(2),
            severity: "critical",
          });
        }
      }
    }

    const nextVehicles: VehicleRuntime[] = state.vehicles.map((veh) => {
      const v = { ...veh };

      // Step 7: Risk-aware reroute check if any upcoming edge on land vehicle's route is now blocked
      if (
        tickChanged &&
        v.status === "en_route" &&
        v.type !== "boat" &&
        v.targetDemandId
      ) {
        const remainingEdges = v.routeEdgeIds.slice(v.segmentIndex);
        const blockedEdgeId = remainingEdges.find(
          (eid) => (nextEdgeRisks[eid] ?? 0) > 0.8
        );
        if (blockedEdgeId) {
          const blockedEdge = edgeMap.get(blockedEdgeId);
          const reroute = computeDijkstraRoute(
            scenario.nodes,
            scenario.edges,
            v.nodeId,
            scenario.demandPoints.find((d) => d.id === v.targetDemandId)
              ?.nodeId ?? v.nodeId,
            v.speedMultiplier,
            nextEdgeRisks,
            v.type
          );

          if (reroute && reroute.edgeIds.length > 0) {
            const firstEdge = edgeMap.get(reroute.edgeIds[0]);
            const oldEta = v.etaMin;
            const delta = Math.max(0, Number((reroute.totalTimeMin - oldEta).toFixed(1)));
            nextReroutesCount += 1;
            nextTimeLostMin = Number((nextTimeLostMin + delta).toFixed(1));

            v.routeNodeIds = reroute.nodeIds;
            v.routeEdgeIds = reroute.edgeIds;
            v.routeCoordinates = reroute.coordinates;
            v.segmentIndex = 0;
            v.segmentElapsedMin = 0;
            v.segmentDurationMin = firstEdge
              ? firstEdge.baseTimeMin / Math.max(0.25, v.speedMultiplier)
              : 1;
            v.etaMin = reroute.totalTimeMin;

            const curNode = nodeMap.get(v.nodeId);
            if (curNode) {
              v.lng = curNode.lng;
              v.lat = curNode.lat;
            }

            newLogs.push({
              id: `reroute-${v.id}-${nextSimTick}`,
              ts: tsLabel,
              agent: "ROUTING -> DISPATCH",
              agentColor: "#ffb300",
              message: `${blockedEdge?.name ?? blockedEdgeId} risk ${(
                nextEdgeRisks[blockedEdgeId] ?? 0.82
              ).toFixed(2)}; ${v.callsign} rerouted (+${delta.toFixed(1)}m).`,
              reason: "edge_cost = time*(1+6*risk), dry bypass selected",
              score: reroute.maxRisk.toFixed(2),
              severity: "warn",
            });
          }
        }
      }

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

        const fromNode = nodeMap.get(v.routeNodeIds[segIdx]);
        const toNode = nodeMap.get(v.routeNodeIds[segIdx + 1]);
        const ratio = segDur > 0 ? Math.min(1, Math.max(0, elapsed / segDur)) : 0;

        if (fromNode && toNode) {
          v.lng = fromNode.lng + (toNode.lng - fromNode.lng) * ratio;
          v.lat = fromNode.lat + (toNode.lat - fromNode.lat) * ratio;
        }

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

        const nextPending = nextDemand.find((d) => d.status === "pending");
        if (nextPending) {
          const nextRoute = computeDijkstraRoute(
            scenario.nodes,
            scenario.edges,
            v.nodeId,
            nextPending.nodeId,
            v.speedMultiplier,
            nextEdgeRisks,
            v.type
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
              reason: "Risk-aware Dijkstra next-highest pending demand",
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

      const pending = nextDemand.find((d) => d.status === "pending");
      if (pending) {
        const route = computeDijkstraRoute(
          scenario.nodes,
          scenario.edges,
          v.nodeId,
          pending.nodeId,
          v.speedMultiplier,
          nextEdgeRisks,
          v.type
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
      edgeRisks: nextEdgeRisks,
      floodedBridgeIds: nextFloodedBridges,
      reroutesCount: nextReroutesCount,
      timeLostMin: nextTimeLostMin,
      logs: mergedLogs,
    });
  },

  toggleMute: () => set((state) => ({ muted: !state.muted })),
  setRightTab: (rightTab) => set({ rightTab }),
  setApprovalModalOpen: (approvalModalOpen) => set({ approvalModalOpen }),
  setAboutOpen: (aboutOpen) => set({ aboutOpen }),
  startGuidedDemo: () =>
    set({
      guidedDemoActive: true,
      guidedDemoCaption: "GUIDED DEMO: Selecting Hyderabad Musi River Flood...",
    }),
  stopGuidedDemo: () =>
    set({
      guidedDemoActive: false,
      guidedDemoCaption: null,
    }),
  setGuidedDemoCaption: (guidedDemoCaption) => set({ guidedDemoCaption }),
  setLastActionNotice: (lastActionNotice) => set({ lastActionNotice }),
  clearAlert: () => set({ flashingAlert: null }),

  injectDisaster: (type) => {
    const state = get();
    const tsLabel = formatSimTime(state.simTimeMin);
    const { scenario } = state;
    const edgeMap = new Map(scenario.edges.map((e) => [e.id, e]));
    const nodeMap = new Map(scenario.nodes.map((n) => [n.id, n]));

    if (type === "bridge_floods") {
      const nextRisks = { ...state.edgeRisks };
      const floodedIds = [...state.floodedBridgeIds];
      const bridgeNames: string[] = [];

      for (const e of scenario.edges) {
        if (e.isBridgeOrUnderpass) {
          nextRisks[e.id] = 0.89;
          if (!floodedIds.includes(e.id)) floodedIds.push(e.id);
          bridgeNames.push(e.name);
        }
      }

      let reroutes = state.reroutesCount;
      let lost = state.timeLostMin;
      const newLogs: SimLogEntry[] = [
        {
          id: `inj-bridge-${Date.now()}`,
          ts: tsLabel,
          agent: "SENSING",
          agentColor: "#ff3d3d",
          message: `DISASTER INJECTED: ${bridgeNames.join(", ")} flooded (risk 0.89 > 0.80)!`,
          reason: "Flash surge submerged Musi bridge decks",
          score: "0.89",
          severity: "critical",
        },
      ];

      const nextVehicles = state.vehicles.map((veh) => {
        const v = { ...veh };
        if (v.status === "en_route" && v.type !== "boat" && v.targetDemandId) {
          const targetNodeId =
            state.demandPoints.find((d) => d.id === v.targetDemandId)?.nodeId ??
            v.nodeId;
          const reroute = computeDijkstraRoute(
            scenario.nodes,
            scenario.edges,
            v.nodeId,
            targetNodeId,
            v.speedMultiplier,
            nextRisks,
            v.type
          );
          if (reroute && reroute.edgeIds.length > 0) {
            const delta = Math.max(0, Number((reroute.totalTimeMin - v.etaMin).toFixed(1)));
            reroutes += 1;
            lost = Number((lost + delta).toFixed(1));
            const firstEdge = edgeMap.get(reroute.edgeIds[0]);
            v.routeNodeIds = reroute.nodeIds;
            v.routeEdgeIds = reroute.edgeIds;
            v.routeCoordinates = reroute.coordinates;
            v.segmentIndex = 0;
            v.segmentElapsedMin = 0;
            v.segmentDurationMin = firstEdge
              ? firstEdge.baseTimeMin / Math.max(0.25, v.speedMultiplier)
              : 1;
            v.etaMin = reroute.totalTimeMin;
            const n = nodeMap.get(v.nodeId);
            if (n) {
              v.lng = n.lng;
              v.lat = n.lat;
            }
            newLogs.push({
              id: `inj-reroute-${v.id}-${Date.now()}`,
              ts: tsLabel,
              agent: "ROUTING -> DISPATCH",
              agentColor: "#00ff9d",
              message: `${v.callsign} replanned onto dry bypass (+${delta.toFixed(1)}m).`,
              reason: "Avoided risk > 0.80 flooded bridges",
              score: reroute.maxRisk.toFixed(2),
              severity: "warn",
            });
          }
        }
        return v;
      });

      set({
        edgeRisks: nextRisks,
        floodedBridgeIds: floodedIds,
        vehicles: nextVehicles,
        reroutesCount: reroutes,
        timeLostMin: lost,
        flashingAlert: "ALERT: MUSI BRIDGES FLOODED — SWARM REROUTING ACTIVE",
        lastActionNotice: "Bridge Floods injected: routes replanned onto dry bypasses.",
        logs: [...newLogs, ...state.logs].slice(0, 60),
      });
      return;
    }

    if (type === "truck_breakdown") {
      const broken = state.vehicles.find(
        (v) => v.type === "truck" && v.status === "en_route"
      );
      if (!broken) {
        set({
          lastActionNotice: "No active en-route truck available to break down.",
        });
        return;
      }

      const handoffTarget = state.vehicles.find(
        (v) => v.id !== broken.id && v.type === "4x4"
      );
      const nextVehicles = state.vehicles.map((v) => {
        if (v.id === broken.id) {
          return {
            ...v,
            status: "idle" as const,
            targetDemandId: null,
            targetDemandName: null,
            routeEdgeIds: [],
            routeCoordinates: [[v.lng, v.lat] as [number, number]],
            etaMin: 0,
          };
        }
        if (handoffTarget && v.id === handoffTarget.id && broken.targetDemandId) {
          const targetNodeId =
            state.demandPoints.find((d) => d.id === broken.targetDemandId)?.nodeId ??
            v.nodeId;
          const route = computeDijkstraRoute(
            scenario.nodes,
            scenario.edges,
            v.nodeId,
            targetNodeId,
            v.speedMultiplier,
            state.edgeRisks,
            v.type
          );
          if (route && route.edgeIds.length > 0) {
            const firstEdge = edgeMap.get(route.edgeIds[0]);
            return {
              ...v,
              status: "en_route" as const,
              targetDemandId: broken.targetDemandId,
              targetDemandName: broken.targetDemandName,
              routeNodeIds: route.nodeIds,
              routeEdgeIds: route.edgeIds,
              routeCoordinates: route.coordinates,
              segmentIndex: 0,
              segmentElapsedMin: 0,
              segmentDurationMin: firstEdge
                ? firstEdge.baseTimeMin / Math.max(0.25, v.speedMultiplier)
                : 1,
              etaMin: route.totalTimeMin,
            };
          }
        }
        return v;
      });

      const alertLog: SimLogEntry = {
        id: `inj-brk-${Date.now()}`,
        ts: tsLabel,
        agent: "SENSING -> DISPATCH",
        agentColor: "#ff3d3d",
        message: `DISASTER INJECTED: ${broken.callsign} stalled! Cargo handed off to ${
          handoffTarget?.callsign ?? "reserve unit"
        } for ${broken.targetDemandName ?? "relief target"}.`,
        reason: "Vehicle breakdown detected; nearest feasible handoff",
        score: "0.92",
        severity: "critical",
      };

      set({
        vehicles: nextVehicles,
        reroutesCount: state.reroutesCount + 1,
        flashingAlert: `ALERT: ${broken.callsign} BREAKDOWN — CARGO HANDOFF TO ${
          handoffTarget?.callsign ?? "RESERVE"
        }`,
        lastActionNotice: `Truck Breakdown injected: ${broken.callsign} handed off cargo.`,
        logs: [alertLog, ...state.logs].slice(0, 60),
      });
      return;
    }

    if (type === "supplier_declines") {
      const alertLog: SimLogEntry = {
        id: `inj-sup-${Date.now()}`,
        ts: tsLabel,
        agent: "SUPPLY -> DISPATCH",
        agentColor: "#ffb300",
        message:
          "DISASTER INJECTED: Uppal Logistics Park (DEP-EAST) declined dispatch; renegotiated stock with Secunderabad Hub (DEP-NORTH).",
        reason: "Primary supplier unavailable; backup depot allocated",
        score: "0.87",
        severity: "warn",
      };
      set({
        flashingAlert: "ALERT: SUPPLIER DECLINED — RENEGOTIATED WITH DEP-NORTH",
        lastActionNotice: "Supplier Declines injected: switched to Secunderabad Hub.",
        logs: [alertLog, ...state.logs].slice(0, 60),
      });
      return;
    }

    // demand_surge
    const surgeNodeA = nodeMap.get("N54") ?? scenario.nodes[0];
    const surgeNodeB = nodeMap.get("N32") ?? scenario.nodes[1];
    const surgeItems: DemandRuntime[] = [
      {
        id: `DEM-SURGE-${Date.now()}-1`,
        name: "Dilsukhnagar Surge Clinic",
        type: "hospital",
        area: "Dilsukhnagar",
        nodeId: surgeNodeA.id,
        lng: surgeNodeA.lng,
        lat: surgeNodeA.lat,
        population: 1850,
        vulnerableShare: 0.79,
        itemCriticality: 0.94,
        hoursSinceLastDelivery: 9.0,
        requestedItems: { water: 600, food: 400, ors: 500, medicine: 150, blankets: 200 },
        status: "pending",
        urgencyScore: 0.95,
        assignedVehicleId: null,
      },
      {
        id: `DEM-SURGE-${Date.now()}-2`,
        name: "Bapu Ghat Stranded Camp",
        type: "shelter",
        area: "Bapu Ghat",
        nodeId: surgeNodeB.id,
        lng: surgeNodeB.lng,
        lat: surgeNodeB.lat,
        population: 1400,
        vulnerableShare: 0.68,
        itemCriticality: 0.86,
        hoursSinceLastDelivery: 7.2,
        requestedItems: { water: 500, food: 380, ors: 420, medicine: 90, blankets: 240 },
        status: "pending",
        urgencyScore: 0.89,
        assignedVehicleId: null,
      },
    ];

    const updatedDemand = [...surgeItems, ...state.demandPoints].sort(
      (a, b) => b.urgencyScore - a.urgencyScore
    );
    const surgeLog: SimLogEntry = {
      id: `inj-surge-${Date.now()}`,
      ts: tsLabel,
      agent: "DEMAND -> DISPATCH",
      agentColor: "#ff3d3d",
      message:
        "DISASTER INJECTED: Surge of 2 critical flood requests (Dilsukhnagar Surge Clinic, Bapu Ghat Stranded Camp).",
      reason: "Urgency re-ranked; queue updated",
      score: "0.95",
      severity: "critical",
    };

    set({
      demandPoints: updatedDemand,
      flashingAlert: "ALERT: SURGE OF NEW REQUESTS — DEMAND QUEUE RE-SCORED",
      lastActionNotice: "Surge injected: 2 new critical requests added to Demand Queue.",
      logs: [surgeLog, ...state.logs].slice(0, 60),
    });
  },

  applyParsedSupply: (depotId, bundle) => {
    const state = get();
    const tsLabel = formatSimTime(state.simTimeMin);
    const nextDepots = state.depots.map((d) =>
      d.id === depotId
        ? {
            ...d,
            inventory: {
              water: d.inventory.water + bundle.water,
              food: d.inventory.food + bundle.food,
              ors: d.inventory.ors + bundle.ors,
              medicine: d.inventory.medicine + bundle.medicine,
              blankets: d.inventory.blankets + bundle.blankets,
            },
          }
        : d
    );
    const logEntry: SimLogEntry = {
      id: `sup-parse-${Date.now()}`,
      ts: tsLabel,
      agent: "SUPPLY",
      agentColor: "#00ff9d",
      message: `Parsed supplier message into ${depotId}: +${bundle.water} H2O, +${bundle.food} Food, +${bundle.ors} ORS, +${bundle.medicine} Med, +${bundle.blankets} Blankets.`,
      reason: "Structured stock manifest applied",
      score: "0.94",
      severity: "info",
    };
    set({
      depots: nextDepots,
      lastActionNotice: `Supplier stock added to ${depotId}.`,
      logs: [logEntry, ...state.logs].slice(0, 60),
    });
  },

  approveAmberRoute: () => {
    const state = get();
    const tsLabel = formatSimTime(state.simTimeMin);
    const logEntry: SimLogEntry = {
      id: `cmd-app-${Date.now()}`,
      ts: tsLabel,
      agent: "COMMANDER",
      agentColor: "#00ff9d",
      message: "Approved amber corridor route (risk 0.62); saved 28 min delivery time.",
      reason: "Human-in-the-loop gate cleared (0.50–0.80)",
      score: "0.62",
      severity: "info",
    };
    set({
      approvalModalOpen: false,
      lastActionNotice: "Route approved: TRUCK-3 cleared for amber corridor.",
      logs: [logEntry, ...state.logs].slice(0, 60),
    });
  },

  rejectAmberRoute: () => {
    const state = get();
    const tsLabel = formatSimTime(state.simTimeMin);
    const logEntry: SimLogEntry = {
      id: `cmd-rej-${Date.now()}`,
      ts: tsLabel,
      agent: "COMMANDER -> ROUTING",
      agentColor: "#ffb300",
      message: "Rejected amber corridor route; Routing Agent enforcing dry-bypass detour.",
      reason: "Risk-averse commander override",
      score: "0.18",
      severity: "warn",
    };
    set({
      approvalModalOpen: false,
      reroutesCount: state.reroutesCount + 1,
      lastActionNotice: "Amber route rejected — dry-bypass detour enforced.",
      logs: [logEntry, ...state.logs].slice(0, 60),
    });
  },

  setSitrep: (sitrepText, sitrepMode) => set({ sitrepText, sitrepMode }),

  getSelectedZone: () => {
    const { selectedZoneId } = get();
    return (
      DISASTER_ZONES.find((z) => z.id === selectedZoneId) ?? DISASTER_ZONES[0]
    );
  },
}));
