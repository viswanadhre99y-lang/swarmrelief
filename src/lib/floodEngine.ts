import { ScenarioData } from "@/types/scenario";

/**
 * Linearly interpolates between t0 -> t60 -> t120 -> t180 flood polygons.
 */
export function getInterpolatedFloodRing(
  scenario: ScenarioData,
  simTimeMin: number
): [number, number][] {
  const { t0, t60, t120, t180 } = scenario.floodPolygons;
  const clamped = Math.max(0, Math.min(180, simTimeMin));

  let fromRing = t0[0];
  let toRing = t60[0];
  let alpha = 0;

  if (clamped < 60) {
    fromRing = t0[0];
    toRing = t60[0];
    alpha = clamped / 60;
  } else if (clamped < 120) {
    fromRing = t60[0];
    toRing = t120[0];
    alpha = (clamped - 60) / 60;
  } else {
    fromRing = t120[0];
    toRing = t180[0];
    alpha = (clamped - 120) / 60;
  }

  return fromRing.map((pt, idx) => {
    const target = toRing[idx] ?? pt;
    return [
      pt[0] + (target[0] - pt[0]) * alpha,
      pt[1] + (target[1] - pt[1]) * alpha,
    ];
  });
}

/**
 * Deterministic Sensing Agent risk score (0..1) per road edge at simTimeMin.
 */
export function computeEdgeRisks(
  scenario: ScenarioData,
  simTimeMin: number
): Record<string, number> {
  const tNorm = Math.max(0, Math.min(1, simTimeMin / 60));
  const tLate = Math.max(0, Math.min(1, simTimeMin / 120));
  const risks: Record<string, number> = {};

  let bridgeOrder = 0;
  for (const edge of scenario.edges) {
    if (!edge.floodProne) {
      risks[edge.id] = Number((0.05 + 0.05 * tLate).toFixed(2));
      continue;
    }

    if (edge.isBridgeOrUnderpass) {
      // Stagger the 3 Musi bridges crossing 0.80 at T+16, T+26, T+36
      const triggerMin = 16 + bridgeOrder * 10;
      bridgeOrder += 1;
      const progress = Math.max(0, Math.min(1, simTimeMin / triggerMin));
      const risk = Math.min(0.96, 0.22 + progress * 0.64);
      risks[edge.id] = Number(risk.toFixed(2));
      continue;
    }

    // Low-lying Musi corridor roads rise into amber (0.50 - 0.74)
    const base = edge.roadClass === "local" ? 0.24 : 0.16;
    const risk = Math.min(0.76, base + tNorm * 0.48);
    risks[edge.id] = Number(risk.toFixed(2));
  }

  return risks;
}
