import { z } from "zod";
import { readJsonBody, RequestBodyError } from "@/lib/requestBody";

const SitrepContextSchema = z.object({
  zoneName: z.string().trim().min(1).max(100).optional(),
  simTimeMin: z.number().finite().min(0).max(1_000_000).optional(),
  servedCount: z.number().int().min(0).max(10_000).optional(),
  totalDemand: z.number().int().min(0).max(10_000).optional(),
  reroutesCount: z.number().int().min(0).max(10_000).optional(),
  floodedBridges: z.number().int().min(0).max(100).optional(),
}).strict();

const SitrepRequestSchema = z.object({
  context: SitrepContextSchema.optional(),
}).strict();

type SitrepContext = z.infer<typeof SitrepContextSchema>;

function buildFallbackSitrep(context: SitrepContext = {}): string {
  const zone = context.zoneName ?? "Hyderabad Flood, India";
  const minutes = Math.floor(context.simTimeMin ?? 0);
  const served = context.servedCount ?? 0;
  const total = context.totalDemand ?? 10;
  const reroutes = context.reroutesCount ?? 0;
  const bridges = context.floodedBridges ?? 0;
  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  const remainder = String(minutes % 60).padStart(2, "0");

  return `SITREP [T+${hours}:${remainder}] ${zone}: ${served}/${total} demand points served; ${bridges} bridges flooded; ${reroutes} risk-aware reroutes active.`;
}

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await readJsonBody(request, 16 * 1024);
  } catch (error) {
    const status = error instanceof RequestBodyError ? error.status : 400;
    return Response.json({ ok: false, error: "Invalid request body." }, { status });
  }

  const parsed = SitrepRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ ok: false, error: "Invalid sitrep request." }, { status: 400 });
  }

  const context = parsed.data.context ?? {};
  const fallback = buildFallbackSitrep(context);
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!apiKey || !model) {
    return Response.json({ ok: true, mode: "fallback", text: fallback });
  }

  const minute = Math.floor(context.simTimeMin ?? 0);
  const prompt = [
    "Write one concise, factual tactical disaster-relief situation report.",
    "Use only the supplied facts. Do not invent conditions or recommendations.",
    `Zone: ${context.zoneName ?? "Hyderabad Flood, India"}.`,
    `Simulation time: T+${minute} minutes.`,
    `Demand points served: ${context.servedCount ?? 0}/${context.totalDemand ?? 10}.`,
    `Flooded bridges: ${context.floodedBridges ?? 0}.`,
    `Active risk-aware reroutes: ${context.reroutesCount ?? 0}.`,
    "Return plain text in one sentence.",
  ].join(" ");

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 120 },
        }),
        signal: AbortSignal.timeout(4_000),
      }
    );

    if (!response.ok) {
      return Response.json({ ok: true, mode: "fallback", text: fallback });
    }

    const data: unknown = await response.json();
    const responseSchema = z.object({
      candidates: z.array(z.object({
        content: z.object({
          parts: z.array(z.object({ text: z.string().optional() })).optional(),
        }).optional(),
      }).passthrough()).optional(),
    }).passthrough();
    const generated = responseSchema.safeParse(data).data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join(" ")
      .trim()
      .slice(0, 1000);

    if (!generated) {
      return Response.json({ ok: true, mode: "fallback", text: fallback });
    }

    return Response.json({ ok: true, mode: "llm", text: generated });
  } catch {
    return Response.json({ ok: true, mode: "fallback", text: fallback });
  }
}
