// Unit tests for the Gemini client (issue #97).
// The real API is never called: we replace fetch with a fake (a "mock") that
// returns whatever response each test needs, then check how generateText reacts.
import { AiUnavailableError, generateText } from "./gemini";

const fetchMock = jest.fn();
const input = { system: "You are a test.", prompt: "Say hello." };

// A Gemini-style reply with the given text parts.
function reply(parts: { text?: string; thought?: boolean }[]) {
  return new Response(JSON.stringify({ candidates: [{ content: { parts } }] }), { status: 200 });
}

function status(code: number) {
  return new Response("error details", { status: code });
}

// Which model each fetch call went to, e.g. ["gemini-3.1-flash-lite", "gemini-flash-lite-latest"].
function modelsCalled(): string[] {
  return fetchMock.mock.calls.map(([url]) => String(url).split("/models/")[1].split(":")[0]);
}

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock;
  process.env.GEMINI_API_KEY = "test-key";
  delete process.env.GEMINI_MODEL;
  // The client logs failures for the server log; keep the test output clean.
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("generateText", () => {
  it("returns the model's text, joining parts and skipping thinking parts", async () => {
    fetchMock.mockResolvedValueOnce(reply([{ text: "secret plan", thought: true }, { text: " Hello, " }, { text: "world! " }]));
    await expect(generateText(input)).resolves.toBe("Hello, world!");
  });

  it("sends the key in a header, never in the URL", async () => {
    fetchMock.mockResolvedValueOnce(reply([{ text: "ok" }]));
    await generateText(input);
    const [url, options] = fetchMock.mock.calls[0];
    expect(String(url)).not.toContain("test-key");
    expect(options.headers["x-goog-api-key"]).toBe("test-key");
  });

  it("asks for JSON only when the json option is set", async () => {
    fetchMock.mockImplementation(async () => reply([{ text: "{}" }]));
    await generateText({ ...input, json: true });
    await generateText(input);
    const bodies = fetchMock.mock.calls.map(([, options]) => JSON.parse(options.body));
    expect(bodies[0].generationConfig.responseMimeType).toBe("application/json");
    expect(bodies[1].generationConfig.responseMimeType).toBeUndefined();
  });

  it("uses GEMINI_MODEL when it is set", async () => {
    process.env.GEMINI_MODEL = "my-model";
    fetchMock.mockResolvedValueOnce(reply([{ text: "ok" }]));
    await generateText(input);
    expect(modelsCalled()).toEqual(["my-model"]);
  });

  it("fails clearly without calling the API when the key is missing", async () => {
    delete process.env.GEMINI_API_KEY;
    await expect(generateText(input)).rejects.toBeInstanceOf(AiUnavailableError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("tries the backup model once when the main model is overloaded (503)", async () => {
    fetchMock.mockResolvedValueOnce(status(503)).mockResolvedValueOnce(reply([{ text: "from backup" }]));
    await expect(generateText(input)).resolves.toBe("from backup");
    expect(modelsCalled()).toEqual(["gemini-3.1-flash-lite", "gemini-flash-lite-latest"]);
  });

  it("tries the backup model after a network error or timeout", async () => {
    fetchMock.mockRejectedValueOnce(new Error("network down")).mockResolvedValueOnce(reply([{ text: "ok" }]));
    await expect(generateText(input)).resolves.toBe("ok");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("gives up with a clear message when both models are down", async () => {
    fetchMock.mockImplementation(async () => status(503));
    await expect(generateText(input)).rejects.toThrow("The AI service is unavailable right now. Please try again later.");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("says the service is busy when the quota is used up (429), without trying the backup", async () => {
    fetchMock.mockResolvedValueOnce(status(429));
    await expect(generateText(input)).rejects.toThrow("The AI service is busy right now. Please try again in a minute.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not retry a bad request (400)", async () => {
    fetchMock.mockResolvedValueOnce(status(400));
    await expect(generateText(input)).rejects.toBeInstanceOf(AiUnavailableError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails clearly when the model returns empty text", async () => {
    fetchMock.mockResolvedValueOnce(reply([{ text: "   " }]));
    await expect(generateText(input)).rejects.toThrow("The AI service couldn't write a response. Please try again.");
  });

  it("fails clearly when the reply has no candidates at all", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 }));
    await expect(generateText(input)).rejects.toBeInstanceOf(AiUnavailableError);
  });
});
