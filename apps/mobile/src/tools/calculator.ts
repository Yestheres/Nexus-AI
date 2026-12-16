import type { NexusTool } from "@nexus/core";

class ExpressionParser {
  private cursor = 0;

  constructor(private readonly source: string) {}

  parse(): number {
    const value = this.expression();
    this.skipWhitespace();
    if (this.cursor !== this.source.length) throw new Error("Unexpected input.");
    if (!Number.isFinite(value)) throw new Error("The result is not finite.");
    return value;
  }

  private expression(): number {
    let value = this.term();
    while (true) {
      this.skipWhitespace();
      const op = this.source[this.cursor];
      if (op !== "+" && op !== "-") return value;
      this.cursor++;
      const right = this.term();
      value = op === "+" ? value + right : value - right;
    }
  }

  private term(): number {
    let value = this.factor();
    while (true) {
      this.skipWhitespace();
      const op = this.source[this.cursor];
      if (op !== "*" && op !== "/" && op !== "%") return value;
      this.cursor++;
      const right = this.factor();
      if ((op === "/" || op === "%") && right === 0) throw new Error("Division by zero is not allowed.");
      value = op === "*" ? value * right : op === "/" ? value / right : value % right;
    }
  }

  private factor(): number {
    this.skipWhitespace();
    const sign = this.source[this.cursor];
    if (sign === "+" || sign === "-") {
      this.cursor++;
      const value = this.factor();
      return sign === "-" ? -value : value;
    }
    if (this.source[this.cursor] === "(") {
      this.cursor++;
      const value = this.expression();
      this.skipWhitespace();
      if (this.source[this.cursor] !== ")") throw new Error("Missing closing parenthesis.");
      this.cursor++;
      return value;
    }
    const match = this.source.slice(this.cursor).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
    if (!match) throw new Error("Expected a number.");
    this.cursor += match[0].length;
    return Number(match[0]);
  }

  private skipWhitespace(): void {
    while (/\s/.test(this.source[this.cursor] ?? "")) this.cursor++;
  }
}

export const calculatorTool: NexusTool = {
  name: "calculate",
  description: "Evaluate a basic arithmetic expression using numbers, +, -, *, /, %, and parentheses.",
  parameters: {
    type: "object",
    properties: {
      expression: { type: "string", description: "Arithmetic expression, for example (12 + 8) / 4." },
    },
    required: ["expression"],
    additionalProperties: false,
  },
  execute(input) {
    if (typeof input.expression !== "string" || input.expression.length > 200) {
      return JSON.stringify({ error: "expression must be a string of at most 200 characters." });
    }
    try {
      return JSON.stringify({ result: new ExpressionParser(input.expression).parse() });
    } catch (error) {
      return JSON.stringify({
        error: error instanceof Error ? error.message : "Invalid arithmetic expression.",
      });
    }
  },
};
