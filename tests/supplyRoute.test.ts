import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../src/app/api/llm/route";

const makeRequest = (body: string) => new Request("http://localhost/api/llm", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body,
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/llm supplier parsing", () => {
  it("rejects malformed JSON", async () => {
    expect((await POST(makeRequest("{"))).status).toBe(400);
  });

  it("rejects unsupported modes and invalid input", async () => {
    expect((await POST(makeRequest(JSON.stringify({ mode: "sitrep", text: "x" })))).status).toBe(400);
  });

  it("caps the request body at 16 KiB", async () => {
    expect((await POST(makeRequest(JSON.stringify({ mode: "parse_supply", text: "x".repeat(17_000) })))).status).toBe(413);
  });

  it("uses deterministic regex parsing when Gemini is not configured", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GEMINI_MODEL", "");
    const response = await POST(makeRequest(JSON.stringify({ mode: "parse_supply", text: "Send 600 water, 400 food kits, 50 ORS" })));
    const result = await response.json();
    expect(result.mode).toBe("fallback");
    expect(result.parsed).toMatchObject({ water: 600, food: 400, ors: 50, medicine: 0, blankets: 0 });
  });

  it("calls the environment-selected Gemini model and validates its JSON output", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only-key");
    vi.stubEnv("GEMINI_MODEL", "test-model");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({ water: 10, food: 20, ors: 0, medicine: 2, blankets: 1 }) }] } }],
    }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await POST(makeRequest(JSON.stringify({ mode: "parse_supply", text: "shipment" })));
    const result = await response.json();
    expect(result.mode).toBe("gemini");
    expect(result.parsed).toEqual({ water: 10, food: 20, ors: 0, medicine: 2, blankets: 1 });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("test-model:generateContent");
    expect(new Headers(init.headers).get("x-goog-api-key")).toBe("test-only-key");
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("falls back when Gemini output is invalid", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only-key");
    vi.stubEnv("GEMINI_MODEL", "test-model");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: "not json" }] } }],
    }), { status: 200, headers: { "content-type": "application/json" } })));
    const response = await POST(makeRequest(JSON.stringify({ mode: "parse_supply", text: "7 blankets" })));
    const result = await response.json();
    expect(result.mode).toBe("fallback");
    expect(result.parsed.blankets).toBe(7);
  });
});
