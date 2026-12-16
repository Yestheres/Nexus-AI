import type { NexusTool } from "@nexus/core";

export const currentTimeTool: NexusTool = {
  name: "get_current_datetime",
  description: "Get the current date and time in UTC.",
  parameters: {
    type: "object",
    properties: {},
    additionalProperties: false,
  },
  execute: () => JSON.stringify({ currentDateTime: new Date().toISOString(), timeZone: "UTC" }),
};
