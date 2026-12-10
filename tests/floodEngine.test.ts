import { describe, expect, it } from "vitest";
import { getInterpolatedFloodRing, computeEdgeRisks } from "../src/lib/floodEngine";
import type { ScenarioData, ScenarioEdge } from "../src/types/scenario";

const ring = (offset: number): [number, number][] => [
  [offset, offset],
  [offset + 2, offset],
  [offset, offset + 2],
];

const edge = (id: string, options: Partial<ScenarioEdge> = {}): ScenarioEdge => ({
  id,
  name: id,
  from: "A",
  to: "B",
  roadClass: "arterial",
  distanceKm: 1,
  baseTimeMin: 10,
  floodProne: false,
  isBridgeOrUnderpass: false,
  ...options,
});

const scenario = (edges: ScenarioEdge[] = []): ScenarioData => ({
  id: "test",
  name: "Test Flood",
  corridor: "Test corridor",
  center: [0, 0],
  zoom: 8,
  nodes: [],
  edges,
  depots: [],
  demandPoints: [],
  vehicles: [],
  floodPolygons: {
    t0: [ring(0)],
    t60: [ring(6)],
    t120: [ring(12)],
    t180: [ring(18)],
  },
});

describe("getInterpolatedFloodRing", () => {
  it("returns the t0 ring at minute zero", () => {
    expect(getInterpolatedFloodRing(scenario(), 0)).toEqual(ring(0));
  });

  it("interpolates halfway from t0 to t60", () => {
    expect(getInterpolatedFloodRing(scenario(), 30)).toEqual(ring(3));
  });

  it("lands exactly on the t60 ring at minute 60", () => {
    expect(getInterpolatedFloodRing(scenario(), 60)).toEqual(ring(6));
  });

  it("interpolates halfway from t60 to t120", () => {
    expect(getInterpolatedFloodRing(scenario(), 90)).toEqual(ring(9));
  });

  it("lands exactly on the t120 ring at minute 120", () => {
    expect(getInterpolatedFloodRing(scenario(), 120)).toEqual(ring(12));
  });

  it("interpolates halfway from t120 to t180", () => {
    expect(getInterpolatedFloodRing(scenario(), 150)).toEqual(ring(15));
  });

  it("lands exactly on the t180 ring at minute 180", () => {
    expect(getInterpolatedFloodRing(scenario(), 180)).toEqual(ring(18));
  });

  it("clamps negative simulation time to t0", () => {
    expect(getInterpolatedFloodRing(scenario(), -30)).toEqual(ring(0));
  });

  it("clamps simulation time after 180 minutes to t180", () => {
    expect(getInterpolatedFloodRing(scenario(), 240)).toEqual(ring(18));
  });

  it("preserves the source ring vertex count", () => {
    expect(getInterpolatedFloodRing(scenario(), 45)).toHaveLength(3);
  });
});

describe("computeEdgeRisks", () => {
  it("assigns a low deterministic risk to dry roads at time zero", () => {
    expect(computeEdgeRisks(scenario([edge("dry")]), 0)).toEqual({ dry: 0.05 });
  });

  it("increases dry road risk to its forecast plateau", () => {
    expect(computeEdgeRisks(scenario([edge("dry")]), 120).dry).toBe(0.1);
    expect(computeEdgeRisks(scenario([edge("dry")]), 240).dry).toBe(0.1);
  });

  it("starts flood-prone bridges at the seeded baseline risk", () => {
    expect(computeEdgeRisks(scenario([edge("bridge", { floodProne: true, isBridgeOrUnderpass: true, roadClass: "bridge" })]), 0).bridge).toBe(0.22);
  });

  it("ramps the first bridge above the closure threshold by its trigger time", () => {
    const edges = [edge("bridge-1", { floodProne: true, isBridgeOrUnderpass: true, roadClass: "bridge" })];
    expect(computeEdgeRisks(scenario(edges), 16)["bridge-1"]).toBe(0.86);
  });

  it("assigns later bridge triggers in deterministic edge order", () => {
    const edges = [
      edge("bridge-1", { floodProne: true, isBridgeOrUnderpass: true, roadClass: "bridge" }),
      edge("bridge-2", { floodProne: true, isBridgeOrUnderpass: true, roadClass: "bridge" }),
    ];
    expect(computeEdgeRisks(scenario(edges), 16)["bridge-2"]).toBe(0.61);
    expect(computeEdgeRisks(scenario(edges), 26)["bridge-2"]).toBe(0.86);
  });

  it("uses the local-road base risk for flooded local roads", () => {
    expect(computeEdgeRisks(scenario([edge("local", { floodProne: true, roadClass: "local" })]), 60).local).toBe(0.72);
  });

  it("uses a lower base risk for other flooded roads", () => {
    expect(computeEdgeRisks(scenario([edge("arterial", { floodProne: true })]), 60).arterial).toBe(0.64);
  });

  it("keeps corridor risk capped at 0.76", () => {
    expect(computeEdgeRisks(scenario([edge("local", { floodProne: true, roadClass: "local" })]), 180).local).toBe(0.72);
  });

  it("clamps negative forecast time to the start risk", () => {
    expect(computeEdgeRisks(scenario([edge("local", { floodProne: true, roadClass: "local" })]), -10).local).toBe(0.24);
  });

  it("returns one risk value for each scenario edge", () => {
    const result = computeEdgeRisks(scenario([edge("a"), edge("b", { floodProne: true })]), 30);
    expect(Object.keys(result).sort()).toEqual(["a", "b"]);
  });
});
