"use client";

import { useState } from "react";
import { z } from "zod";
import { HudPanel } from "@/components/hud/HudPanel";
import { useSwarmStore } from "@/store/swarmStore";
import { DemandRuntime, Depot, ScenarioData, VehicleRuntime } from "@/types/scenario";
import { LiveWeatherPanel } from "./LiveWeatherPanel";

const SupplyBundleSchema = z.object({
  water: z.number().int().min(0), food: z.number().int().min(0), ors: z.number().int().min(0),
  medicine: z.number().int().min(0), blankets: z.number().int().min(0),
}).strict();

function vehicleStatusBadge(status: VehicleRuntime["status"]) {
  if (status === "en_route") return { label: "EN ROUTE", cls: "border-[#00e5ff]/55 bg-[#00e5ff]/15 text-[#00e5ff]" };
  if (status === "delivering") return { label: "DELIVERING", cls: "border-[#00ff9d]/55 bg-[#00ff9d]/15 text-[#00ff9d]" };
  return { label: "IDLE", cls: "border-[#c8f7ff]/30 bg-[#c8f7ff]/10 text-[#a7c4cd]" };
}

interface OperationsPanelProps {
  scenario: ScenarioData;
  depots: Depot[];
  demandPoints: DemandRuntime[];
  vehicles: VehicleRuntime[];
}

