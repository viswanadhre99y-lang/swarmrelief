import { ScenarioEdge, ScenarioNode } from "@/types/scenario";

export interface DijkstraResult {
  nodeIds: string[];
  edgeIds: string[];
  coordinates: [number, number][];
  totalTimeMin: number;
  totalDistanceKm: number;
}

interface AdjEntry {
  to: string;
  edge: ScenarioEdge;
}

/**
 * Deterministic Dijkstra shortest path over the scenario road graph.
 * In Step 5, minimizes base travel time / speedMultiplier.
 */
export function computeDijkstraRoute(
  nodes: ScenarioNode[],
  edges: ScenarioEdge[],
  startNodeId: string,
  endNodeId: string,
  speedMultiplier = 1
): DijkstraResult | null {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  if (!nodeMap.has(startNodeId) || !nodeMap.has(endNodeId)) return null;

  if (startNodeId === endNodeId) {
    const n = nodeMap.get(startNodeId)!;
    return {
      nodeIds: [startNodeId],
      edgeIds: [],
      coordinates: [[n.lng, n.lat]],
      totalTimeMin: 0,
      totalDistanceKm: 0,
    };
  }

  const adj = new Map<string, AdjEntry[]>();
  for (const n of nodes) adj.set(n.id, []);
  for (const edge of edges) {
    adj.get(edge.from)?.push({ to: edge.to, edge });
    adj.get(edge.to)?.push({ to: edge.from, edge });
  }

  const dist = new Map<string, number>();
  const prevNode = new Map<string, string>();
  const prevEdge = new Map<string, ScenarioEdge>();
  const visited = new Set<string>();

  for (const n of nodes) dist.set(n.id, Infinity);
  dist.set(startNodeId, 0);

  while (visited.size < nodes.length) {
    let bestId: string | null = null;
    let bestCost = Infinity;

    for (const [id, cost] of dist.entries()) {
      if (!visited.has(id) && cost < bestCost) {
        bestCost = cost;
        bestId = id;
      }
    }

    if (!bestId || bestCost === Infinity) break;
    if (bestId === endNodeId) break;

    visited.add(bestId);
    const neighbors = adj.get(bestId) ?? [];

    for (const { to, edge } of neighbors) {
      if (visited.has(to)) continue;
      const stepTime = edge.baseTimeMin / Math.max(0.25, speedMultiplier);
      const alt = bestCost + stepTime;
      if (alt < (dist.get(to) ?? Infinity)) {
        dist.set(to, alt);
        prevNode.set(to, bestId);
        prevEdge.set(to, edge);
      }
    }
  }

  if (!prevNode.has(endNodeId)) return null;

  const nodeIds: string[] = [];
  const edgeIds: string[] = [];
  let totalDistanceKm = 0;
  let cur: string | undefined = endNodeId;

  while (cur) {
    nodeIds.unshift(cur);
    const edge = prevEdge.get(cur);
    if (edge) {
      edgeIds.unshift(edge.id);
      totalDistanceKm += edge.distanceKm;
    }
    cur = prevNode.get(cur);
  }

  const coordinates: [number, number][] = nodeIds.map((id) => {
    const n = nodeMap.get(id)!;
    return [n.lng, n.lat];
  });

  return {
    nodeIds,
    edgeIds,
    coordinates,
    totalTimeMin: Number((dist.get(endNodeId) ?? 0).toFixed(1)),
    totalDistanceKm: Number(totalDistanceKm.toFixed(2)),
  };
}
