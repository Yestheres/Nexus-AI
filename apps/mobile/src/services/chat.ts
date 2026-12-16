import type { AIProvider, ChatMessage } from "@nexus/core";
import type { SqliteConnection } from "@/storage/database";
import { createLocalId, getConversation, getMessages, saveExchange } from "@/storage/database";
import { tools } from "@/tools";

const MAX_TOOL_ROUNDS = 5;
const SYSTEM_PROMPT = `You are NEXUS AI, a helpful assistant. Be clear and honest. Use available tools when useful, and never claim a tool ran unless it returned a result.`;

export async function sendChatMessage(
  database: SqliteConnection,
  provider: AIProvider,
  conversationId: string | null,
  content: string,
): Promise<{ conversationId: string; title: string; answer: string }> {
  const isNew = conversationId === null;
  const id = conversationId ?? createLocalId();
  const conversation = isNew ? null : await getConversation(database, id);
  if (!isNew && !conversation) throw new Error("Conversation not found.");

  const previous = isNew ? [] : await getMessages(database, id);
  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
    ...previous.map(({ role, content: text }) => ({ role, content: text })),
    { role: "user", content },
  ];

  let answer: string | null = null;
  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const completion = await provider.complete(messages, tools.definitions());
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

  if (!answer) throw new Error("The provider returned an empty answer.");
  await saveExchange(database, id, content, answer, isNew);
  return {
    conversationId: id,
    title: conversation?.title ?? (content.replace(/\s+/g, " ").trim().slice(0, 60) || "New chat"),
    answer,
  };
}
