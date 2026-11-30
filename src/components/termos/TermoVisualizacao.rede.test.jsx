import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TermoVisualizacao } from "./TermoVisualizacao.jsx";

afterEach(() => cleanup());

function linhas(container) {
  return [...container.querySelectorAll("header p")].map((p) => p.textContent);
}

describe("TermoVisualizacao: rede de caracterizacao", () => {
  it("estrutura: article, cabecalho com tres linhas, titulo em h1, sem rodape sem filho", () => {
    const { container } = render(<TermoVisualizacao />);
    expect(container.querySelectorAll("article")).toHaveLength(1);
    expect(container.querySelectorAll("header")).toHaveLength(1);
    expect(container.querySelectorAll("footer")).toHaveLength(0);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Termo de Consentimento LGPD",
    );
    expect(container.querySelectorAll("header svg")).toHaveLength(1);
    expect(linhas(container)).toEqual([
      "CLÍNICA:[Nome da Clínica] — [Endereço da Clínica] — Contato: [Telefone da Clínica]",
      "PROFISSIONAL:[Nome do Profissional] — Registro/CPF: [CPF/CRM do Profissional]",
      "PACIENTE:[Nome do Paciente] — CPF: [CPF do Paciente] — Contato: [Telefone do Paciente]",
    ]);
    expect(
      [...container.querySelectorAll("header p > span")].map(
        (s) => s.textContent,
      ),
    ).toEqual(["CLÍNICA:", "PROFISSIONAL:", "PACIENTE:"]);
  });

  it("com todos os dados, monta as tres linhas com separador e aparar espacos", () => {
    const { container } = render(
      <TermoVisualizacao
        titulo="Meu termo"
        clinicaCtx={{ nome: " Sol ", endereco: "Rua A, 10", telefone: "1133" }}
        profissionalCtx={{ nome: "Dra Lua", cpf: " 123 ", crm: "CRM-1" }}
        pacienteCtx={{ nome: " Ana ", cpf: "999", telefone: "5599" }}
      />,
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Meu termo",
    );
    expect(linhas(container)).toEqual([
      "CLÍNICA:Sol — Rua A, 10 — Contato: 1133",
      "PROFISSIONAL:Dra Lua — Registro/CPF: 123",
      "PACIENTE:Ana — CPF: 999 — Contato: 5599",
    ]);
  });

  it("campos em branco, nulos ou numericos: branco cai na reserva, numero vira texto", () => {
    const { container } = render(
      <TermoVisualizacao
        titulo=""
        clinicaCtx={{ nome: "   ", endereco: null, telefone: 1133 }}
        profissionalCtx={{ nome: 42, cpf: "  ", crm: "  CRM-2 " }}
        pacienteCtx={{ nome: "  ", nomeCompleto: " Ana Completa ", cpf: 7 }}
      />,
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Termo de Consentimento LGPD",
    );
    expect(linhas(container)).toEqual([
      "CLÍNICA:[Nome da Clínica] — [Endereço da Clínica] — Contato: 1133",
      "PROFISSIONAL:42 — Registro/CPF: CRM-2",
      "PACIENTE:Ana Completa — CPF: 7 — Contato: [Telefone do Paciente]",
    ]);
  });

  it("sem conteudo mostra so os dois paragrafos de reserva; com conteudo, nenhum deles", () => {
    const { container, rerender } = render(<TermoVisualizacao />);
    const corpo = () => container.querySelector("h1").nextElementSibling;
    expect(
      [...corpo().querySelectorAll("p")].map((p) => p.textContent),
    ).toEqual([
      "Autorizo o uso dos meus dados para o procedimento estético descrito neste termo.",
      "Declaro que o histórico que informei é verdadeiro.",
    ]);
    rerender(<TermoVisualizacao conteudo="<p>Corpo</p>" />);
    expect(corpo().textContent).toBe("Corpo");
    expect(screen.queryByText(/procedimento estético/)).toBeNull();
    rerender(<TermoVisualizacao conteudo="   " />);
    expect(screen.queryByText(/procedimento estético/)).toBeNull();
    expect(corpo().textContent).toBe("   ");
  });

  it("higieniza o HTML: tira script e atributos de evento, mantem class", () => {
    const { container } = render(
      <TermoVisualizacao
        conteudo={
          '<p class="destaque">Oi</p><script>window.__x=1</script><img src="a.png" onerror="window.__x=2">'
        }
      />,
    );
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("[onerror]")).toBeNull();
    expect(container.querySelector("p.destaque").textContent).toBe("Oi");
    expect(container.querySelector("img").getAttribute("src")).toBe("a.png");
    expect(window.__x).toBeUndefined();
  });

  it("troca o token do paciente pelo nome e mostra o filho no rodape", () => {
    const { container } = render(
      <TermoVisualizacao
        conteudo="Oi [NOME DO PACIENTE]"
        pacienteCtx={{ nome: "Ana" }}
      >
        <button type="button">Assinar</button>
      </TermoVisualizacao>,
    );
    expect(screen.getByText("Oi Ana")).toBeTruthy();
    const rodape = container.querySelector("article > footer");
    expect(rodape).not.toBeNull();
    expect(rodape.querySelector("button").textContent).toBe("Assinar");
    expect(container.querySelector("article").lastElementChild).toBe(rodape);
  });
});
