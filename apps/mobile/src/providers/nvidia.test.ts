import { afterEach, describe, expect, it, vi } from "vitest";
import { NvidiaProvider } from "./nvidia";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("NVIDIA NIM provider", () => {
  it("sends the configured model and parses a tool call", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{
        message: {
          content: null,
          tool_calls: [{
            id: "call_1",
            type: "function",
            function: { name: "calculate", arguments: '{"expression":"2+2"}' },
          }],
        },
      }],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const provider = new NvidiaProvider("test-key", "example/model");

    await expect(provider.complete([{ role: "user", content: "What is 2+2?" }], [{
      name: "calculate",
      description: "Calculate",
      parameters: { type: "object", properties: {} },
    }])).resolves.toEqual({
      content: null,
      toolCalls: [{ id: "call_1", name: "calculate", arguments: '{"expression":"2+2"}' }],
    });

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://integrate.api.nvidia.com/v1/chat/completions");
    expect(new Headers(options.headers).get("Authorization")).toBe("Bearer test-key");
    const body = JSON.parse(String(options.body));
    expect(body.model).toBe("example/model");
    expect(body.tool_choice).toBe("auto");
    expect(body.tools[0].function.name).toBe("calculate");
  });

  it("serializes assistant tool calls and tool results using the NVIDIA chat format", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: "The result is 4.", tool_calls: [] } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const provider = new NvidiaProvider("test-key", "example/model");

    await provider.complete([
      {
        role: "assistant",
        content: null,
        toolCalls: [{ id: "call_1", name: "calculate", arguments: '{"expression":"2+2"}' }],
      },
      { role: "tool", content: '{"result":4}', toolCallId: "call_1" },
    ], []);

    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.messages).toEqual([
      {
        role: "assistant",
        content: null,
        tool_calls: [{
          id: "call_1",
          type: "function",
          function: { name: "calculate", arguments: '{"expression":"2+2"}' },
        }],
      },
      { role: "tool", content: '{"result":4}', tool_call_id: "call_1" },
    ]);
    expect(body.tool_choice).toBe("none");
  });

  it("surfaces API errors and refuses missing credentials", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("model unavailable", { status: 404 })));
    const provider = new NvidiaProvider("test-key", "missing/model");
    await expect(provider.complete([], [])).rejects.toThrow("NVIDIA NIM returned 404");

    const unconfigured = new NvidiaProvider("", "example/model");
    await expect(unconfigured.complete([], [])).rejects.toThrow(/API key/i);
  });

  it("keeps the API key out of request history and application logs", async () => {
    const apiKey = "local-test-key-do-not-persist";
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: "Hello.", tool_calls: [] } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", fetchMock);
    await new NvidiaProvider(apiKey, "example/model").complete(
      [{ role: "user", content: "Hello" }],
      [],
    );

    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(options.headers).get("Authorization")).toBe(`Bearer ${apiKey}`);
    expect(String(options.body)).not.toContain(apiKey);
    expect(JSON.stringify([...log.mock.calls, ...error.mock.calls])).not.toContain(apiKey);
  });

  it("reports network failures and interrupted requests instead of returning a fake answer", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Network request failed")));
    await expect(new NvidiaProvider("test-key", "example/model").complete([], []))
      .rejects.toThrow(/internet connection/i);

    vi.useFakeTimers();
    const hangingFetch = vi.fn((_url: string, init?: RequestInit) => new Promise<never>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
    }));
    vi.stubGlobal("fetch", hangingFetch);
    const pending = new NvidiaProvider("test-key", "example/model").complete([], []);
    const timeoutAssertion = expect(pending).rejects.toThrow(/timed out after 90 seconds/i);
    await vi.advanceTimersByTimeAsync(90_000);
    await timeoutAssertion;
  });

  it("aborts an in-flight HTTP request when the caller cancels", async () => {
    const controller = new AbortController();
    const hangingFetch = vi.fn((_url: string, init?: RequestInit) => new Promise<never>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
    }));
    vi.stubGlobal("fetch", hangingFetch);

    const pending = new NvidiaProvider("test-key", "example/model")
      .complete([], [], controller.signal);
    controller.abort();

    await expect(pending).rejects.toThrow(/request was cancelled/i);
    expect(hangingFetch).toHaveBeenCalledOnce();
  });

  it("retries temporary NVIDIA errors with backoff and succeeds", async () => {
    vi.useFakeTimers();
    const ok = () => new Response(JSON.stringify({
      choices: [{ message: { content: "Done.", tool_calls: [] } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("slow down", { status: 429 }))
      .mockResolvedValueOnce(new Response("unavailable", { status: 503 }))
      .mockResolvedValueOnce(ok());
    vi.stubGlobal("fetch", fetchMock);

    const pending = new NvidiaProvider("test-key", "example/model")
      .complete([{ role: "user", content: "Hi" }], []);
    await vi.advanceTimersByTimeAsync(3_000);

    await expect(pending).resolves.toEqual({ content: "Done.", toolCalls: [] });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("stops retrying after the configured limit and reports the final status", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue(new Response("busy", { status: 429 }));
    vi.stubGlobal("fetch", fetchMock);

    const pending = new NvidiaProvider("test-key", "example/model").complete([], []);
    const assertion = expect(pending).rejects.toThrow("NVIDIA NIM returned 429");
    await vi.advanceTimersByTimeAsync(3_000);
    await assertion;
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
