import { NextRequest, NextResponse } from "next/server";

interface LlmRequestBody {
  mode: "sitrep" | "parse_supply";
  context?: {
    zoneName?: string;
    simTimeMin?: number;
    servedCount?: number;
    totalDemand?: number;
    reroutesCount?: number;
    floodedBridges?: number;
  };
  text?: string;
}

interface ParsedSupply {
  water: number;
  food: number;
  ors: number;
  medicine: number;
  blankets: number;
}

function regexParseSupplyText(raw: string): ParsedSupply {
  const lower = raw.toLowerCase();
  const extract = (patterns: RegExp[]): number => {
    for (const re of patterns) {
      const m = lower.match(re);
      if (m && m[1]) {
        const val = parseInt(m[1].replace(/,/g, ""), 10);
        if (!Number.isNaN(val) && val > 0) return val;
      }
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

function buildFallbackSitrep(ctx: LlmRequestBody["context"]): string {
  const zone = ctx?.zoneName ?? "Hyderabad Flood, India";
  const mins = Math.floor(ctx?.simTimeMin ?? 0);
  const served = ctx?.servedCount ?? 0;
  const total = ctx?.totalDemand ?? 10;
  const reroutes = ctx?.reroutesCount ?? 0;
  const bridges = ctx?.floodedBridges ?? 0;
  return `SITREP [T+${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}] ${zone}: ${served}/${total} demand points served; ${bridges} Musi bridges flooded; ${reroutes} risk-aware reroutes active.`;
}

export async function POST(req: NextRequest) {
  let body: LlmRequestBody;
  try {
    body = (await req.json()) as LlmRequestBody;
  } catch {
    return NextResponse.json(
      { ok: false, mode: "fallback", text: "Invalid request payload." },
      { status: 400 }
    );
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    if (body.mode === "parse_supply") {
      const parsed = regexParseSupplyText(body.text ?? "");
      return NextResponse.json({
        ok: true,
        mode: "fallback",
        parsed,
        text: "Parsed via deterministic regex fallback (no LLM key configured).",
      });
    }
    return NextResponse.json({
      ok: true,
      mode: "fallback",
      text: buildFallbackSitrep(body.context),
    });
  }

  try {
    const prompt =
      body.mode === "parse_supply"
        ? `Extract relief stock quantities as JSON {"water":number,"food":number,"ors":number,"medicine":number,"blankets":number} from this supplier message. Return ONLY JSON.\nMessage: ${body.text ?? ""}`
        : `Write a crisp 1-sentence tactical disaster relief sitrep for ${body.context?.zoneName ?? "Hyderabad"} at T+${Math.floor(body.context?.simTimeMin ?? 0)} min: ${body.context?.servedCount ?? 0}/${body.context?.totalDemand ?? 10} served, ${body.context?.floodedBridges ?? 0} bridges flooded, ${body.context?.reroutesCount ?? 0} reroutes.`;

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-3-5-haiku-latest",
        max_tokens: 180,
        messages: [{ role: "user", content: prompt }],
      }),
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) {
      throw new Error(`Anthropic HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };
    const rawText =
      data.content?.find((c) => c.type === "text")?.text?.trim() ?? "";

    if (body.mode === "parse_supply") {
      try {
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        const parsed = jsonMatch
          ? (JSON.parse(jsonMatch[0]) as ParsedSupply)
          : regexParseSupplyText(body.text ?? "");
        return NextResponse.json({
          ok: true,
          mode: "llm",
          parsed,
          text: "Parsed via Claude API.",
        });
      } catch {
        return NextResponse.json({
          ok: true,
          mode: "fallback",
          parsed: regexParseSupplyText(body.text ?? ""),
          text: "Parsed via regex fallback.",
        });
      }
    }

    return NextResponse.json({
      ok: true,
      mode: "llm",
      text: rawText || buildFallbackSitrep(body.context),
    });
  } catch {
    if (body.mode === "parse_supply") {
      return NextResponse.json({
        ok: true,
        mode: "fallback",
        parsed: regexParseSupplyText(body.text ?? ""),
        text: "Parsed via regex fallback (LLM timeout/error).",
      });
    }
    return NextResponse.json({
      ok: true,
      mode: "fallback",
      text: buildFallbackSitrep(body.context),
    });
  }
}
