// @vitest-environment jsdom
/**
 * Rede do Step5Finalization (caixa-preta, gravada do original).
 * Cobre o resumo (título, rótulo, observações), fotos, alertas, assinaturas, modelo de orientações,
 * WhatsApp, PDF e edição das orientações.
 */
import { createHash } from "node:crypto";
import React, { StrictMode } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const toastMock = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  info: vi.fn(),
  toast: vi.fn(),
  dismiss: vi.fn(),
}));
const perfilMock = vi.hoisted(() => ({ getOrientacoesTemplate: vi.fn() }));
const pdf = vi.hoisted(() => ({ calls: [], saved: [], falha: false }));

vi.mock("../../contexts/useToast.js", () => ({ useToast: () => toastMock }));
vi.mock("../../services/api.js", () => ({ perfilApi: perfilMock }));
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({
    pronto: true,
    fuso: "America/Sao_Paulo",
    hojeIso: "2026-10-06",
  }),
}));
vi.mock("jspdf", () => {
  class J {
    constructor() {
      if (pdf.falha) throw new Error("boom");
      this.internal = { getNumberOfPages: () => 1 };
    }
    splitTextToSize(t) {
      return [String(t)];
    }
    text(t) {
      pdf.calls.push(t);
    }
    save(n) {
      pdf.saved.push(n);
    }
    addPage() {}
    setPage() {}
    addImage() {}
  }
  for (const m of [
    "setFontSize",
    "setFont",
    "setTextColor",
    "setFillColor",
    "setDrawColor",
    "setLineWidth",
    "line",
    "rect",
    "roundedRect",
  ]) {
    J.prototype[m] = function () {};
  }
  return { default: J };
});

import { Step5Finalization } from "./Step5Finalization.jsx";

const base = {
  procedureDateIso: "2026-10-06",
  setStep5Errors: () => {},
  setOrientacoesDoItem: () => {},
};
const L = (d, checado = true, ordem = 0) => ({
  id: `id-${d}`,
  descricao: d,
  ordem,
  checado,
});
const item = (nome, orient, extra = {}) => ({
  itemId: `i-${nome}`,
  nome,
  orient,
  legado: false,
  ...extra,
});
const resumoTexto = (container) =>
  container.querySelector("div.space-y-4").textContent;
const resumoDivs = (container) => [
  ...container.querySelector("div.space-y-4").querySelectorAll("div"),
];
const porTexto = (container, t) =>
  resumoDivs(container).find(
    (d) => d.children.length === 0 && d.textContent === t,
  );

beforeEach(() => {
  perfilMock.getOrientacoesTemplate.mockReset();
  perfilMock.getOrientacoesTemplate.mockResolvedValue([]);
  Object.values(toastMock).forEach((f) => f.mockClear());
  pdf.calls.length = 0;
  pdf.saved.length = 0;
  pdf.falha = false;
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("Step5Finalization — rede: textos dos três blocos e cabeçalho", () => {
  it("título h3 text-[20px], rótulo em maiúsculas e parágrafo das observações com whitespace-pre-wrap", () => {
    const { container } = render(
      <Step5Finalization
        {...base}
        nomeProcedimento="Toxina"
        observacoesProcedimento={"Obs linha 1\nlinha 2"}
      />,
    );
    const h3 = screen.getByRole("heading", { level: 3 });
    expect(h3.textContent).toBe("Finalização do Procedimento");
    expect(h3.className).toBe("text-[20px] font-bold text-[#0f172a]");
    const sub = screen.getByText("Orientações e confirmações finais");
    expect(sub.tagName).toBe("P");
    expect(sub.className).toBe("text-[14px] font-medium text-[#64748b]");

    const rotulo = porTexto(container, "Procedimento");
    expect(rotulo.className).toBe(
      "text-[12px] font-bold uppercase tracking-widest text-[#94a3b8]",
    );
    const nome = porTexto(container, "Toxina");
    expect(nome.className).toBe("text-[15px] font-semibold text-[#0f172a]");
    const obs = porTexto(container, "Obs linha 1\nlinha 2");
    expect(obs.className).toBe(
      "mt-1 text-[13px] leading-relaxed text-[#475569] whitespace-pre-wrap",
    );
  });

  it("cabeçalho do resumo, h4s, botões e rodapé", () => {
    const { container } = render(<Step5Finalization {...base} />);
    expect(
      screen.getByRole("heading", { level: 4, name: "Resumo do Atendimento" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", {
        level: 4,
        name: "Orientações Pós-Procedimento",
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Exportar PDF" }).getAttribute("type"),
    ).toBe("button");
    expect(
      screen
        .getByRole("button", { name: "Enviar por WhatsApp" })
        .getAttribute("type"),
    ).toBe("button");
    const t = resumoTexto(container);
    expect(t).toContain("Procedi — Sistema de Gestão Clínica");
    expect(t).toMatch(/Gerado em \d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}/);
    expect(t).toContain(
      "Documento gerado pelo sistema Procedi — válido como registro clínico interno",
    );
  });

  it("vazio: paciente e data com travessão, sem blocos opcionais, sem itens mostra Carregando", () => {
    const { container } = render(
      <Step5Finalization {...base} procedureDateIso="" />,
    );
    expect(porTexto(container, "Paciente")).toBeTruthy();
    expect(porTexto(container, "—")).toBeTruthy();
    expect(resumoTexto(container)).not.toMatch(
      /Queixa|Alertas Clínicos|Registro Fotográfico|Termo de Consentimento/,
    );
    expect(porTexto(container, "Procedimento")).toBeUndefined();
    expect(screen.getByText("Carregando orientações…").tagName).toBe("P");
    expect(container.querySelector("section")).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Adicionar orientação/ }),
    ).toBeNull();
  });

  it("paciente: nome, idade, CPF, data em dd/mm/aaaa e profissional", () => {
    const { container } = render(
      <Step5Finalization
        {...base}
        pacienteNome="Ana"
        pacienteIdade={30}
        pacienteCpf="123"
        nomeUsuario="Dra"
      />,
    );
    expect(porTexto(container, "Ana, 30 anos")).toBeTruthy();
    expect(porTexto(container, "CPF: 123")).toBeTruthy();
    expect(porTexto(container, "06/10/2026")).toBeTruthy();
    expect(porTexto(container, "Profissional: Dra")).toBeTruthy();
    expect(porTexto(container, "Data e Profissional")).toBeTruthy();
  });

  it("idade 0 não aparece", () => {
    const { container } = render(
      <Step5Finalization {...base} pacienteNome="B" pacienteIdade={0} />,
    );
    expect(porTexto(container, "B")).toBeTruthy();
  });
});

