import type {
  AIProvider,
  ChatMessage,
  ProviderCompletion,
  ToolDefinition,
} from "@nexus/core";

const CHAT_COMPLETIONS_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);
const MAX_RETRIES = 2;
const BASE_RETRY_DELAY_MS = 1_000;

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }

    const onAbort = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      reject(new DOMException("Aborted", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export class NvidiaProvider implements AIProvider {
  readonly id = "nvidia";
  readonly label: string;

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {
    this.label = `NVIDIA NIM · ${model}`;
  }

  async complete(
    messages: ChatMessage[],
    tools: ToolDefinition[],
    signal?: AbortSignal,
  ): Promise<ProviderCompletion> {
    if (!this.apiKey) throw new Error("Add your NVIDIA API key in Settings to start chatting.");

    const controller = new AbortController();
    let timedOut = false;
    const abortFromCaller = () => controller.abort();
    if (signal?.aborted) controller.abort();
    else signal?.addEventListener("abort", abortFromCaller, { once: true });
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 90_000);
    let response: Response;
    let payload: unknown;
    try {
      const request = () =>
        fetch(CHAT_COMPLETIONS_URL, {
          method: "POST",
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: this.model,
            messages: messages.map((message) => ({
              role: message.role,
              content: message.content,
              ...(message.toolCallId ? { tool_call_id: message.toolCallId } : {}),
              ...(message.toolCalls?.length
                ? {
                    tool_calls: message.toolCalls.map((call) => ({
                      id: call.id,
                      type: "function",
                      function: { name: call.name, arguments: call.arguments },
                    })),
                  }
                : {}),
            })),
            tools: tools.map((tool) => ({
              type: "function",
              function: {
                name: tool.name,
                description: tool.description,
                parameters: tool.parameters,
              },
            })),
            tool_choice: tools.length ? "auto" : "none",
          }),
        });
      response = await request();
      for (let attempt = 0; attempt < MAX_RETRIES && RETRYABLE_STATUSES.has(response.status); attempt++) {
        await wait(BASE_RETRY_DELAY_MS * 2 ** attempt, controller.signal);
        response = await request();
      }
      if (!response.ok) {
        const details = (await response.text()).slice(0, 400);
        throw new Error(`NVIDIA NIM returned ${response.status}: ${details || response.statusText}`);
      }
      payload = await response.json();
    } catch (error) {
      if (signal?.aborted) {
        throw new Error("NVIDIA NIM request was cancelled.");
      }
      if (timedOut) {
        throw new Error("NVIDIA NIM request timed out after 90 seconds.");
      }
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("NVIDIA NIM request was interrupted. Check your connection and retry.");
      }
      if (error instanceof TypeError) {
        throw new Error("Could not connect to NVIDIA NIM. Check your internet connection and retry.");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", abortFromCaller);
    }
    if (!isRecord(payload) || !Array.isArray(payload.choices) || !isRecord(payload.choices[0])) {
      throw new Error("NVIDIA NIM returned an unexpected completion response.");
    }
    const choice = payload.choices[0];
    if (!isRecord(choice.message)) throw new Error("NVIDIA NIM response did not contain a message.");
    const message = choice.message;
    const content = typeof message.content === "string" ? message.content : null;
    const rawCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];
    const toolCalls = rawCalls.flatMap((item): ProviderCompletion["toolCalls"] => {
      if (!isRecord(item) || typeof item.id !== "string" || !isRecord(item.function)) return [];
      const fn = item.function;
      if (typeof fn.name !== "string" || typeof fn.arguments !== "string") return [];
      return [{ id: item.id, name: fn.name, arguments: fn.arguments }];
    });

    if (content === null && toolCalls.length === 0) {
      throw new Error("NVIDIA NIM returned neither a response nor tool calls.");
    }
    return { content, toolCalls };
  }
}
