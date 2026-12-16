import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import type { SqliteConnection } from "./database";
import {
  getMessages,
  initializeDatabase,
  listConversations,
  saveExchange,
} from "./database";

class NodeSqliteConnection implements SqliteConnection {
  private readonly database: DatabaseSync;

  constructor(path: string) {
    this.database = new DatabaseSync(path);
  }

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

let temporaryDirectory: string | undefined;
let openConnections: NodeSqliteConnection[] = [];

afterEach(() => {
  for (const connection of openConnections) connection.close();
  openConnections = [];
  if (temporaryDirectory) rmSync(temporaryDirectory, { recursive: true, force: true });
  temporaryDirectory = undefined;
});

describe("local SQLite conversation persistence", () => {
  it("keeps conversations and messages after closing and reopening the database", async () => {
    temporaryDirectory = mkdtempSync(join(tmpdir(), "nexus-sqlite-"));
    const databasePath = join(temporaryDirectory, "nexus.sqlite");
    const firstLaunch = new NodeSqliteConnection(databasePath);
    openConnections.push(firstLaunch);
    await initializeDatabase(firstLaunch);
    await saveExchange(firstLaunch, "conversation-1", "Keep this chat after restart", "Saved locally.", true);
    await saveExchange(firstLaunch, "conversation-1", "A second message", "Still here.", false);
    firstLaunch.close();
    openConnections = [];

    const restartedApp = new NodeSqliteConnection(databasePath);
    openConnections.push(restartedApp);
    await initializeDatabase(restartedApp);

    await expect(listConversations(restartedApp)).resolves.toMatchObject([
      { id: "conversation-1", title: "Keep this chat after restart" },
    ]);
    await expect(getMessages(restartedApp, "conversation-1")).resolves.toMatchObject([
      { role: "user", content: "Keep this chat after restart" },
      { role: "assistant", content: "Saved locally." },
      { role: "user", content: "A second message" },
      { role: "assistant", content: "Still here." },
    ]);
  });
});
