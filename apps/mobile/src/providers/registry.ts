import type { AIProvider, ProviderFactory } from "@nexus/core";

export class ProviderRegistry {
  private readonly factories = new Map<string, ProviderFactory>();

  register(id: string, factory: ProviderFactory): void {
    if (this.factories.has(id)) throw new Error(`Provider "${id}" is already registered.`);
    this.factories.set(id, factory);
  }

  create(id: string, configuration: { apiKey: string; model: string }): AIProvider {
    const factory = this.factories.get(id);
    if (!factory) throw new Error(`Provider "${id}" is not registered.`);
    return factory(configuration);
  }
}
