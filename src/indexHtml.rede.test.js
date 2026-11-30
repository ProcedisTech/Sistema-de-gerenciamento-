import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import process from "node:process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const texto = readFileSync(resolve(process.cwd(), "index.html"), "utf8");
const doc = new DOMParser().parseFromString(texto, "text/html");
const impressao = (s) => createHash("sha1").update(s).digest("hex");
const attrs = (el) =>
  Object.fromEntries([...el.attributes].map((a) => [a.name, a.value]));

describe("index.html (rede, original)", () => {
  it("documento: doctype, idioma e classes", () => {
    expect(texto.trimStart().toLowerCase().startsWith("<!doctype html>")).toBe(
      true,
    );
    expect(attrs(doc.documentElement)).toEqual({
      lang: "pt-BR",
      translate: "no",
      class: "notranslate",
    });
    expect(attrs(doc.body)).toEqual({ translate: "no", class: "notranslate" });
  });

  it("metatags: nome e conteudo", () => {
    expect([...doc.head.querySelectorAll("meta")].map(attrs)).toEqual([
      { charset: "UTF-8" },
      { name: "google", content: "notranslate" },
      { name: "theme-color", content: "#14B8A6" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Procedi" },
      { name: "viewport", content: "width=device-width, initial-scale=1.0" },
    ]);
  });

  it("links: icone, apple-touch, preconnect e fonte", () => {
    const links = [...doc.head.querySelectorAll("link")].map(attrs);
    expect(links).toHaveLength(5);
    expect(links[0]).toEqual({
      rel: "icon",
      type: "image/svg+xml",
      href: "/favicon.svg",
    });
    expect(links[1]).toEqual({
      rel: "apple-touch-icon",
      href: "/apple-touch-icon-180x180.png",
    });
    expect(links[2]).toEqual({
      rel: "preconnect",
      href: "https://fonts.googleapis.com",
    });
    expect(links[3]).toEqual({
      rel: "preconnect",
      href: "https://fonts.gstatic.com",
      crossorigin: "",
    });
    expect(Object.keys(links[4])).toEqual(["href", "rel"]);
    expect(links[4].rel).toBe("stylesheet");
    expect(links[4].href).toMatch(
      /^https:\/\/fonts\.googleapis\.com\/css2\?family=/,
    );
    expect(links[4].href).toContain("Bricolage+Grotesque");
    expect(links[4].href).toContain("Inter");
    expect(links[4].href).toContain("Sora");
    expect(links[4].href.length).toBe(161);
    expect(impressao(links[4].href)).toBe(
      "7d1a02779c3a41dd38f0ebe49487a3825bca1d09",
    );
  });

  it("title", () => {
    expect(doc.title).toBe("procedi-app");
    expect(doc.head.querySelectorAll("title")).toHaveLength(1);
  });

  it("corpo: raiz, pilha de toasts e script", () => {
    expect([...doc.body.children].map((e) => e.tagName)).toEqual([
      "DIV",
      "DIV",
      "SCRIPT",
    ]);
    const raiz = doc.getElementById("root");
    expect(attrs(raiz)).toEqual({
      id: "root",
      translate: "no",
      class: "notranslate",
    });
    expect(raiz.children).toHaveLength(0);
    const toast = doc.getElementById("procedi-toast-root");
    const a = attrs(toast);
    expect(Object.keys(a)).toEqual([
      "id",
      "translate",
      "class",
      "aria-label",
      "style",
    ]);
    expect(a.translate).toBe("no");
    expect(a.class).toBe("notranslate");
    expect(a["aria-label"].length).toBe(12);
    expect(impressao(a["aria-label"])).toBe(
      "e9c967ca10632b65644e38bc06185e8e21be81d3",
    );
    expect(a.style.replace(/\s+/g, " ").trim()).toBe(
      "position: fixed; left: 0; right: 0; top: 0; z-index: 2147483647; pointer-events: none; display: flex; flex-direction: column; align-items: center; gap: 0.5rem; padding: 1rem; padding-top: max(1rem, env(safe-area-inset-top, 0px));",
    );
    expect(toast.children).toHaveLength(0);
    expect(attrs(doc.querySelector("script"))).toEqual({
      type: "module",
      src: "/src/main.jsx",
    });
    expect(doc.querySelectorAll("script")).toHaveLength(1);
  });
});
