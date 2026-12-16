import type { SQLiteDatabase } from "expo-sqlite";

type SqliteValue = string | number | null;
type SqlRow = Record<string, unknown>;

export interface SqliteConnection {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...parameters: SqliteValue[]): Promise<void>;
  getAllAsync(sql: string, ...parameters: SqliteValue[]): Promise<SqlRow[]>;
  getFirstAsync(sql: string, ...parameters: SqliteValue[]): Promise<SqlRow | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export class ExpoSqliteConnection implements SqliteConnection {
  constructor(private readonly database: SQLiteDatabase) {}

  execAsync(sql: string): Promise<void> {
    return this.database.execAsync(sql);
  }

  async runAsync(sql: string, ...parameters: SqliteValue[]): Promise<void> {
    await this.database.runAsync(sql, ...parameters);
  }

  getAllAsync(sql: string, ...parameters: SqliteValue[]): Promise<SqlRow[]> {
    return this.database.getAllAsync<SqlRow>(sql, ...parameters);
  }

  getFirstAsync(sql: string, ...parameters: SqliteValue[]): Promise<SqlRow | null> {
    return this.database.getFirstAsync<SqlRow>(sql, ...parameters);
  }

  withTransactionAsync(task: () => Promise<void>): Promise<void> {
    return this.database.withTransactionAsync(task);
  }
}

export interface ConversationRecord {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface StoredMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
}

export async function initializeDatabase(database: SqliteConnection): Promise<void> {
  await database.execAsync(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY NOT NULL,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS messages_conversation_created
      ON messages(conversation_id, created_at);
  `);
}

export async function listConversations(database: SqliteConnection): Promise<ConversationRecord[]> {
  const rows = await database.getAllAsync(
    `SELECT id, title, created_at AS createdAt, updated_at AS updatedAt
     FROM conversations ORDER BY updated_at DESC`,
  );
  return rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
  }));
}

export async function getConversation(
  database: SqliteConnection,
  id: string,
): Promise<ConversationRecord | null> {
  const row = await database.getFirstAsync(
    `SELECT id, title, created_at AS createdAt, updated_at AS updatedAt
     FROM conversations WHERE id = ?`,
    id,
  );
  if (!row) return null;
  return {
    id: String(row.id),
    title: String(row.title),
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
  };
}

export async function getMessages(
  database: SqliteConnection,
  conversationId: string,
): Promise<StoredMessage[]> {
  const rows = await database.getAllAsync(
    `SELECT id, role, content, created_at AS createdAt
     FROM messages WHERE conversation_id = ? ORDER BY created_at, rowid`,
    conversationId,
  );
  return rows.map((row) => ({
    id: String(row.id),
    role: row.role === "assistant" ? "assistant" : "user",
    content: String(row.content),
    createdAt: Number(row.createdAt),
  }));
}

export async function saveExchange(
  database: SqliteConnection,
  conversationId: string,
  userContent: string,
  assistantContent: string,
  isNew: boolean,
): Promise<void> {
  const now = Date.now();
  const title = userContent.replace(/\s+/g, " ").trim().slice(0, 60) || "New chat";
  await database.withTransactionAsync(async () => {
    if (isNew) {
      await database.runAsync(
        "INSERT INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)",
        conversationId,
        title,
        now,
        now,
      );
    } else {
      await database.runAsync("UPDATE conversations SET updated_at = ? WHERE id = ?", now, conversationId);
    }

    await database.runAsync(
      "INSERT INTO messages (id, conversation_id, role, content, created_at) VALUES (?, ?, 'user', ?, ?)",
      createLocalId(),
      conversationId,
      userContent,
      now,
    );
    await database.runAsync(
      "INSERT INTO messages (id, conversation_id, role, content, created_at) VALUES (?, ?, 'assistant', ?, ?)",
      createLocalId(),
      conversationId,
      assistantContent,
      now + 1,
    );
  });
}

export async function deleteConversation(database: SqliteConnection, id: string): Promise<void> {
  await database.runAsync("DELETE FROM conversations WHERE id = ?", id);
}

export function createLocalId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