export function OperationsPanel({ scenario, depots, demandPoints, vehicles }: OperationsPanelProps) {
  const rightTab = useSwarmStore((state) => state.rightTab);
  const setRightTab = useSwarmStore((state) => state.setRightTab);
  const applyParsedSupply = useSwarmStore((state) => state.applyParsedSupply);
  const setLastActionNotice = useSwarmStore((state) => state.setLastActionNotice);
  const [expandedDemandId, setExpandedDemandId] = useState<string | null>(null);
  const [supplierMsg, setSupplierMsg] = useState("");
  const [parsingSupply, setParsingSupply] = useState(false);

  const handleParseSupply = async () => {
    const trimmed = supplierMsg.trim();
    if (!trimmed || parsingSupply) return;
    setParsingSupply(true);
    try {
      const response = await fetch("/api/llm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "parse_supply", text: trimmed }),
      });
      const parsed = z.object({ parsed: SupplyBundleSchema.optional() }).safeParse(await response.json());
      if (parsed.success && parsed.data.parsed) {
        applyParsedSupply(depots[0]?.id ?? "DEP-NORTH", parsed.data.parsed);
        setSupplierMsg("");
      } else {
        setLastActionNotice("Supplier parser returned invalid quantities.");
      }
    } catch {
      setLastActionNotice("Unable to parse supplier message.");
    } finally {
      setParsingSupply(false);
    }
  };

  return (
        <HudPanel
          title="Operations"
          direction="right"
          delay={0.12}
          className="flex flex-col min-h-0"
          headerRight={
            <nav aria-label="Operations panels">
            <div className="flex gap-1 font-mono text-[10px]" role="tablist">
              {(
                [
                  {
                    id: "demand",
                    label: `DEMAND (${demandPoints.length})`,
                    aria: "Demand Queue tab",
                  },
                  {
                    id: "fleet",
                    label: `FLEET (${vehicles.length})`,
                    aria: "Fleet tab",
                  },
                  {
                    id: "inventory",
                    label: `STOCK (${depots.length})`,
                    aria: "Inventory Stock tab",
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-label={tab.aria}
                  aria-selected={rightTab === tab.id}
                  onClick={() => setRightTab(tab.id)}
                  className={`rounded-[2px] border px-2 py-0.5 transition-colors cursor-pointer ${
                    rightTab === tab.id
                      ? "border-[#00e5ff] bg-[#00e5ff]/20 text-[#00e5ff] font-bold"
                      : "border-[#00e5ff]/20 text-[#a7c4cd] hover:text-[#c8f7ff]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            </nav>
          }
          bodyClassName="flex-1 overflow-y-auto hud-scroll p-2.5 space-y-2"
        >
          <LiveWeatherPanel latitude={scenario.center[1]} longitude={scenario.center[0]} />

          {rightTab === "demand" &&
            demandPoints.map((item) => {
              const statusColor =
                item.status === "served"
                  ? "border-[#00ff9d]/50 bg-[#00ff9d]/15 text-[#00ff9d]"
                  : item.status === "assigned"
                    ? "border-[#00e5ff]/50 bg-[#00e5ff]/15 text-[#00e5ff]"
                    : "border-[#ffb300]/50 bg-[#ffb300]/15 text-[#ffb300]";
              const isExpanded = expandedDemandId === item.id;
              const popNorm = Math.min(1, item.population / 2200).toFixed(2);
              const waitNorm = Math.min(1, item.hoursSinceLastDelivery / 10).toFixed(2);

              return (
                <div
                  key={item.id}
                  className="rounded-[3px] border border-[#00e5ff]/22 bg-[#020814]/75 p-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-display text-[11px] font-bold text-[#c8f7ff] truncate">
                        {item.name}
                      </div>
                      <div className="font-sans text-xs text-[#a7c4cd]">
                        {item.type.toUpperCase()} • {item.area} • Pop{" "}
                        {item.population.toLocaleString("en-US")} (
                        {Math.round(item.vulnerableShare * 100)}% vuln)
                      </div>
                    </div>
                    <span className="shrink-0 rounded-[2px] border border-[#ff3d3d]/45 bg-[#ff3d3d]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#ff3d3d]">
                      {item.urgencyScore.toFixed(2)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[10px] text-[#a7c4cd]">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedDemandId(isExpanded ? null : item.id)
                      }
                      aria-label={`Explain urgency score for ${item.name}`}
                      className="rounded-[2px] border border-[#00e5ff]/30 px-1.5 py-0.5 text-[9px] text-[#00e5ff] hover:bg-[#00e5ff]/15 cursor-pointer"
                    >
                      {isExpanded ? "HIDE FORMULA" : "EXPLAIN"}
                    </button>
                    <span
                      className={`shrink-0 rounded-[2px] border px-1.5 py-0.5 font-bold uppercase ${statusColor}`}
                    >
                      {item.status}
                    </span>
                  </div>
                  {isExpanded && (
                    <div className="mt-2 rounded-[2px] border border-[#00e5ff]/20 bg-[#02060d]/90 p-1.5 font-mono text-[9.5px] text-[#a7c4cd]">
                      0.35*{popNorm} (pop) + 0.25*{item.vulnerableShare.toFixed(2)}{" "}
                      (vuln) + 0.25*{item.itemCriticality.toFixed(2)} (crit) + 0.15*
                      {waitNorm} (wait) ={" "}
                      <span className="text-[#00ff9d] font-bold">
                        {item.urgencyScore.toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}

          {rightTab === "fleet" &&
            vehicles.map((unit) => {
              const badge = vehicleStatusBadge(unit.status);
              return (
                <div
                  key={unit.id}
                  className="rounded-[3px] border border-[#00e5ff]/22 bg-[#020814]/75 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold text-[#00e5ff]">
                      {unit.callsign}{" "}
                      <span className="font-mono text-[10px] text-[#a7c4cd]">
                        ({unit.type.toUpperCase()} • CAP {unit.capacity})
                      </span>
                    </span>
                    <span
                      className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-bold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[10px] text-[#a7c4cd]">
                    <span className="truncate">
                      {unit.targetDemandName
                        ? `→ ${unit.targetDemandName}`
                        : `Staged at ${unit.nodeId}`}
                    </span>
                    <span className="shrink-0 text-[#00ff9d]">
                      {unit.status === "en_route"
                        ? `ETA ${unit.etaMin.toFixed(1)}m`
                        : unit.status === "delivering"
                          ? `UNLOAD ${unit.deliveringRemainingMin.toFixed(1)}m`
                          : `DONE ${unit.deliveriesCompleted}`}
                    </span>
                  </div>
                </div>
              );
            })}

          {rightTab === "inventory" && (
            <div className="space-y-2.5">
              {depots.map((depot, idx) => (
                <div
                  key={depot.id}
                  className="rounded-[3px] border border-[#00e5ff]/22 bg-[#020814]/75 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-[11px] font-bold text-[#00ff9d] truncate">
                      {depot.name}
                    </span>
                    <span className="font-mono text-[10px] text-[#00e5ff]">
                      CONF {96 - idx * 2}%
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-5 gap-1 font-mono text-[10px] text-center">
                    <div className="rounded-[2px] bg-[#02060d]/85 p-1 border border-[#00e5ff]/15">
                      <div className="text-[#a7c4cd]">H2O</div>
                      <div className="font-bold text-[#00e5ff]">{depot.inventory.water}</div>
                    </div>
                    <div className="rounded-[2px] bg-[#02060d]/85 p-1 border border-[#00e5ff]/15">
                      <div className="text-[#a7c4cd]">FOOD</div>
                      <div className="font-bold text-[#00e5ff]">{depot.inventory.food}</div>
                    </div>
                    <div className="rounded-[2px] bg-[#02060d]/85 p-1 border border-[#00e5ff]/15">
                      <div className="text-[#a7c4cd]">ORS</div>
                      <div className="font-bold text-[#00ff9d]">{depot.inventory.ors}</div>
                    </div>
                    <div className="rounded-[2px] bg-[#02060d]/85 p-1 border border-[#00e5ff]/15">
                      <div className="text-[#a7c4cd]">MED</div>
                      <div className="font-bold text-[#ffb300]">{depot.inventory.medicine}</div>
                    </div>
                    <div className="rounded-[2px] bg-[#02060d]/85 p-1 border border-[#00e5ff]/15">
                      <div className="text-[#a7c4cd]">BLNK</div>
                      <div className="font-bold text-[#c8f7ff]">{depot.inventory.blankets}</div>
                    </div>
                  </div>
                  {depot.inventory.ors < 2500 && (
                    <p className="mt-1.5 font-mono text-[9.5px] text-[#ffb300]">
                      SUBSTITUTION: Low ORS → suggest Water Purification Tablets
                    </p>
                  )}
                </div>
              ))}

              {/* Step 9: Paste messy supplier message box */}
              <div className="rounded-[3px] border border-[#00e5ff]/30 bg-[#020814]/85 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-display text-[10px] font-bold tracking-wider text-[#00e5ff] uppercase">
                    SUPPLY AGENT PARSER
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSupplierMsg(
                        "Sending 600 water, 400 food kits, 350 ORS, 80 medicine, 150 blankets to Secunderabad"
                      )
                    }
                    aria-label="Load sample supplier message"
                    className="font-mono text-[9.5px] text-[#00ff9d] hover:underline cursor-pointer"
                  >
                    LOAD SAMPLE
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={supplierMsg}
                  onChange={(e) => setSupplierMsg(e.target.value)}
                  placeholder="Paste messy supplier message (e.g. 500 water, 200 ORS)..."
                  aria-label="Paste messy supplier message"
                  className="mt-1.5 w-full rounded-[2px] border border-[#00e5ff]/25 bg-[#02060d] p-1.5 font-mono text-[10px] text-[#c8f7ff] outline-none focus:border-[#00e5ff]"
                />
                <button
                  type="button"
                  onClick={handleParseSupply}
                  disabled={parsingSupply || !supplierMsg.trim()}
                  aria-label="Parse supplier message"
                  className="mt-1.5 w-full rounded-[2px] border border-[#00ff9d]/55 bg-[#00ff9d]/15 py-1 font-mono text-[10px] font-bold text-[#00ff9d] hover:bg-[#00ff9d]/25 disabled:opacity-45 cursor-pointer"
                >
                  {parsingSupply ? "PARSING..." : "PARSE & ADD TO DEPOT"}
                </button>
              </div>
            </div>
          )}
        </HudPanel>
  );
}
