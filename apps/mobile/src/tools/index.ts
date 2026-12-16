import { calculatorTool } from "./calculator";
import { currentTimeTool } from "./current-time";
import { ToolRegistry } from "./registry";

export const tools = new ToolRegistry();
tools.register(calculatorTool);
tools.register(currentTimeTool);
