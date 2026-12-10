# SwarmRelief

SwarmRelief is a deterministic disaster-relief coordination demo for flood response. It models how a small fleet can deliver critical supplies to shelters and hospitals while roads and bridges become unsafe. The command center combines demand prioritization, depot inventory, vehicle dispatch, flood-risk routing, human approval for amber-risk routes, and an activity log. The simulation is intended to make response decisions inspectable and repeatable; it is not an operational emergency-response system.

## Six agents

1. **Sensing Agent** — reads seeded flood shapes over the simulation timeline and estimates road-edge and bridge risk.
2. **Demand Agent** — scores relief requests using population, vulnerability, item criticality, and delivery wait time.
3. **Supply Agent** — matches requested goods to depot inventory and handles parsed supplier updates.
4. **Routing Agent** — calculates risk-aware routes, rejects unsafe edges, and replans when conditions change.
5. **Dispatch Agent** — assigns urgent requests to the nearest feasible vehicle with enough capacity.
6. **Commander Agent** — presents situation reports and holds amber-risk routes for human approval.

The agents use deterministic rules for the simulation. The situation-report endpoint can call Gemini when configured and uses a deterministic template when the key is unavailable or the request fails.

## Problem statement mapped to features

| Problem statement | Implemented feature | Main files |
| --- | --- | --- |
| Monitor weather | Open-Meteo live conditions with a seeded offline fallback and source badge | `src/components/regional/LiveWeatherPanel.tsx` |
| Monitor vehicles | Live vehicle positions, status, target, and ETA | `src/components/regional/RegionalMap.tsx`, `src/components/regional/RegionalCommandView.tsx` |
| Find supplies | Demand scoring, depot inventory, and supplier-message parsing | `src/lib/scenarioLoader.ts`, `src/app/api/llm/route.ts`, `src/components/regional/RegionalCommandView.tsx` |
| Pick safe routes | Flood forecasting, edge-risk calculation, vehicle-aware routing, and reroutes | `src/lib/floodEngine.ts`, `src/lib/routing.ts`, `src/store/swarmStore.ts` |
| Coordinate through specialised agents | Six named agents with live status, activity log, approval gate, and sitrep | `src/data/zones.ts`, `src/components/regional/RegionalCommandView.tsx`, `src/app/api/sitrep/route.ts` |

## Architecture

- `src/app/` contains the Next.js page, API route handlers, and shared styles.
- `src/components/` contains the globe, command center, map, and HUD panels.
- `src/data/` stores deterministic zone and agent seed data.
- `src/lib/` contains flood, routing, demand, and bounded API-body utilities.
- `src/store/` contains the Zustand simulation state and dispatch actions.
- `src/types/` contains shared scenario and runtime types.

## Google services

- **Gemini API** — optional situation-report generation and supplier-message parsing. The server reads `GEMINI_API_KEY` and `GEMINI_MODEL` from the runtime environment.
- **Google Cloud Run** — target container runtime for the included standalone Docker image.

Weather data is read from Open-Meteo, and map tiles are provided by the configured map source; neither is a Google service.

## Run locally

Requirements: Node.js 22 and npm.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open <http://localhost:3000>. The app works without Gemini credentials and displays deterministic sitrep/supply parsing fallbacks plus seeded weather when Open-Meteo is unavailable. Set `GEMINI_API_KEY` and `GEMINI_MODEL` in `.env.local` to enable Gemini sitreps and supplier-message parsing. Keep real keys out of source control.

## Checks

```sh
npx tsc --noEmit
npm run lint
npm test
npm run build
```

The Vitest suite covers routing, flood-risk calculations, demand urgency/scenario loading, and the situation-report API fallback and validation behavior.

## Build and run the container

The `Dockerfile` builds Next.js in standalone mode and listens on port 8080, as expected by Cloud Run.

```sh
docker build -t swarmrelief .
docker run --rm -p 8080:8080 -e GEMINI_API_KEY="$GEMINI_API_KEY" swarmrelief
```

For Cloud Run, deploy the built image and configure `GEMINI_API_KEY` as a runtime secret or environment variable in the service settings. Do not bake secrets into the image.
