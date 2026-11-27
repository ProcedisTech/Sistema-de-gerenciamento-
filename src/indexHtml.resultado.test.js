import { readFileSync } from "node:fs";
import process from "node:process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const documento = readFileSync(resolve(process.cwd(), "index.html"), "utf8");

describe("index.html", () => {
  it("traz o documento, o charset, o icone, o viewport, o titulo e o script", () => {
    expect(documento.toLowerCase().startsWith("<!doctype html>")).toBe(true);
    expect(documento).toContain('charset="UTF-8"');
    expect(documento).toContain('rel="icon"');
    expect(documento).toContain('type="image/svg+xml"');
    expect(documento).toContain('href="/favicon.svg"');
    expect(documento).toContain('name="viewport"');
    expect(documento).toContain(
      'content="width=device-width, initial-scale=1.0"',
    );
    expect(documento).toContain("procedi-app");
    expect(documento).toContain('type="module"');
    expect(documento).toContain('src="/src/main.jsx"');
  });
});
