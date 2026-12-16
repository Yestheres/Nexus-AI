import { ProviderRegistry } from "./registry";
import { NvidiaProvider } from "./nvidia";

export const providers = new ProviderRegistry();
providers.register("nvidia", ({ apiKey, model }) => new NvidiaProvider(apiKey, model));
