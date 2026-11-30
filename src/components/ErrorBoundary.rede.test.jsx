import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ErrorBoundary } from "./ErrorBoundary.jsx";

const RASTRO = "Erro capturado no ErrorBoundary:";

function Cai({ falha }) {
  throw falha;
}

function normalizar(no) {
  if (no.nodeType === 3) return no.textContent;
  const attrs = [...no.attributes]
    .map((a) =>
      a.name === "class"
        ? `class=${a.value.split(/\s+/).filter(Boolean).sort().join(" ")}`
        : `${a.name}=${a.value}`,
    )
    .sort()
    .join(";");
  return `<${no.tagName.toLowerCase()} ${attrs}>${[...no.childNodes].map(normalizar).join("")}</>`;
}
const digital = (c) =>
  createHash("sha1")
    .update([...c.childNodes].map(normalizar).join(""))
    .digest("hex")
    .slice(0, 12);

function cair(falha) {
  return render(
    <ErrorBoundary>
      <Cai falha={falha} />
    </ErrorBoundary>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("rede - ErrorBoundary", () => {
  it("DOM da tela de queda (impressao digital) e botao", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { container } = cair(new Error("falha de ensaio"));
    expect(digital(container)).toBe("98d4a3931823");
    const botoes = container.querySelectorAll("button");
    expect(botoes).toHaveLength(1);
    expect(botoes[0].getAttribute("type")).toBe("button");
    expect(botoes[0].textContent).toBe("Recarregar");
  });

  it("textos fixos e a mensagem do erro no paragrafo de detalhe", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    cair(new Error("falha de ensaio"));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "O app encontrou um erro",
    );
    expect(screen.getByText("falha de ensaio").tagName.toLowerCase()).toBe("p");
  });

  it.each([
    ["mensagem vazia", new Error("")],
    ["so espacos", new Error("   ")],
    ["sem mensagem", {}],
    ["mensagem nao texto", { message: 42 }],
    ["falha nula", null],
    ["falha indefinida", undefined],
  ])("sem detalhe aproveitavel (%s) mostra o texto padrao", (_n, falha) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    cair(falha);
    expect(
      screen.getByText("Erro inesperado ao carregar a aplicacao."),
    ).toBeTruthy();
  });

  it("mensagem com espacos nas pontas e mostrada como veio", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { container } = cair(new Error("  oi  "));
    expect(container.querySelector("p.break-words").textContent).toBe("  oi  ");
  });

  it("recarregar chama location.reload uma vez por clique", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const recarregar = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload: recarregar });
    cair(new Error("x"));
    fireEvent.click(screen.getByRole("button", { name: "Recarregar" }));
    fireEvent.click(screen.getByRole("button", { name: "Recarregar" }));
    expect(recarregar).toHaveBeenCalledTimes(2);
  });

  it("sem queda devolve so os filhos, sem moldura", () => {
    const { container } = render(
      <ErrorBoundary>
        <p>a</p>
        <p>b</p>
      </ErrorBoundary>,
    );
    expect(container.innerHTML).toBe("<p>a</p><p>b</p>");
  });

  it("em desenvolvimento deixa rastro no console; fora dele nao", () => {
    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    const falha = new Error("rastro");
    vi.stubEnv("MODE", "development");
    cair(falha);
    const chamadas = erro.mock.calls.filter((c) => c[0] === RASTRO);
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0][1]).toBe(falha);

    erro.mockClear();
    vi.stubEnv("MODE", "production");
    cair(new Error("outro"));
    expect(erro.mock.calls.filter((c) => c[0] === RASTRO)).toHaveLength(0);
  });
});
