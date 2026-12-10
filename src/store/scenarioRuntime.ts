import { computeEdgeRisks } from "@/lib/floodEngine";
import { computeDijkstraRoute } from "@/lib/routing";
import { computeDemandUrgency, getScenarioData } from "@/lib/scenarioLoader";
import { DemandRuntime, Depot, ScenarioData, ScenarioEdge, ScenarioNode, SimLogEntry, VehicleRuntime } from "@/types/scenario";

export function formatSimTime(simTimeMin: number): string {
  const total = Math.max(0, Math.floor(simTimeMin));
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `T+${hh}:${mm}`;
}

export function buildScenarioRuntime(zoneId: string): {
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