describe("Step5Finalization — rede: bloco do procedimento", () => {
  it("só nome: rótulo singular + nome", () => {
    const { container } = render(
      <Step5Finalization {...base} nomeProcedimento="Toxina" />,
    );
    expect(porTexto(container, "Procedimento")).toBeTruthy();
    expect(porTexto(container, "Toxina")).toBeTruthy();
  });

  it('nome genérico "Procedimento 1" some da tela, mas o rótulo fica', () => {
    const { container } = render(
      <Step5Finalization {...base} nomeProcedimento="Procedimento 1" />,
    );
    expect(porTexto(container, "Procedimento")).toBeTruthy();
    expect(porTexto(container, "Procedimento 1")).toBeUndefined();
  });

  it("só observação (sem nome): o bloco não aparece", () => {
    const { container } = render(
      <Step5Finalization {...base} observacoesProcedimento="So obs" />,
    );
    expect(resumoTexto(container)).not.toContain("So obs");
    expect(porTexto(container, "Procedimento")).toBeUndefined();
  });

  it("nome e observação juntos", () => {
    const { container } = render(
      <Step5Finalization
        {...base}
        nomeProcedimento="Toxina"
        observacoesProcedimento="Obs"
      />,
    );
    expect(porTexto(container, "Obs")).toBeTruthy();
  });

  it("lote de 1: rótulo singular com o nome do lote", () => {
    const { container } = render(
      <Step5Finalization
        {...base}
        procedimentosLote={[{ procedimentoNome: "Toxina" }]}
      />,
    );
    expect(porTexto(container, "Procedimento")).toBeTruthy();
    expect(porTexto(container, "Toxina")).toBeTruthy();
  });

  it("lote de 2: rótulo plural, cada nome em linha própria, observação ao fim; nome do prop ignorado", () => {
    const { container } = render(
      <Step5Finalization
        {...base}
        nomeProcedimento="Z"
        procedimentosLote={[
          { procedimentoNome: "Toxina" },
          { procedimentoNome: "Fio" },
        ]}
        observacoesProcedimento="O"
      />,
    );
    expect(porTexto(container, "Procedimentos")).toBeTruthy();
    expect(porTexto(container, "Toxina")).toBeTruthy();
    expect(porTexto(container, "Fio")).toBeTruthy();
    expect(porTexto(container, "O")).toBeTruthy();
    expect(porTexto(container, "Z")).toBeUndefined();
  });

  it("lote: nome genérico filtrado, aceita nomeProcedimento como reserva; rótulo segue plural", () => {
    const { container } = render(
      <Step5Finalization
        {...base}
        procedimentosLote={[
          { procedimentoNome: "Procedimento 1" },
          { nomeProcedimento: "Fio" },
        ]}
      />,
    );
    expect(porTexto(container, "Procedimentos")).toBeTruthy();
    expect(porTexto(container, "Fio")).toBeTruthy();
    expect(porTexto(container, "Procedimento 1")).toBeUndefined();
  });
});

