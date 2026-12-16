export type ChatRole = "system" | "user" | "assistant" | "tool";

export interface ToolCall {
  id: string;
  name: string;
  arguments: string;
}

export interface ChatMessage {
  role: ChatRole;
  content: string | null;
  toolCallId?: string;
  toolCalls?: ToolCall[];
}

export interface ToolParameterSchema {
  type: "object";
  properties: Record<string, { type: string; description: string }>;
  required?: string[];
  additionalProperties?: boolean;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: ToolParameterSchema;
}

export interface NexusTool extends ToolDefinition {
  execute(input: Record<string, unknown>): Promise<string> | string;
}

export interface ProviderCompletion {
  content: string | null;
  toolCalls: ToolCall[];
}

export interface AIProvider {
  readonly id: string;
  readonly label: string;
  complete(
    messages: ChatMessage[],
    tools: ToolDefinition[],
    signal?: AbortSignal,
  ): Promise<ProviderCompletion>;
}

export type ProviderFactory = (configuration: {
  apiKey: string;
  model: string;
}) => AIProvider;
