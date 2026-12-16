import type { NexusTool, ToolDefinition } from "@nexus/core";

export class ToolRegistry {
  private readonly tools = new Map<string, NexusTool>();

  register(tool: NexusTool): void {
    if (this.tools.has(tool.name)) throw new Error(`A tool named "${tool.name}" is already registered.`);
    this.tools.set(tool.name, tool);
  }

  definitions(): ToolDefinition[] {
    return [...this.tools.values()].map(({ name, description, parameters }) => ({
      name,
      description,
      parameters,
    }));
  }

  async execute(name: string, rawArguments: string): Promise<string> {
    const tool = this.tools.get(name);
    if (!tool) return JSON.stringify({ error: `Unknown tool: ${name}` });

    let input: unknown;
    try {
      input = JSON.parse(rawArguments);
    } catch {
      return JSON.stringify({ error: `Tool "${name}" received invalid JSON arguments.` });
    }
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
      return JSON.stringify({ error: `Tool "${name}" expects a JSON object.` });
    }
    try {
      return await tool.execute(input as Record<string, unknown>);
    } catch {
      return JSON.stringify({
        error: `Tool "${name}" failed. Error details were withheld.`,
      });
    }
  }
}
