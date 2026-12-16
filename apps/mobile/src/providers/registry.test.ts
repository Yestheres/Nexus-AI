import { describe, expect, it } from "vitest";
import type { AIProvider } from "@nexus/core";
import { ProviderRegistry } from "./registry";

function provider(id: string): AIProvider {
  return {
    id,
    label: id,
    complete: async () => ({ content: "ok", toolCalls: [] }),
  };
}

describe("provider registry", () => {
  it("supports adding independent provider adapters without changing chat orchestration", () => {
    const registry = new ProviderRegistry();
    registry.register("nvidia", () => provider("nvidia"));
    registry.register("another-provider", () => provider("another-provider"));

    expect(registry.create("nvidia", { apiKey: "key", model: "model" }).id).toBe("nvidia");
    expect(registry.create("another-provider", { apiKey: "key", model: "model" }).id)
      .toBe("another-provider");
  });

  it("rejects duplicate and unknown provider registrations", () => {
    const registry = new ProviderRegistry();
    registry.register("nvidia", () => provider("nvidia"));
    expect(() => registry.register("nvidia", () => provider("nvidia"))).toThrow(/already registered/i);
    expect(() => registry.create("missing", { apiKey: "", model: "" })).toThrow(/not registered/i);
  });
});
