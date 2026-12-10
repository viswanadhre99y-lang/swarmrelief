import { z } from "zod";
import { readJsonBody, RequestBodyError } from "@/lib/requestBody";

const SupplySchema = z.object({
  water: z.number().int().min(0).max(1_000_000),
  food: z.number().int().min(0).max(1_000_000),
  ors: z.number().int().min(0).max(1_000_000),
  medicine: z.number().int().min(0).max(1_000_000),
  blankets: z.number().int().min(0).max(1_000_000),
}).strict();

const ParseSupplyRequestSchema = z.object({
  mode: z.literal("parse_supply"),
  text: z.string().trim().min(1).max(12_000),
}).strict();

type ParsedSupply = z.infer<typeof SupplySchema>;

function regexParseSupplyText(raw: string): ParsedSupply {
  const lower = raw.toLowerCase();
  const extract = (patterns: RegExp[]): number => {
    for (const pattern of patterns) {
      const match = lower.match(pattern);
      const value = match?.[1] ? Number.parseInt(match[1].replace(/,/g, ""), 10) : 0;
      if (Number.isFinite(value) && value > 0) return Math.min(value, 1_000_000);
    }
    return 0;
  };

  return {
    water: extract([/(\d[\d,]*)\s*(?:l|liters?|bottles?|packs?)?\s*(?:of\s*)?(?:water|h2o)/, /water[:\s-]+(\d[\d,]*)/]),
    food: extract([/(\d[\d,]*)\s*(?:kits?|packets?|meals?|rations?)?\s*(?:of\s*)?(?:food|rations?)/, /food[:\s-]+(\d[\d,]*)/]),
    ors: extract([/(\d[\d,]*)\s*(?:sachets?|packs?)?\s*(?:of\s*)?ors/, /ors[:\s-]+(\d[\d,]*)/]),
    medicine: extract([/(\d[\d,]*)\s*(?:kits?|boxes?)?\s*(?:of\s*)?(?:meds?|medicine|trauma)/, /medicine[:\s-]+(\d[\d,]*)/]),
    blankets: extract([/(\d[\d,]*)\s*(?:pcs?)?\s*(?:of\s*)?blankets?/, /blankets?[:\s-]+(\d[\d,]*)/]),
  };
}

function fallback(text: string, reason: string): Response {
  return Response.json({
    ok: true,
    mode: "fallback",
    parsed: regexParseSupplyText(text),
    text: reason,
  });
}

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await readJsonBody(request, 16 * 1024);
  } catch (error) {
    const status = error instanceof RequestBodyError ? error.status : 400;
    return Response.json({ ok: false, error: "Invalid request body." }, { status });
  }

  const parsedRequest = ParseSupplyRequestSchema.safeParse(body);
  if (!parsedRequest.success) {
    return Response.json({ ok: false, error: "Invalid supplier message." }, { status: 400 });
  }

  const { text } = parsedRequest.data;
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!apiKey || !model) {
    return fallback(text, "Parsed via deterministic fallback (Gemini is not configured).");
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [{
              text: `Extract only the relief item quantities from this supplier message. Return a JSON object with integer values for water, food, ors, medicine, blankets. Use zero for missing items. Do not exceed 1000000 per value. Message: ${text}`,
            }],
          }],
          generationConfig: { temperature: 0, maxOutputTokens: 120, responseMimeType: "application/json" },
        }),
        signal: AbortSignal.timeout(4_000),
      }
    );
    if (!response.ok) return fallback(text, "Parsed via deterministic fallback (Gemini request failed).");

    const responseSchema = z.object({
      candidates: z.array(z.object({
        content: z.object({ parts: z.array(z.object({ text: z.string().optional() })).optional() }).optional(),
      }).passthrough()).optional(),
    }).passthrough();
    const raw: unknown = await response.json();
    const generated = responseSchema.safeParse(raw).data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "").join(" ").trim();
    if (!generated) return fallback(text, "Parsed via deterministic fallback (empty Gemini response).");

    let candidate: unknown;
    try {
      candidate = JSON.parse(generated.replace(/^```(?:json)?\s*|\s*```$/g, "")) as unknown;
    } catch {
      return fallback(text, "Parsed via deterministic fallback (invalid Gemini response).");
    }
    const parsed = SupplySchema.safeParse(candidate);
    if (!parsed.success) return fallback(text, "Parsed via deterministic fallback (invalid Gemini quantities).");
    return Response.json({ ok: true, mode: "gemini", parsed: parsed.data, text: "Parsed via Gemini API." });
  } catch {
    return fallback(text, "Parsed via deterministic fallback (Gemini timeout or error).");
  }
}