describe("Step5Finalization — rede: queixa, alertas, fotos, assinaturas", () => {
  it("queixa", () => {
    const { container } = render(
      <Step5Finalization {...base} queixa="Rugas" />,
    );
    expect(porTexto(container, "Queixa")).toBeTruthy();
    expect(porTexto(container, "Rugas").className).toBe(
      "text-[13px] leading-relaxed text-[#475569]",
    );
  });

  it("alertas: alergia com ⚠, anamnese com •, sem repetir a mesma chave e no máximo 3", () => {
    const { container } = render(
      <Step5Finalization
        {...base}
        alertasAlergia={[{ key: "a", titulo: "Alergia", valor: "Latex" }]}
        alertasAnamnese={[
          { key: "a", titulo: "Alergia", valor: "Latex" },
          { key: "b", titulo: "T2", valor: "V2" },
          { key: "c", titulo: "T3", valor: "V3" },
          { key: "d", titulo: "T4", valor: "V4" },
          { key: "e", titulo: "T5", valor: "V5" },
        ]}
      />,
    );
    expect(porTexto(container, "Alertas Clínicos").className).toBe(
      "text-[12px] font-bold uppercase tracking-widest text-[#dc2626]",
    );
    expect(porTexto(container, "⚠ Alergia: Latex")).toBeTruthy();
    expect(porTexto(container, "• T2: V2")).toBeTruthy();
    expect(porTexto(container, "• T3: V3")).toBeTruthy();
    expect(porTexto(container, "• T4: V4")).toBeTruthy();
    expect(porTexto(container, "• T5: V5")).toBeUndefined();
    expect(porTexto(container, "• Alergia: Latex")).toBeUndefined();
  });

  it("só alergia e só anamnese também mostram o bloco", () => {
    const a = render(
      <Step5Finalization
        {...base}
        alertasAlergia={[{ key: "a", titulo: "T", valor: "V" }]}
      />,
    );
    expect(porTexto(a.container, "⚠ T: V")).toBeTruthy();
    a.unmount();
    const b = render(
      <Step5Finalization
        {...base}
        alertasAnamnese={[{ key: "a", titulo: "T", valor: "V" }]}
      />,
    );
    expect(porTexto(b.container, "• T: V")).toBeTruthy();
  });

  it("fotos: total, seções, ordem, img com alt vazio e crossOrigin, botão Anotar com índice", () => {
    const onAval = vi.fn();
    const onProc = vi.fn();
    const { container } = render(
      <Step5Finalization
        {...base}
        fotosAvaliacao={[{ url: "http://x/a.jpg" }]}
        fotosProcedimento={[
          { url: "http://x/b.jpg" },
          { url: "http://x/c.jpg" },
        ]}
        onAnnotateEvaluationPhoto={onAval}
        onAnnotateProcedurePhoto={onProc}
      />,
    );
    expect(porTexto(container, "Registro Fotográfico")).toBeTruthy();
    expect(porTexto(container, "3 foto(s) registrada(s)").className).toBe(
      "mt-0.5 text-[13px] text-[#64748b]",
    );
    expect(porTexto(container, "Avaliação (1)").className).toContain(
      "text-[#00a88e]",
    );
    expect(porTexto(container, "Procedimento (2)").className).toContain(
      "text-[#64748b]",
    );
    const imgs = [...container.querySelectorAll("img")];
    expect(imgs.map((i) => i.getAttribute("src"))).toEqual([
      "http://x/a.jpg",
      "http://x/b.jpg",
      "http://x/c.jpg",
    ]);
    imgs.forEach((i) => {
      expect(i.getAttribute("alt")).toBe("");
      expect(i.getAttribute("crossorigin")).toBe("anonymous");
    });
    const anotar = screen.getAllByRole("button", { name: "Anotar" });
    expect(anotar).toHaveLength(3);
    fireEvent.click(anotar[0]);
    fireEvent.click(anotar[1]);
    fireEvent.click(anotar[2]);
    expect(onAval.mock.calls).toEqual([[0]]);
    expect(onProc.mock.calls).toEqual([[0], [1]]);
  });

  it("fotos sem callbacks: sem botão Anotar; só avaliação ou só procedimento", () => {
    const a = render(
      <Step5Finalization {...base} fotosAvaliacao={[{ url: "u1" }]} />,
    );
    expect(porTexto(a.container, "1 foto(s) registrada(s)")).toBeTruthy();
    expect(porTexto(a.container, "Avaliação (1)")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Anotar" })).toBeNull();
    a.unmount();
    const b = render(
      <Step5Finalization {...base} fotosProcedimento={[{ url: "u2" }]} />,
    );
    expect(porTexto(b.container, "Procedimento (1)")).toBeTruthy();
    expect(porTexto(b.container, "Avaliação (1)")).toBeUndefined();
  });

  it("assinaturas: título do termo, as duas, timestamps", () => {
    const { container } = render(
      <Step5Finalization
        {...base}
        termoTitulo="Termo X"
        profissionalAssinaturaDataUrl="data:image/png;base64,AA"
        termoAssinaturaDataUrl="data:image/png;base64,BB"
        profAssinaturaTimestamp={1700000000000}
        patAssinaturaTimestamp={1700000100000}
      />,
    );
    expect(porTexto(container, "Termo X").className).toBe(
      "text-[12px] font-bold uppercase tracking-widest text-[#94a3b8]",
    );
    expect(porTexto(container, "Profissional")).toBeTruthy();
    expect(
      resumoDivs(container).filter(
        (d) => d.children.length === 0 && d.textContent === "Paciente",
      ),
    ).toHaveLength(2);
    expect(porTexto(container, "14/11/2023, 19:13")).toBeTruthy();
    expect(porTexto(container, "14/11/2023, 19:15")).toBeTruthy();
    expect(
      [...container.querySelectorAll("img")].map((i) => i.getAttribute("alt")),
    ).toEqual(["", ""]);
  });

  it('só profissional ou só paciente; sem título usa "Termo de Consentimento"; sem hora mostra —', () => {
    const a = render(
      <Step5Finalization {...base} profissionalAssinaturaDataUrl="data:x" />,
    );
    expect(porTexto(a.container, "Termo de Consentimento")).toBeTruthy();
    expect(porTexto(a.container, "Profissional")).toBeTruthy();
    expect(a.container.querySelectorAll("img")).toHaveLength(1);
    expect(
      resumoDivs(a.container).filter(
        (d) => d.children.length === 0 && d.textContent === "—",
      ),
    ).toHaveLength(2);
    a.unmount();
    const b = render(
      <Step5Finalization {...base} termoAssinaturaDataUrl="data:x" />,
    );
    expect(
      resumoDivs(b.container).some(
        (d) =>
          d.children.length === 0 &&
          d.textContent === "Paciente" &&
          d.className.includes("text-[11px]"),
      ),
    ).toBe(true);
    expect(b.container.querySelectorAll("img")).toHaveLength(1);
  });
});

describe("Step5Finalization — rede: modelo de orientações (efeito de carga)", () => {
  it("orient null chama o modelo do perfil 1 vez por item e grava renumerado com id novo e checado false", async () => {
    perfilMock.getOrientacoesTemplate.mockResolvedValue([
      { descricao: "B", ordem: 5 },
      { descricao: "A", ordem: 2 },
    ]);
    const set = vi.fn();
    render(
      <Step5Finalization
        {...base}
        setOrientacoesDoItem={set}
        itensOrientacoes={[item("Toxina", null)]}
      />,
    );
    await waitFor(() => expect(set).toHaveBeenCalledTimes(1));
    expect(perfilMock.getOrientacoesTemplate.mock.calls).toEqual([["Toxina"]]);
    const [indice, lista] = set.mock.calls[0];
    expect(indice).toBe(0);
    expect(lista).toHaveLength(2);
    expect(lista.map((r) => r.ordem)).toEqual([0, 1]);
    lista.forEach((r) => expect(typeof r.id).toBe("string"));
  });

  it("nome com espaços é aparado antes de pedir", async () => {
    const set = vi.fn();
    render(
      <Step5Finalization
        {...base}
        setOrientacoesDoItem={set}
        itensOrientacoes={[item("  Toxina  ", null)]}
      />,
    );
    await waitFor(() => expect(set).toHaveBeenCalled());
    expect(perfilMock.getOrientacoesTemplate.mock.calls).toEqual([["Toxina"]]);
  });

  it("StrictMode: o modelo é pedido uma vez e gravado uma vez", async () => {
    const set = vi.fn();
    render(
      <StrictMode>
        <Step5Finalization
          {...base}
          setOrientacoesDoItem={set}
          itensOrientacoes={[item("Toxina", null)]}
        />
      </StrictMode>,
    );
    await waitFor(() => expect(set).toHaveBeenCalled());
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(perfilMock.getOrientacoesTemplate).toHaveBeenCalledTimes(1);
    expect(set).toHaveBeenCalledTimes(1);
  });

  it("não pede para orient [], orient preenchida nem legado", async () => {
    const set = vi.fn();
    render(
      <Step5Finalization
        {...base}
        setOrientacoesDoItem={set}
        itensOrientacoes={[
          item("A", []),
          item("B", [L("x")]),
          item("C", null, { legado: true }),
        ]}
      />,
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(perfilMock.getOrientacoesTemplate).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });

  it("desmontar antes da resposta: não grava", async () => {
    let resolver;
    perfilMock.getOrientacoesTemplate.mockReturnValue(
      new Promise((r) => (resolver = r)),
    );
    const set = vi.fn();
    const { unmount } = render(
      <Step5Finalization
        {...base}
        setOrientacoesDoItem={set}
        itensOrientacoes={[item("Toxina", null)]}
      />,
    );
    unmount();
    await act(async () => {
      resolver([{ descricao: "x", ordem: 0 }]);
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(set).not.toHaveBeenCalled();
  });

  it("item sem itemId usa o índice como chave: um pedido por item", async () => {
    const set = vi.fn();
    render(
      <Step5Finalization
        {...base}
        setOrientacoesDoItem={set}
        itensOrientacoes={[
          { nome: "Toxina", orient: null },
          { nome: "Fio", orient: null },
        ]}
      />,
    );
    await waitFor(() => expect(set).toHaveBeenCalledTimes(2));
    expect(
      perfilMock.getOrientacoesTemplate.mock.calls.map((c) => c[0]).sort(),
    ).toEqual(["Fio", "Toxina"]);
  });

  const reserva = async (nome, quantidade, sha) => {
    const set = vi.fn();
    render(
      <Step5Finalization
        {...base}
        setOrientacoesDoItem={set}
        itensOrientacoes={[item(nome, null)]}
      />,
    );
    await waitFor(() => expect(set).toHaveBeenCalledTimes(1));
    const lista = set.mock.calls[0][1];
    const descricoes = lista.map((r) => r.descricao);
    expect(descricoes).toHaveLength(quantidade);
    expect(
      createHash("sha256").update(JSON.stringify(descricoes)).digest("hex"),
    ).toBe(sha);
    expect(lista.map((r) => r.ordem)).toEqual(descricoes.map((_, i) => i));
    lista.forEach((r) => expect(r.checado).toBe(false));
  };

  const SHA_GENERICA =
    "20d652e427f0aeebaf5251704efea8d85fcd77d7316d3934dbc060c512d7872a";

  it("modelo vazio: reserva por palavra-chave (toxina), 7 itens", async () => {
    await reserva(
      "Toxina botulínica",
      7,
      "523407be92ee8e8f65073cbfab1e8c8fab620e344e99f8be626f50478b4d53d7",
    );
  });

  it("modelo vazio: reserva por palavra-chave (preenchimento), 8 itens", async () => {
    await reserva(
      "Preenchimento",
      8,
      "da411d9e013aa1ba0447d1c39dd9df6f5892bf844ebf77d6698d524d28f6dc34",
    );
  });

  it("modelo vazio: reserva por palavra-chave (fio), 6 itens", async () => {
    await reserva(
      "Fio de PDO",
      6,
      "499fae66bb183af5ff6450b07c0dec8e19d1941dd1fdd538e7d62efe5a118543",
    );
  });

  it("modelo vazio: nome desconhecido usa a lista genérica, 6 itens", async () => {
    await reserva("Xyzqw", 6, SHA_GENERICA);
  });

  it("nome vazio não chama a api e usa a lista genérica", async () => {
    await reserva("", 6, SHA_GENERICA);
    expect(perfilMock.getOrientacoesTemplate).not.toHaveBeenCalled();
  });

  it("nome só com espaços não chama a api", async () => {
    await reserva("   ", 6, SHA_GENERICA);
    expect(perfilMock.getOrientacoesTemplate).not.toHaveBeenCalled();
  });

  it.each([404, 400])(
    "erro %i do modelo: reserva em silêncio, sem aviso no console",
    async (status) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      perfilMock.getOrientacoesTemplate.mockRejectedValue(
        Object.assign(new Error("x"), { status }),
      );
      await reserva("Xyzqw", 6, SHA_GENERICA);
      expect(warn).not.toHaveBeenCalled();
    },
  );

  it("erro 500 do modelo: console.warn com o nome e usa a reserva", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    perfilMock.getOrientacoesTemplate.mockRejectedValue(
      Object.assign(new Error("falhou"), { status: 500 }),
    );
    await reserva("Xyzqw", 6, SHA_GENERICA);
    expect(warn.mock.calls).toEqual([
      ["orientacoes-template (Xyzqw):", "falhou"],
    ]);
  });

  it("erro sem status: warn com a mensagem", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    perfilMock.getOrientacoesTemplate.mockRejectedValue(new Error("rede"));
    await reserva("Xyzqw", 6, SHA_GENERICA);
    expect(warn.mock.calls).toEqual([
      ["orientacoes-template (Xyzqw):", "rede"],
    ]);
  });
});

describe("Step5Finalization — rede: lista de orientações, edição e estados", () => {
  it("orient null: Carregando; orient []: Nenhuma orientação…; legado vazio: Sem orientações registradas.", () => {
    const { container } = render(
      <Step5Finalization
        {...base}
        itensOrientacoes={[
          item("A", null),
          item("B", []),
          item("C", [], { legado: true }),
        ]}
      />,
    );
    const secs = container.querySelectorAll("section");
    expect(secs[0].textContent).toContain("Carregando orientações…");
    expect(secs[1].textContent).toContain(
      "Nenhuma orientação. Adicione uma para continuar.",
    );
    expect(secs[2].textContent).toContain("Sem orientações registradas.");
    expect(secs[2].textContent).toContain(
      "Orientações do procedimento já registrado",
    );
    expect(
      [...secs].map((s) => s.getAttribute("data-item-orientacoes")),
    ).toEqual(["0", "1", "2"]);
  });

  it("um item: botão Adicionar no topo; vários itens: um por seção com h5 e nome padrão", () => {
    const um = render(
      <Step5Finalization {...base} itensOrientacoes={[item("A", [L("x")])]} />,
    );
    expect(
      screen.getAllByRole("button", { name: "Adicionar orientação" }),
    ).toHaveLength(1);
    expect(um.container.querySelector("h5")).toBeNull();
    expect(um.container.querySelector("section").className).toBe("");
    um.unmount();
    const varios = render(
      <Step5Finalization
        {...base}
        itensOrientacoes={[
          item("A", [L("x")]),
          { itemId: "q", nome: "  ", orient: [] },
        ]}
      />,
    );
    expect(
      [...varios.container.querySelectorAll("h5")].map((h) => h.textContent),
    ).toEqual(["A", "Procedimento 2"]);
    expect(
      screen.getAllByRole("button", { name: "Adicionar orientação" }),
    ).toHaveLength(2);
    expect(varios.container.querySelector("section").className).toBe(
      "border-t border-[#e2e8f0] pt-5",
    );
  });

  it("item legado: só leitura, checkbox desabilitado por aria, sem Adicionar, sem Remover", () => {
    const { container } = render(
      <Step5Finalization
        {...base}
        itensOrientacoes={[
          item("A", [L("feito", true), L("nao", false, 1)], { legado: true }),
        ]}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Adicionar orientação" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Remover orientação" }),
    ).toBeNull();
    const cbs = screen.getAllByRole("checkbox");
    expect(cbs.map((c) => c.getAttribute("aria-checked"))).toEqual([
      "true",
      "false",
    ]);
    cbs.forEach((c) => {
      expect(c.getAttribute("aria-disabled")).toBe("true");
      expect(c.tagName).toBe("SPAN");
    });
    expect(container.querySelectorAll("textarea")).toHaveLength(0);
    expect(screen.getByText("feito")).toBeTruthy();
  });

  it("ordena por ordem", () => {
    render(
      <Step5Finalization
        {...base}
        itensOrientacoes={[
          item("A", [L("c", true, 2), L("a", true, 0), L("b", true, 1)]),
        ]}
      />,
    );
    const textos = screen
      .getAllByRole("button")
      .map((b) => b.textContent)
      .filter((t) => ["a", "b", "c"].includes(t));
    expect(textos).toEqual(["a", "b", "c"]);
  });

  it("marcar grava a lista inteira renumerada e limpa o erro (função do pai)", () => {
    const set = vi.fn();
    const setErr = vi.fn();
    render(
      <Step5Finalization
        {...base}
        setOrientacoesDoItem={set}
        setStep5Errors={setErr}
        itensOrientacoes={[
          item("A", [L("um", false, 9), L("dois", false, 10)]),
        ]}
      />,
    );
    const cbs = screen.getAllByRole("checkbox");
    expect(cbs[0].getAttribute("aria-checked")).toBe("false");
    fireEvent.click(cbs[1]);
    expect(set).toHaveBeenCalledTimes(1);
    expect(set.mock.calls[0]).toEqual([
      0,
      [
        { id: "id-um", descricao: "um", ordem: 0, checado: false },
        { id: "id-dois", descricao: "dois", ordem: 1, checado: true },
      ],
    ]);
    expect(setErr).toHaveBeenCalledTimes(1);
    const fn = setErr.mock.calls[0][0];
    expect(fn({ orientacoes: true, outro: 1 })).toEqual({
      orientacoes: false,
      outro: 1,
    });
  });

  it("editar: clique abre textarea (rows 2, foco), digitar grava, blur fecha", () => {
    const set = vi.fn();
    const { container } = render(
      <Step5Finalization
        {...base}
        setOrientacoesDoItem={set}
        itensOrientacoes={[item("A", [L("um")])]}
      />,
    );
    fireEvent.click(screen.getByText("um"));
    const ta = container.querySelector("textarea");
    expect(ta.getAttribute("rows")).toBe("2");
    expect(ta.value).toBe("um");
    expect(document.activeElement).toBe(ta);
    expect(ta.getAttribute("data-campo-consulta")).toBe("item:i-A:orient");
    fireEvent.change(ta, { target: { value: "novo" } });
    expect(set.mock.calls[0]).toEqual([
      0,
      [{ id: "id-um", descricao: "novo", ordem: 0, checado: true }],
    ]);
    fireEvent.blur(ta);
    expect(container.querySelector("textarea")).toBeNull();
  });

  it('linha sem texto mostra "Clique para editar"', () => {
    render(
      <Step5Finalization
        {...base}
        itensOrientacoes={[item("A", [L("", false)])]}
      />,
    );
    expect(screen.getByText("Clique para editar").className).toBe(
      "text-[#94a3b8]",
    );
  });

  it("remover: aria-label, grava sem a linha renumerada e fecha a edição da linha", () => {
    const set = vi.fn();
    const { container } = render(
      <Step5Finalization
        {...base}
        setOrientacoesDoItem={set}
        itensOrientacoes={[item("A", [L("um", true, 0), L("dois", true, 1)])]}
      />,
    );
    fireEvent.click(screen.getByText("um"));
    expect(container.querySelector("textarea")).not.toBeNull();
    const rem = screen.getAllByRole("button", { name: "Remover orientação" });
    expect(rem).toHaveLength(2);
    fireEvent.click(rem[0]);
    expect(set.mock.calls[0]).toEqual([
      0,
      [{ id: "id-dois", descricao: "dois", ordem: 0, checado: true }],
    ]);
    expect(container.querySelector("textarea")).toBeNull();
  });

  it("adicionar: grava lista + linha vazia com id novo, ordem = tamanho, checado false", () => {
    const set = vi.fn();
    render(
      <Step5Finalization
        {...base}
        setOrientacoesDoItem={set}
        itensOrientacoes={[item("A", [L("um")])]}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Adicionar orientação" }),
    );
    const [indice, lista] = set.mock.calls[0];
    expect(indice).toBe(0);
    expect(lista).toHaveLength(2);
    expect(lista[1]).toEqual({
      id: expect.any(String),
      descricao: "",
      ordem: 1,
      checado: false,
    });
  });

  it("adicionar com vários itens usa o índice da seção", () => {
    const set = vi.fn();
    render(
      <Step5Finalization
        {...base}
        setOrientacoesDoItem={set}
        itensOrientacoes={[item("A", [L("a")]), item("B", [])]}
      />,
    );
    fireEvent.click(
      screen.getAllByRole("button", { name: "Adicionar orientação" })[1],
    );
    expect(set.mock.calls[0][0]).toBe(1);
    expect(set.mock.calls[0][1]).toEqual([
      { id: expect.any(String), descricao: "", ordem: 0, checado: false },
    ]);
  });

  it("erro de validação: borda vermelha e alerta só no item sem marcada", () => {
    const { container } = render(
      <Step5Finalization
        {...base}
        step5Errors={{ orientacoes: true }}
        itensSemOrientacaoMarcada={[1]}
        itensOrientacoes={[item("A", [L("a")]), item("B", [L("b", false)])]}
      />,
    );
    const alertas = screen.getAllByRole("alert");
    expect(alertas).toHaveLength(1);
    expect(alertas[0].textContent).toBe(
      "Marque ao menos uma orientação para continuar.",
    );
    expect(container.querySelectorAll("section")[1].contains(alertas[0])).toBe(
      true,
    );
    expect(container.querySelector(".border-red-300")).not.toBeNull();
  });

  it("erro marcado mas nada bloqueia: borda verde, sem alerta", () => {
    const { container } = render(
      <Step5Finalization
        {...base}
        step5Errors={{ orientacoes: true }}
        itensOrientacoes={[item("A", [L("a")])]}
      />,
    );
    expect(screen.queryByRole("alert")).toBeNull();
    expect(container.querySelector(".border-red-300")).toBeNull();
    expect(
      container.querySelector('[class*="border-[#00a88e]/25"]'),
    ).not.toBeNull();
  });

  it("data-campo-consulta: ausente sem itemId", () => {
    const { container } = render(
      <Step5Finalization
        {...base}
        itensOrientacoes={[{ nome: "X", orient: [L("x")] }]}
      />,
    );
    expect(container.querySelectorAll("[data-campo-consulta]")).toHaveLength(0);
  });
});

