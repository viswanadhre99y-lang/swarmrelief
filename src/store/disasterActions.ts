import { computeDijkstraRoute } from "@/lib/routing";
import { DemandRuntime, SimLogEntry } from "@/types/scenario";
import { SwarmGet, SwarmSet, SwarmState } from "./swarmTypes";
import { formatSimTime } from "./scenarioRuntime";

export function createDisasterActions(set: SwarmSet, get: SwarmGet): Pick<SwarmState, "injectDisaster"> {
  return {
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
  }
  };
}
