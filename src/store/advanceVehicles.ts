import { computeDijkstraRoute } from "@/lib/routing";
import { DemandRuntime, Depot, ScenarioData, ScenarioEdge, ScenarioNode, SimLogEntry, VehicleRuntime } from "@/types/scenario";

interface AdvanceVehiclesArgs {
  scenario: ScenarioData;
  vehicles: VehicleRuntime[];
  nextDemand: DemandRuntime[];
  nextDepots: Depot[];
  nextEdgeRisks: Record<string, number>;
  nextSimTick: number;
  tickChanged: boolean;
  nextSimTimeMin: number;
  dtSimMin: number;
  tsLabel: string;
  nodeMap: Map<string, ScenarioNode>;
  edgeMap: Map<string, ScenarioEdge>;
  reroutesCount: number;
  timeLostMin: number;
  logs: SimLogEntry[];
}

export function advanceVehicles({ scenario, vehicles, nextDemand, nextDepots, nextEdgeRisks, nextSimTick, tickChanged, nextSimTimeMin, dtSimMin, tsLabel, nodeMap, edgeMap, reroutesCount: initialReroutesCount, timeLostMin: initialTimeLostMin, logs }: AdvanceVehiclesArgs) {
  let reroutesCount = initialReroutesCount;
  let timeLostMin = initialTimeLostMin;
  const newLogs = logs;
    const nextVehicles: VehicleRuntime[] = vehicles.map((veh) => {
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
            reroutesCount += 1;
            timeLostMin = Number((timeLostMin + delta).toFixed(1));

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
  return { vehicles: nextVehicles, reroutesCount, timeLostMin, logs: newLogs };
}