describe("Step5Finalization — rede: WhatsApp", () => {
  const marcadas = (extra = {}, orient) => ({
    ...base,
    telefonePaciente: "(11) 99999-0000",
    pacienteNome: "Ana",
    itensOrientacoes: [
      item(
        "Toxina",
        orient || [
          L("Evite sol"),
          L("nao marcada", false, 1),
          L("   ", true, 2),
        ],
      ),
    ],
    ...extra,
  });
  const clicar = (props) => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    render(<Step5Finalization {...props} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Enviar por WhatsApp" }),
    );
    return open;
  };
  const texto = (open) =>
    decodeURIComponent(open.mock.calls[0][0].split("?text=")[1]);

  it("um item: abre wa.me com 55 + dígitos, saudação, título e só as marcadas não vazias", () => {
    const open = clicar(marcadas());
    expect(open).toHaveBeenCalledTimes(1);
    const [url, alvo, feat] = open.mock.calls[0];
    expect(alvo).toBe("_blank");
    expect(feat).toBe("noopener,noreferrer");
    expect(url.startsWith("https://wa.me/5511999990000?text=")).toBe(true);
    expect(texto(open)).toBe(
      "Olá, Ana!\nOrientações pós — Toxina\n\n• Evite sol",
    );
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it("vários itens: saudação sem nome, título genérico, bloco por item em *negrito* e nome padrão", () => {
    const open = clicar(
      marcadas({
        pacienteNome: "",
        itensOrientacoes: [item("Toxina", [L("a")]), item("", [L("b")])],
      }),
    );
    expect(texto(open)).toBe(
      "Olá!\nOrientações pós-procedimento\n\n*Toxina*\n• a\n\n*Procedimento 2*\n• b",
    );
  });

  it("um item sem nome: usa Procedimento 1 como título", () => {
    const open = clicar(
      marcadas({
        pacienteNome: "",
        itensOrientacoes: [{ itemId: "A", nome: "", orient: [L("a")] }],
      }),
    );
    expect(texto(open)).toBe("Olá!\nOrientações pós — Procedimento 1\n\n• a");
  });

  it("telefone com +55 não duplica o prefixo", () => {
    const open = clicar(marcadas({ telefonePaciente: "+55 11 99999-0000" }));
    expect(
      open.mock.calls[0][0].startsWith("https://wa.me/5511999990000?text="),
    ).toBe(true);
  });

  it("sem telefone: toast de erro e não abre", () => {
    const open = clicar(marcadas({ telefonePaciente: "" }));
    expect(open).not.toHaveBeenCalled();
    expect(toastMock.error.mock.calls).toEqual([
      ["Cadastre o telefone do paciente para enviar por WhatsApp."],
    ]);
  });

  it("sem orientação marcada: toast de erro e não abre", () => {
    const open = clicar(marcadas({}, [L("a", false)]));
    expect(open).not.toHaveBeenCalled();
    expect(toastMock.error.mock.calls).toEqual([
      ["Marque ao menos uma orientação para enviar."],
    ]);
  });
});

describe("Step5Finalization — rede: exportar PDF", () => {
  const exportar = async (props) => {
    const r = render(<Step5Finalization {...base} {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Exportar PDF" }));
    await waitFor(() =>
      expect(
        pdf.saved.length + toastMock.error.mock.calls.length,
      ).toBeGreaterThan(0),
    );
    return r;
  };

  it("só nome: cabeçalho, seções e nome do arquivo com data", async () => {
    await exportar({ nomeProcedimento: "Toxina" });
    expect(pdf.calls.filter((c) => typeof c === "string")).toEqual([
      "P",
      "Procedi",
      "Sistema de Gestão Clínica",
      "Resumo de Atendimento",
      expect.stringMatching(/^Gerado em \d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}$/),
      "PACIENTE",
      "DATA E PROFISSIONAL",
      "PROCEDIMENTO REALIZADO",
      "Documento gerado automaticamente pelo sistema Procedi — Registro Clínico Interno",
      "Página 1 de 1",
    ]);
    expect(pdf.calls).toContainEqual(["—"]);
    expect(pdf.calls).toContainEqual(["06/10/2026"]);
    expect(pdf.calls).toContainEqual(["Toxina"]);
    expect(pdf.saved).toEqual(["resumo-paciente-2026-10-06.pdf"]);
  });

  it("nome do arquivo: sem acento, minúsculo, espaços viram hífen; sem data usa atendimento", async () => {
    await exportar({ pacienteNome: "João da Silva", procedureDateIso: "" });
    expect(pdf.saved).toEqual(["resumo-joao-da-silva-atendimento.pdf"]);
  });

  it("paciente com idade, CPF, profissional, queixa, alertas, termo e orientações marcadas", async () => {
    await exportar({
      pacienteNome: "Ana",
      pacienteIdade: 30,
      pacienteCpf: "123",
      nomeUsuario: "Dra",
      queixa: "Rugas",
      alertasAlergia: [{ key: "a", titulo: "Al", valor: "V" }],
      alertasAnamnese: [{ key: "b", titulo: "T", valor: "W" }],
      termoTitulo: "Termo X",
      profissionalAssinaturaDataUrl: "data:image/png;base64,AA",
      termoAssinaturaDataUrl: "data:image/png;base64,BB",
      profAssinaturaTimestamp: 1700000000000,
      patAssinaturaTimestamp: 1700000100000,
      itensOrientacoes: [item("A", [L("Evite sol")])],
    });
    expect(pdf.calls).toContainEqual(["Ana, 30 anos"]);
    expect(pdf.calls).toContainEqual(["CPF: 123"]);
    expect(pdf.calls).toContainEqual(["Profissional: Dra"]);
    expect(pdf.calls).toContain("QUEIXA DO PACIENTE");
    expect(pdf.calls).toContainEqual(["Rugas"]);
    expect(pdf.calls).toContain("ALERTAS CLÍNICOS");
    expect(pdf.calls).toContain("⚠ Al: V");
    expect(pdf.calls).toContain("• T: W");
    expect(pdf.calls).toContain("TERMO: TERMO X");
    expect(pdf.calls).toContain("PROFISSIONAL");
    expect(pdf.calls).toContain("PACIENTE");
    expect(pdf.calls).toContain("14/11/2023, 19:13");
    expect(pdf.calls).toContain("14/11/2023, 19:15");
    expect(pdf.calls).toContain("ORIENTAÇÕES PÓS-PROCEDIMENTO");
    expect(pdf.calls).toContainEqual(["✓ Evite sol"]);
    expect(pdf.saved).toEqual(["resumo-ana-2026-10-06.pdf"]);
  });

  it("lote de 2: nome de cada procedimento, observações; orientações com o nome do item", async () => {
    await exportar({
      procedimentosLote: [
        { procedimentoNome: "Toxina" },
        { procedimentoNome: "Fio" },
      ],
      observacoesProcedimento: "O",
      itensOrientacoes: [item("Toxina", [L("a")]), item("Fio", [L("b")])],
    });
    expect(pdf.calls).toContain("PROCEDIMENTO REALIZADO");
    expect(pdf.calls).toContainEqual(["Toxina"]);
    expect(pdf.calls).toContainEqual(["Fio"]);
    expect(pdf.calls).toContainEqual(["O"]);
    expect(pdf.calls).toContain("Toxina");
    expect(pdf.calls).toContain("Fio");
  });

  it("nome genérico entra no PDF (diferente da tela)", async () => {
    await exportar({ nomeProcedimento: "Procedimento 1" });
    expect(pdf.calls).toContain("PROCEDIMENTO REALIZADO");
    expect(pdf.calls).toContainEqual(["Procedimento 1"]);
  });

  it("só observação não gera a seção do procedimento no PDF", async () => {
    await exportar({ observacoesProcedimento: "So obs" });
    expect(pdf.calls).not.toContain("PROCEDIMENTO REALIZADO");
  });

  it("falha ao gerar: console.error e toast de erro, nada salvo", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    pdf.falha = true;
    await exportar({ nomeProcedimento: "Toxina" });
    expect(err.mock.calls[0][0]).toBe("Erro ao gerar PDF:");
    expect(toastMock.error.mock.calls).toEqual([
      ["Erro ao gerar PDF. Tente novamente."],
    ]);
    expect(pdf.saved).toEqual([]);
  });
});

describe("Step5Finalization — rede: observações vindas dos procedimentos do lote (observacoesExecucao)", () => {
  const E = (nome, o) => ({ procedimentoNome: nome, observacoesExecucao: o });
  const obsTela = (container) =>
    container.querySelector(".whitespace-pre-wrap")?.textContent ?? null;

  it("junta as observações dos itens do lote com linha em branco, ignorando as do prop", () => {
    const { container } = render(
      <Step5Finalization
        {...base}
        procedimentosLote={[E("A", "x1"), E("B", "x2")]}
        observacoesProcedimento="TOP"
      />,
    );
    expect(obsTela(container)).toBe("x1\n\nx2");
  });

  it("três itens; item sem texto é pulado; espaços não são aparados", () => {
    const a = render(
      <Step5Finalization
        {...base}
        procedimentosLote={[E("A", "x1"), E("B", "x2"), E("C", "x3")]}
      />,
    );
    expect(obsTela(a.container)).toBe("x1\n\nx2\n\nx3");
    a.unmount();
    const b = render(
      <Step5Finalization
        {...base}
        procedimentosLote={[E("A", ""), E("B", "x2")]}
      />,
    );
    expect(obsTela(b.container)).toBe("x2");
    b.unmount();
    const c = render(
      <Step5Finalization
        {...base}
        procedimentosLote={[E("A", "  x1  "), E("B", "   ")]}
      />,
    );
    expect(obsTela(c.container)).toBe("  x1  \n\n   ");
  });

  it("lote sem observação nos itens: cai no prop observacoesProcedimento (com nome para o bloco aparecer)", () => {
    const { container } = render(
      <Step5Finalization
        {...base}
        procedimentosLote={[E("A", ""), E("B", "")]}
        observacoesProcedimento="PROP"
      />,
    );
    expect(obsTela(container)).toBe("PROP");
  });

  it("procedimentosLote null não quebra e esconde o bloco sem nome", () => {
    const { container } = render(
      <Step5Finalization
        {...base}
        procedimentosLote={null}
        observacoesProcedimento="PROP"
      />,
    );
    expect(obsTela(container)).toBeNull();
  });

  it("PDF: nomes do lote sem filtrar genérico, nome vazio omitido, observações juntas num só texto", async () => {
    const r = render(
      <Step5Finalization
        {...base}
        procedimentosLote={[E("Procedimento 1", "x1"), E("", "x2"), E("B", "")]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Exportar PDF" }));
    await waitFor(() => expect(pdf.saved.length).toBe(1));
    expect(pdf.calls).toContainEqual(["Procedimento 1"]);
    expect(pdf.calls).toContainEqual(["B"]);
    expect(pdf.calls).toContainEqual(["x1\n\nx2"]);
    r.unmount();
  });
});
