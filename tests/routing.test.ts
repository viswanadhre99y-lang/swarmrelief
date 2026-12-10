import { describe, expect, it } from "vitest";
import { computeDijkstraRoute } from "../src/lib/routing";
import type { ScenarioEdge, ScenarioNode } from "../src/types/scenario";

const node = (id: string, lng = 0, lat = 0): ScenarioNode => ({
  id,
  name: id,
  lng,
  lat,
  elevationM: 10,
  zone: "test",
});

const edge = (
  id: string,
  from: string,
  to: string,
  overrides: Partial<ScenarioEdge> = {}
): ScenarioEdge => ({
  id,
  name: id,
  from,
  to,
  roadClass: "local",
  distanceKm: 1,
  baseTimeMin: 10,
  floodProne: false,
  isBridgeOrUnderpass: false,
  ...overrides,
});

describe("computeDijkstraRoute", () => {
  it("returns null when the start node is absent", () => {
    expect(computeDijkstraRoute([node("B")], [], "A", "B")).toBeNull();
  });

  it("returns null when the destination node is absent", () => {
    expect(computeDijkstraRoute([node("A")], [], "A", "B")).toBeNull();
  });

  it("returns a zero-length route when start equals destination", () => {
    const result = computeDijkstraRoute([node("A", 77.1, 17.4)], [], "A", "A");
    expect(result).toMatchObject({
      nodeIds: ["A"],
      edgeIds: [],
      coordinates: [[77.1, 17.4]],
      totalTimeMin: 0,
      totalDistanceKm: 0,
      maxRisk: 0,
    });
  });

  it("returns null when the destination is disconnected", () => {
    expect(computeDijkstraRoute([node("A"), node("B")], [], "A", "B")).toBeNull();
  });

  it("chooses the lower-time path", () => {
    const result = computeDijkstraRoute(
      [node("A"), node("B"), node("C")],
      [edge("slow", "A", "B", { baseTimeMin: 20 }), edge("fast-1", "A", "C", { baseTimeMin: 4 }), edge("fast-2", "C", "B", { baseTimeMin: 4 })],
      "A",
      "B"
    );
    expect(result?.edgeIds).toEqual(["fast-1", "fast-2"]);
    expect(result?.totalTimeMin).toBe(8);
  });

  it("treats graph edges as traversable in either direction", () => {
    const result = computeDijkstraRoute([node("A"), node("B")], [edge("ab", "A", "B")], "B", "A");
    expect(result?.nodeIds).toEqual(["B", "A"]);
    expect(result?.edgeIds).toEqual(["ab"]);
  });

  it("blocks a land route over risk greater than 0.8", () => {
    const result = computeDijkstraRoute(
      [node("A"), node("B")],
      [edge("bridge", "A", "B", { isBridgeOrUnderpass: true, floodProne: true })],
      "A",
      "B",
      1,
      { bridge: 0.81 },
      "truck"
    );
    expect(result).toBeNull();
  });

  it("allows a land route at exactly the 0.8 block threshold", () => {
    const result = computeDijkstraRoute(
      [node("A"), node("B")],
      [edge("bridge", "A", "B", { isBridgeOrUnderpass: true, floodProne: true })],
      "A",
      "B",
      1,
      { bridge: 0.8 },
      "truck"
    );
    expect(result?.edgeIds).toEqual(["bridge"]);
  });

  it("also blocks high-risk edges for 4x4 vehicles", () => {
    const result = computeDijkstraRoute(
      [node("A"), node("B")],
      [edge("ford", "A", "B", { floodProne: true })],
      "A",
      "B",
      1,
      { ford: 0.9 },
      "4x4"
    );
    expect(result).toBeNull();
  });

  it("allows boats to traverse a high-risk bridge", () => {
    const result = computeDijkstraRoute(
      [node("A"), node("B")],
      [edge("bridge", "A", "B", { floodProne: true, isBridgeOrUnderpass: true })],
      "A",
      "B",
      1,
      { bridge: 0.95 },
      "boat"
    );
    expect(result?.edgeIds).toEqual(["bridge"]);
    expect(result?.maxRisk).toBe(0.95);
  });

  it("uses risk-weighted cost when choosing a route", () => {
    const result = computeDijkstraRoute(
      [node("A"), node("B"), node("C")],
      [
        edge("risky", "A", "B", { baseTimeMin: 10 }),
        edge("safe-1", "A", "C", { baseTimeMin: 12 }),
        edge("safe-2", "C", "B", { baseTimeMin: 12 }),
      ],
      "A",
      "B",
      1,
      { risky: 0.5 }
    );
    expect(result?.edgeIds).toEqual(["safe-1", "safe-2"]);
  });

  it("applies the boat's reduced risk penalty during route selection", () => {
    const graphNodes = [node("A"), node("B"), node("C")];
    const graphEdges = [
      edge("wet-direct", "A", "B", { baseTimeMin: 10, floodProne: true }),
      edge("dry-1", "A", "C", { baseTimeMin: 10 }),
      edge("dry-2", "C", "B", { baseTimeMin: 10 }),
    ];
    const risks = { "wet-direct": 0.5 };
    expect(computeDijkstraRoute(graphNodes, graphEdges, "A", "B", 1, risks, "truck")?.edgeIds)
      .toEqual(["dry-1", "dry-2"]);
    expect(computeDijkstraRoute(graphNodes, graphEdges, "A", "B", 1, risks, "boat")?.edgeIds)
      .toEqual(["wet-direct"]);
  });

  it("scales reported travel time by the vehicle speed multiplier", () => {
    const nodes = [node("A"), node("B")];
    const edges = [edge("ab", "A", "B", { baseTimeMin: 12 })];
    expect(computeDijkstraRoute(nodes, edges, "A", "B", 2)?.totalTimeMin).toBe(6);
  });

  it("uses a minimum speed divisor for zero or negative multipliers", () => {
    const nodes = [node("A"), node("B")];
    const edges = [edge("ab", "A", "B", { baseTimeMin: 12 })];
    expect(computeDijkstraRoute(nodes, edges, "A", "B", 0)?.totalTimeMin).toBe(48);
    expect(computeDijkstraRoute(nodes, edges, "A", "B", -2)?.totalTimeMin).toBe(48);
  });

  it("sums distance and records the maximum route risk", () => {
    const result = computeDijkstraRoute(
      [node("A"), node("B"), node("C")],
      [edge("ab", "A", "B", { distanceKm: 1.234 }), edge("bc", "B", "C", { distanceKm: 2.345 })],
      "A",
      "C",
      1,
      { ab: 0.2, bc: 0.6 }
    );
    expect(result?.totalDistanceKm).toBe(3.58);
    expect(result?.maxRisk).toBe(0.6);
  });

  it("returns route coordinates in longitude-latitude order", () => {
    const result = computeDijkstraRoute(
      [node("A", 77.5, 17.2), node("B", 78.1, 17.8)],
      [edge("ab", "A", "B")],
      "A",
      "B"
    );
    expect(result?.coordinates).toEqual([[77.5, 17.2], [78.1, 17.8]]);
  });

  it("defaults missing edge-risk entries to zero", () => {
    const result = computeDijkstraRoute([node("A"), node("B")], [edge("ab", "A", "B")], "A", "B");
    expect(result?.maxRisk).toBe(0);
  });

  it("keeps a deterministic path for equal-cost choices", () => {
    const result = computeDijkstraRoute(
      [node("A"), node("B"), node("C"), node("D")],
      [edge("ab", "A", "B"), edge("bd", "B", "D"), edge("ac", "A", "C"), edge("cd", "C", "D")],
      "A",
      "D"
    );
    expect(result?.edgeIds).toEqual(["ab", "bd"]);
  });
});
