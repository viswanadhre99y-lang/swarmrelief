import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../src/app/api/sitrep/route";

const makeRequest = (body: string) => new Request("http://localhost/api/sitrep", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body,
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/sitrep", () => {
  it("returns 400 for malformed JSON", async () => {
    const response = await POST(makeRequest("{"));
    expect(response.status).toBe(400);
  });

  it("rejects unsupported fields and invalid ranges", async () => {
    const response = await POST(makeRequest(JSON.stringify({
      context: { simTimeMin: -1, apiKey: "should-not-be-accepted" },
    })));
    expect(response.status).toBe(400);
  });

  it("returns a deterministic template when the Gemini key is absent", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const response = await POST(makeRequest(JSON.stringify({ context: {
      zoneName: "Musi Corridor",
      simTimeMin: 90,
      servedCount: 3,
      totalDemand: 10,
      floodedBridges: 1,
      reroutesCount: 2,
    } })));
    const result = await response.json();
    expect(result).toEqual({
      ok: true,
      mode: "fallback",
      text: "SITREP [T+01:30] Musi Corridor: 3/10 demand points served; 1 bridges flooded; 2 risk-aware reroutes active.",
    });
  });

  it("uses the Gemini endpoint and sends the key in the request header", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only-key");
    vi.stubEnv("GEMINI_MODEL", "test-model");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: "Flood response is progressing." }] } }],
    }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(makeRequest(JSON.stringify({ context: { zoneName: "Musi" } })));
    const result = await response.json();
    expect(result).toEqual({ ok: true, mode: "llm", text: "Flood response is progressing." });
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("test-model:generateContent");
    expect(new Headers(init.headers).get("x-goog-api-key")).toBe("test-only-key");
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("uses the template if Gemini returns an error or times out", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only-key");
    vi.stubEnv("GEMINI_MODEL", "test-model");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network failure")));
    const response = await POST(makeRequest(JSON.stringify({ context: { servedCount: 1 } })));
    const result = await response.json();
    expect(result.mode).toBe("fallback");
    expect(result.text).toContain("1/10 demand points served");
  });

  it("uses the template if GEMINI_MODEL is missing", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only-key");
    vi.stubEnv("GEMINI_MODEL", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await POST(makeRequest(JSON.stringify({ context: { servedCount: 2 } })));
    expect((await response.json()).mode).toBe("fallback");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects request bodies larger than 16 KiB", async () => {
    const response = await POST(makeRequest(JSON.stringify({ context: { zoneName: "x".repeat(17_000) } })));
    expect(response.status).toBe(413);
  });
});
