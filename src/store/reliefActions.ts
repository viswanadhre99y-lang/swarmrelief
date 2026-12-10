import { SimLogEntry } from "@/types/scenario";
import { SwarmGet, SwarmSet, SwarmState } from "./swarmTypes";
import { formatSimTime } from "./scenarioRuntime";

export function createReliefActions(set: SwarmSet, get: SwarmGet): Pick<SwarmState, "applyParsedSupply" | "approveAmberRoute" | "rejectAmberRoute"> {
  return {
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
  }
  };
}
