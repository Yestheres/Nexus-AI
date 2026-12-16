import { describe, expect, it } from "vitest";
import { calculatorTool } from "./calculator";

describe("calculator tool", () => {
  it("evaluates precedence and grouped arithmetic", () => {
    expect(JSON.parse(String(calculatorTool.execute({ expression: "(12 + 8) / 4 * 3" }))))
      .toEqual({ result: 15 });
  });

  it("rejects division by zero and executable input", () => {
    expect(JSON.parse(String(calculatorTool.execute({ expression: "1 / 0" }))).error)
      .toMatch(/zero/i);
    expect(JSON.parse(String(calculatorTool.execute({ expression: "process.exit()" }))).error)
      .toBeTruthy();
  });

  it("rejects non-string and oversized expressions", () => {
    expect(JSON.parse(String(calculatorTool.execute({ expression: 5 }))).error)
      .toMatch(/string/i);
    expect(JSON.parse(String(calculatorTool.execute({ expression: "1".repeat(201) }))).error)
      .toMatch(/200 characters/i);
  });
});
