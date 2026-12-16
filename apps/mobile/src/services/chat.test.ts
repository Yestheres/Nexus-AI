import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AIProvider, ChatMessage, ProviderCompletion, ToolDefinition } from "@nexus/core";
import type { SqliteConnection } from "@/storage/database";
import { getMessages, initializeDatabase, listConversations } from "@/storage/database";
import { NvidiaProvider } from "@/providers/nvidia";
import { sendChatMessage } from "./chat";

class MemorySqliteConnection implements SqliteConnection {
  private readonly database = new DatabaseSync(":memory:");

  async execAsync(sql: string): Promise<void> {
    this.database.exec(sql);
  }

  async runAsync(sql: string, ...parameters: (string | number | null)[]): Promise<void> {
    this.database.prepare(sql).run(...parameters);
  }

  async getAllAsync(sql: string, ...parameters: (string | number | null)[]) {
    return this.database.prepare(sql).all(...parameters);
  }

  async getFirstAsync(sql: string, ...parameters: (string | number | null)[]) {
    return this.database.prepare(sql).get(...parameters) ?? null;
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    this.database.exec("BEGIN");
    try {
      await task();
      this.database.exec("COMMIT");
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }

  close(): void {
    this.database.close();
  }
}

class ToolCallingProvider implements AIProvider {
  readonly id = "test-provider";
  readonly label = "Test provider";
  readonly requests: ChatMessage[][] = [];
  private step = 0;

  async complete(messages: ChatMessage[], _tools: ToolDefinition[]): Promise<ProviderCompletion> {
    this.requests.push(structuredClone(messages));
    this.step++;
    if (this.step === 1) {
      return {
        content: null,
        toolCalls: [{ id: "call-calculator", name: "calculate", arguments: '{"expression":"(12 + 8) / 4"}' }],
      };
    }
    return { content: "The result is 5.", toolCalls: [] };
  }
}

let database: MemorySqliteConnection | undefined;

afterEach(() => {
  database?.close();
  database = undefined;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("chat tool-calling workflow", () => {
  it("executes a registered local tool, returns its result to the provider, and saves the exchange", async () => {
    database = new MemorySqliteConnection();
    await initializeDatabase(database);
    const provider = new ToolCallingProvider();

    const result = await sendChatMessage(database, provider, null, "Calculate (12 + 8) / 4");

    expect(result.answer).toBe("The result is 5.");
    expect(provider.requests).toHaveLength(2);
    expect(provider.requests[1].find((message) => message.role === "tool")).toMatchObject({
      toolCallId: "call-calculator",
      content: '{"result":5}',
    });
    await expect(getMessages(database, result.conversationId)).resolves.toMatchObject([
      { role: "user", content: "Calculate (12 + 8) / 4" },
      { role: "assistant", content: "The result is 5." },
    ]);
  });

  it("does not copy provider credentials into model messages or persisted history", async () => {
    database = new MemorySqliteConnection();
    await initializeDatabase(database);
    const apiKey = "local-test-key-do-not-persist";
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: "Hello back.", tool_calls: [] } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const result = await sendChatMessage(
      database,
      new NvidiaProvider(apiKey, "example/model"),
      null,
      "Hello",
    );
    const transcript = String(fetchMock.mock.calls[0][1]?.body);
    const history = JSON.stringify(await getMessages(database, result.conversationId));

    expect(transcript).not.toContain(apiKey);
    expect(history).not.toContain(apiKey);
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get("Authorization"))
      .toBe(`Bearer ${apiKey}`);
    expect(JSON.stringify([...log.mock.calls, ...error.mock.calls])).not.toContain(apiKey);
  });

  it("surfaces provider failures and leaves no success-shaped conversation behind", async () => {
    database = new MemorySqliteConnection();
    await initializeDatabase(database);
    const failingProvider: AIProvider = {
      id: "interrupted-provider",
      label: "Interrupted provider",
      complete: async () => { throw new Error("NVIDIA NIM request timed out."); },
    };

    await expect(sendChatMessage(database, failingProvider, null, "Please answer"))
      .rejects.toThrow("NVIDIA NIM request timed out.");
    await expect(listConversations(database)).resolves.toEqual([]);
  });
});
