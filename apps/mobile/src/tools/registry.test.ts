import { describe, expect, it } from "vitest";
import type { NexusTool } from "@nexus/core";
import { ToolRegistry } from "./registry";

const echoTool: NexusTool = {
  name: "echo",
  description: "Return the received value.",
  parameters: { type: "object", properties: {}, additionalProperties: false },
  execute: (input) => JSON.stringify(input),
};

describe("tool registry", () => {
  it("registers definitions and executes tools with parsed input", async () => {
    const registry = new ToolRegistry();
    registry.register(echoTool);
    expect(registry.definitions().map((tool) => tool.name)).toEqual(["echo"]);
    await expect(registry.execute("echo", '{"value":42}')).resolves.toBe('{"value":42}');
  });

  it("returns explicit errors for unknown tools and invalid arguments", async () => {
    const registry = new ToolRegistry();
    registry.register(echoTool);
    await expect(registry.execute("missing", "{}")).resolves.toContain("Unknown tool");
    await expect(registry.execute("echo", "not-json")).resolves.toContain("invalid JSON");
    await expect(registry.execute("echo", "[]")).resolves.toContain("expects a JSON object");
  });

  it("rejects duplicate registrations", () => {
    const registry = new ToolRegistry();
    registry.register(echoTool);
    expect(() => registry.register(echoTool)).toThrow(/already registered/i);
  });

  it("withholds internal exception details when a tool throws", async () => {
    const registry = new ToolRegistry();
    registry.register({
      ...echoTool,
      name: "boom",
      execute: () => {
        throw new Error("sensitive internal detail");
      },
    });

    const result = JSON.parse(await registry.execute("boom", "{}")) as { error: string };

    expect(result.error).toContain("failed");
    expect(result.error).not.toContain("sensitive internal detail");
  });
});
