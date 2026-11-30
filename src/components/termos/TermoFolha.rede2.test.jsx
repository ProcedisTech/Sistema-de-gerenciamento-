import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TermoFolha } from "./TermoFolha.jsx";

const conteudo = "<p>A [NOME DO PROCEDIMENTO] Z</p>";
const LINHA = "_".repeat(45);
const texto = (container) => container.querySelector(".ql-editor")?.textContent;
function vista(props) {
  const r = render(<TermoFolha conteudo={conteudo} {...props} />);
  return { ...r, txt: texto(r.container) };
}

describe("rede2 - TermoFolha procedimento na visualizacao", () => {
  it("sem procedimento, vira a linha em branco", () => {
    expect(vista({}).txt).toBe(`A ${LINHA} Z`);
  });

  it("procedimentoCtx (texto ou objeto), nomeProcedimento e procedimentos entram no lugar", () => {
    expect(vista({ procedimentoCtx: "Botox" }).txt).toBe("A Botox Z");
    expect(vista({ procedimentoCtx: { nome: "Preenchimento" } }).txt).toBe(
      "A Preenchimento Z",
    );
    expect(vista({ nomeProcedimento: "Peeling" }).txt).toBe("A Peeling Z");
    expect(vista({ procedimentos: [{ nome: "L1" }, { nome: "L2" }] }).txt).toBe(
      "A L1, L2 Z",
    );
  });

  it("a prop chamada procedimento nao conta", () => {
    expect(vista({ procedimento: "Botox" }).txt).toBe(`A ${LINHA} Z`);
  });

  it("precedencia: procedimentoCtx vence nomeProcedimento, que vence a lista", () => {
    const todos = {
      procedimentoCtx: "P1",
      nomeProcedimento: "P2",
      procedimentos: [{ nome: "P3" }],
    };
    expect(vista(todos).txt).toBe("A P1 Z");
    expect(
      vista({ nomeProcedimento: "P2", procedimentos: [{ nome: "P3" }] }).txt,
    ).toBe("A P2 Z");
  });

  it("trocar cada entrada reprocessa o conteudo", () => {
    const { container, rerender } = render(<TermoFolha conteudo={conteudo} />);
    expect(texto(container)).toBe(`A ${LINHA} Z`);
    rerender(<TermoFolha conteudo={conteudo} procedimentoCtx="P1" />);
    expect(texto(container)).toBe("A P1 Z");
    rerender(<TermoFolha conteudo={conteudo} nomeProcedimento="P2" />);
    expect(texto(container)).toBe("A P2 Z");
    rerender(
      <TermoFolha conteudo={conteudo} procedimentos={[{ nome: "P3" }]} />,
    );
    expect(texto(container)).toBe("A P3 Z");
    rerender(
      <TermoFolha
        conteudo="<p>[NOME DO PACIENTE]</p>"
        pacienteCtx={{ nome: "Ana" }}
      />,
    );
    expect(texto(container)).toBe("Ana");
    rerender(
      <TermoFolha
        conteudo="<p>[NOME DO PACIENTE]</p>"
        pacienteCtx={{ nome: "Bia" }}
      />,
    );
    expect(texto(container)).toBe("Bia");
    rerender(
      <TermoFolha
        conteudo="<p>[NOME DA CLÍNICA]</p>"
        clinicaCtx={{ nome: "Cli" }}
      />,
    );
    expect(texto(container)).toBe("Cli");
    rerender(
      <TermoFolha
        conteudo="<p>[NOME DO PROFISSIONAL]</p>"
        profissionalCtx={{ nome: "Dra" }}
      />,
    );
    expect(texto(container)).toBe("Dra");
  });

  it("sanitiza scripts e mantem class", () => {
    const { container } = render(
      <TermoFolha
        conteudo={
          '<p class="ql-align-center">ok<script>window.__x=1</script><img src=x onerror="window.__x=2"></p>'
        }
      />,
    );
    expect(container.querySelector("script")).toBeNull();
    expect(container.innerHTML).not.toContain("onerror");
    expect(container.querySelector(".ql-align-center")).not.toBeNull();
    expect(window.__x).toBeUndefined();
  });
});

