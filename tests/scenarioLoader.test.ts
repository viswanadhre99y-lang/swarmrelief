import { describe, expect, it } from "vitest";
import { computeDemandUrgency } from "../src/lib/scenarioLoader";
import type { DemandPoint } from "../src/types/scenario";

const demand = (overrides: Partial<DemandPoint> = {}): DemandPoint => ({
  id: "demand-1",
  name: "Test Shelter",
  type: "shelter",
  area: "Test area",
  nodeId: "N-1",
  lng: 0,
  lat: 0,
  population: 0,
  vulnerableShare: 0,
  itemCriticality: 0,
  hoursSinceLastDelivery: 0,
  requestedItems: { water: 0, food: 0, ors: 0, medicine: 0, blankets: 0 },
  ...overrides,
});

describe("computeDemandUrgency", () => {
  it("returns zero when all urgency factors are zero", () => {
    expect(computeDemandUrgency(demand())).toBe(0);
  });

  it("weights maximum normalized population at 0.35", () => {
    expect(computeDemandUrgency(demand({ population: 2200 }))).toBe(0.35);
  });

  it("weights a fully vulnerable share at 0.25", () => {
    expect(computeDemandUrgency(demand({ vulnerableShare: 1 }))).toBe(0.25);
  });

  it("weights maximum item criticality at 0.25", () => {
    expect(computeDemandUrgency(demand({ itemCriticality: 1 }))).toBe(0.25);
  });

  it("weights ten hours without delivery at 0.15", () => {
    expect(computeDemandUrgency(demand({ hoursSinceLastDelivery: 10 }))).toBe(0.15);
  });

  it("caps population normalization at 2200", () => {
    expect(computeDemandUrgency(demand({ population: 6000 }))).toBe(0.35);
  });

  it("caps waiting-time normalization at ten hours", () => {
    expect(computeDemandUrgency(demand({ hoursSinceLastDelivery: 100 }))).toBe(0.15);
  });

  it("sums the four weights to one at all maximum inputs", () => {
    expect(computeDemandUrgency(demand({
      population: 2200,
      vulnerableShare: 1,
      itemCriticality: 1,
      hoursSinceLastDelivery: 10,
    }))).toBe(1);
  });

  it("clamps negative contributions to a zero final score", () => {
    expect(computeDemandUrgency(demand({
      population: -100,
      vulnerableShare: -0.2,
      itemCriticality: -0.3,
      hoursSinceLastDelivery: -2,
    }))).toBe(0);
  });

  it("clamps an over-range combined score to one", () => {
    expect(computeDemandUrgency(demand({
      population: 2200,
      vulnerableShare: 2,
      itemCriticality: 2,
      hoursSinceLastDelivery: 10,
    }))).toBe(1);
  });

  it("rounds the final score to two decimal places", () => {
    const score = computeDemandUrgency(demand({
      population: 1100,
      vulnerableShare: 0.5,
      itemCriticality: 0.5,
      hoursSinceLastDelivery: 5,
    }));
    expect(score).toBe(0.5);
  });

  it("does not mutate the demand input", () => {
    const input = demand({ population: 1000, vulnerableShare: 0.4 });
    const before = structuredClone(input);
    computeDemandUrgency(input);
    expect(input).toEqual(before);
  });
});
