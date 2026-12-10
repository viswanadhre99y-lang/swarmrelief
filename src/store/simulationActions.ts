import { computeEdgeRisks } from "@/lib/floodEngine";
import { SimLogEntry, ScenarioEdge, ScenarioNode } from "@/types/scenario";
import { SwarmGet, SwarmSet, SwarmState } from "./swarmTypes";
import { formatSimTime } from "./scenarioRuntime";
import { advanceVehicles } from "./advanceVehicles";

export function createSimulationActions(set: SwarmSet, get: SwarmGet): Pick<SwarmState, "stepSimulation"> {
  return {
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
    const nextReroutesCount = state.reroutesCount;
    const nextTimeLostMin = state.timeLostMin;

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

    const progress = advanceVehicles({
      scenario,
      vehicles: state.vehicles,
      nextDemand,
      nextDepots,
      nextEdgeRisks,
      nextSimTick,
      tickChanged,
      nextSimTimeMin,
      dtSimMin,
      tsLabel,
      nodeMap,
      edgeMap,
      reroutesCount: nextReroutesCount,
      timeLostMin: nextTimeLostMin,
      logs: newLogs,
    });
    const nextVehicles = progress.vehicles;
    const mergedLogs =
      progress.logs.length > 0
        ? [...progress.logs.reverse(), ...state.logs].slice(0, 60)
        : state.logs;


    set({
      simTimeMin: nextSimTimeMin,
      simTick: nextSimTick,
      depots: nextDepots,
      demandPoints: nextDemand,
      vehicles: nextVehicles,
      edgeRisks: nextEdgeRisks,
      floodedBridgeIds: nextFloodedBridges,
      reroutesCount: progress.reroutesCount,
      timeLostMin: progress.timeLostMin,
      logs: mergedLogs,
    });
  }
  };
}