describe("rede2 - TermoFolha modos", () => {
  it("visualizacao: moldura estatica, titulo padrao, sem toolbar", () => {
    const { container } = vista({});
    expect(container.firstChild.className).toBe("a4-canvas a4-canvas--static");
    expect(container.querySelector(".termo-folha").className).toBe(
      "termo-folha",
    );
    expect(container.querySelector("h3").textContent).toBe(
      "Termo de Consentimento LGPD",
    );
    expect(container.querySelector("#termo-folha-toolbar")).toBeNull();
    expect(container.querySelector("input")).toBeNull();
    expect(
      container.querySelector(".ql-editor").getAttribute("contenteditable"),
    ).toBe("false");
  });

  it("visualizacao: titulo informado e cabecalho com marcadores de contexto ausente", () => {
    const { container } = vista({ titulo: "Meu termo" });
    expect(container.querySelector("h3").textContent).toBe("Meu termo");
    const cab = container.textContent;
    for (const m of [
      "[Nome da Clínica]",
      "[Endereço da Clínica]",
      "[Telefone da Clínica]",
      "[Nome do Profissional]",
      "[CPF/CRM do Profissional]",
      "[Nome do Paciente]",
      "[CPF do Paciente]",
      "[Telefone do Paciente]",
    ]) {
      expect(cab).toContain(m);
    }
  });

  it("cabecalho usa os contextos; CPF vence CRM", () => {
    const { container } = vista({
      clinicaCtx: { nome: "Cli", endereco: "Rua 1", telefone: "111" },
      profissionalCtx: { nome: "Dra", crm: "CRM9" },
      pacienteCtx: { nome: "Ana", cpf: "222", telefone: "333" },
    });
    const t = container.textContent;
    for (const s of ["Cli", "Rua 1", "111", "CRM9", "222", "333"])
      expect(t).toContain(s);
    const { container: c2 } = vista({
      profissionalCtx: { cpf: "CPF1", crm: "CRM9" },
    });
    expect(c2.textContent).toContain("CPF1");
    expect(c2.textContent).not.toContain("CRM9");
  });

  it("edicao: toolbar, titulo em input, conteudo cru e callbacks", () => {
    const onChangeTitulo = vi.fn();
    const { container } = render(
      <TermoFolha
        editavel
        titulo="T"
        conteudo={conteudo}
        onChangeTitulo={onChangeTitulo}
        procedimentoCtx="Botox"
      />,
    );
    expect(container.querySelector("#termo-folha-toolbar")).not.toBeNull();
    expect(container.querySelector(".termo-folha").className).toBe(
      "termo-folha termo-folha--edit",
    );
    expect(container.querySelector("h3")).toBeNull();
    expect(texto(container)).toBe("A [NOME DO PROCEDIMENTO] Z");
    const input = container.querySelector("input[aria-label='Nome do termo']");
    expect(input.value).toBe("T");
    fireEvent.change(input, { target: { value: "Novo" } });
    expect(onChangeTitulo).toHaveBeenCalledWith("Novo");
    expect(container.querySelector(".a4-canvas--scroll")).not.toBeNull();
  });

  it("edicao: sem titulo o input fica vazio; sem callback nao quebra", () => {
    const { container } = render(<TermoFolha editavel conteudo="" />);
    const input = container.querySelector("input");
    expect(input.value).toBe("");
    expect(() =>
      fireEvent.change(input, { target: { value: "x" } }),
    ).not.toThrow();
  });

  it("erro de titulo so aparece na edicao", () => {
    const ed = render(
      <TermoFolha editavel tituloError conteudo="" />,
    ).container;
    expect(ed.textContent).toContain("Título obrigatório");
    expect(ed.querySelector("input").parentElement.className).toContain(
      "border-b-2 border-[#dc2626]",
    );
    const sem = render(<TermoFolha editavel conteudo="" />).container;
    expect(sem.textContent).not.toContain("Título obrigatório");
    expect(sem.querySelector("input").parentElement.className).toContain(
      "border-b border-[#e2e8f0]",
    );
    const vis = render(<TermoFolha tituloError conteudo="" />).container;
    expect(vis.textContent).not.toContain("Título obrigatório");
  });
});
