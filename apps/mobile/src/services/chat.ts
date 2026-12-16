import type { AIProvider, ChatMessage } from "@nexus/core";
import type { SqliteConnection } from "@/storage/database";
import { createLocalId, getConversation, getMessages, saveExchange } from "@/storage/database";
import { tools } from "@/tools";

const MAX_TOOL_ROUNDS = 5;
export const MAX_HISTORY_MESSAGES = 40;
const SYSTEM_PROMPT = `You are NEXUS AI, a helpful assistant. Be clear and honest. Use calculate for arithmetic and get_current_datetime for current date or time questions. Use other available tools when useful, and never claim a tool ran unless it returned a result.`;

function trimHistory<T extends { role: string }>(history: T[]): T[] {
  const recent = history.slice(-MAX_HISTORY_MESSAGES);
  const firstUser = recent.findIndex((message) => message.role === "user");
  return firstUser > 0 ? recent.slice(firstUser) : recent;
}

export async function sendChatMessage(
  database: SqliteConnection,
  provider: AIProvider,
  conversationId: string | null,
  content: string,
  signal?: AbortSignal,
): Promise<{ conversationId: string; title: string; answer: string }> {
  const isNew = conversationId === null;
  const id = conversationId ?? createLocalId();
  const conversation = isNew ? null : await getConversation(database, id);
  if (!isNew && !conversation) throw new Error("Conversation not found.");

  const previous = isNew ? [] : await getMessages(database, id);
  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
    ...trimHistory(previous).map(({ role, content: text }) => ({ role, content: text })),
    { role: "user", content },
  ];

  let answer: string | null = null;
  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    if (signal?.aborted) throw new Error("Chat request was cancelled.");
    const completion = await provider.complete(messages, tools.definitions(), signal);
    if (signal?.aborted) throw new Error("Chat request was cancelled.");
    if (!completion.toolCalls.length) {
      answer = completion.content?.trim() || null;
      break;
    }
    if (round === MAX_TOOL_ROUNDS) {
      throw new Error(`The assistant exceeded the ${MAX_TOOL_ROUNDS}-round tool limit.`);
    }
    messages.push({
      role: "assistant",
      content: completion.content,
      toolCalls: completion.toolCalls,
    });
    for (const call of completion.toolCalls) {
      const result = await tools.execute(call.name, call.arguments);
      messages.push({ role: "tool", content: result, toolCallId: call.id });
    }
  }

  if (signal?.aborted) throw new Error("Chat request was cancelled.");
  if (!answer) throw new Error("The provider returned an empty answer.");
  await saveExchange(database, id, content, answer, isNew);
  return {
    conversationId: id,
    title: conversation?.title ?? (content.replace(/\s+/g, " ").trim().slice(0, 60) || "New chat"),
    answer,
  };
}
