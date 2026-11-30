import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PastaAtendimentosAvulsos } from "./PastaAtendimentosAvulsos.jsx";

vi.mock("../patients/GaleriaArquivoImage.jsx", () => ({
  GaleriaArquivoImage: ({ alt }) => (
    <img alt={alt} data-testid="galeria-arquivo-img" />
  ),
}));
vi.mock("../patients/galeria/GaleriaMapaThumb.jsx", () => ({
  GaleriaMapaThumb: ({ alt }) => (
    <div data-testid="galeria-mapa-thumb">{alt}</div>
  ),
}));

const base = {
  chave: "pf_1",
  id: "pf_1",
  nomeProcedimento: "Proc X",
  dataISO: "2026-04-10",
  fotos: [],
};
const monta = (extra, props = {}) =>
  render(
    <PastaAtendimentosAvulsos
      atendimentosAvulsos={[{ ...base, ...extra }]}
      pacienteId="p1"
      {...props}
    />,
  );

describe("PastaAtendimentosAvulsos rede - profissional no cabecalho", () => {
  it("mostra o profissional com icone de usuario, titulo e classes", () => {
    const { container } = monta({ profissionalNome: "Dra Ana" });
    const p = container.querySelector("p[title]");
    expect(p.getAttribute("title")).toBe("Dra Ana");
    expect(p.className).toBe(
      "text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5",
    );
    expect(p.children).toHaveLength(2);
    expect(p.children[0].getAttribute("class")).toBe(
      "lucide lucide-user w-3 h-3 text-slate-400 shrink-0",
    );
    expect(p.children[0].getAttribute("aria-hidden")).toBe("true");
    expect(p.children[1].tagName).toBe("SPAN");
    expect(p.children[1].textContent).toBe("Dra Ana");
  });
  it("nao mostra sem nome ou com travessao; nao apara espacos; aceita numero", () => {
    const a = monta({});
    expect(a.container.querySelector("p[title]")).toBeNull();
    a.unmount();
    const b = monta({ profissionalNome: "—" });
    expect(b.container.querySelector("p[title]")).toBeNull();
    b.unmount();
    const c = monta({ profissionalNome: "  " });
    expect(c.container.querySelector("p[title]").getAttribute("title")).toBe(
      "  ",
    );
    c.unmount();
    const d = monta({ profissionalNome: 5 });
    expect(d.container.querySelector("p[title]").textContent).toBe("5");
  });
  it("hora, retornos e contagens no cabecalho", () => {
    monta({
      horaInicio: "09:30",
      retornos: [{ id: 1, procedimentoNome: "Ret A" }],
      fotos: [{ id: "a", url: "u" }],
    });
    expect(screen.getByText("Atendido em 10/04/2026 · 09:30")).not.toBeNull();
    expect(screen.getByText("1 retorno vinculado")).not.toBeNull();
    expect(screen.getByText("1 foto")).not.toBeNull();
    expect(screen.getByText("1 Procedimento")).not.toBeNull();
    expect(screen.getByText("#AT-1")).not.toBeNull();
  });
});

describe("PastaAtendimentosAvulsos rede - emblemas, codigo e vazio", () => {
  it("emblema por tipo e codigo do atendimento", () => {
    monta({ isRetorno: true, chave: "ag_abcdef" });
    expect(screen.getByText("RETORNO")).not.toBeNull();
    expect(screen.getByText("#AT-CDEF")).not.toBeNull();
  });
  it("avaliacao, status e padrao", () => {
    const { unmount } = monta({ isAvaliacao: true });
    expect(screen.getByText("AVALIAÇÃO")).not.toBeNull();
    unmount();
    const u2 = monta({ statusNome: "ABERTO" });
    expect(screen.getByText("ABERTO")).not.toBeNull();
    u2.unmount();
    monta({});
    expect(screen.getByText("FINALIZADO")).not.toBeNull();
  });
  it("sem data", () => {
    monta({ dataISO: null });
    expect(screen.getByText("Atendimento Sem Plano")).not.toBeNull();
  });
  it("lista vazia nao mostra filtros e mostra aviso", () => {
    render(<PastaAtendimentosAvulsos atendimentosAvulsos={[]} />);
    expect(
      screen.getByText(
        "Nenhum atendimento encontrado para o filtro selecionado.",
      ),
    ).not.toBeNull();
    expect(screen.queryByText(/Todos \(/)).toBeNull();
  });
});

describe("PastaAtendimentosAvulsos rede - filtros, paginacao, expansao", () => {
  const lista = [
    { ...base, chave: "a1", isRetorno: true },
    { ...base, chave: "a2", isAvaliacao: true },
    { ...base, chave: "a3" },
  ];
  it("filtros e contagens", () => {
    render(<PastaAtendimentosAvulsos atendimentosAvulsos={lista} />);
    expect(screen.getByText("Todos (3)")).not.toBeNull();
    fireEvent.click(screen.getByText("Retornos (1)"));
    expect(screen.getByText("RETORNO")).not.toBeNull();
    expect(screen.queryByText("FINALIZADO")).toBeNull();
    fireEvent.click(screen.getByText("Avaliações (1)"));
    expect(screen.getByText("AVALIAÇÃO")).not.toBeNull();
    fireEvent.click(screen.getByText("Procedimentos (1)"));
    expect(screen.getByText("FINALIZADO")).not.toBeNull();
    expect(screen.queryByText("RETORNO")).toBeNull();
  });
  it("carregar mais pagina de 15 em 15", () => {
    const muitos = Array.from({ length: 20 }, (_, i) => ({
      ...base,
      chave: `k${i}`,
    }));
    render(<PastaAtendimentosAvulsos atendimentosAvulsos={muitos} />);
    expect(screen.getAllByText("FINALIZADO")).toHaveLength(15);
    fireEvent.click(screen.getByText(/Carregar mais atendimentos \(\+5\)/));
    expect(screen.getAllByText("FINALIZADO")).toHaveLength(20);
    expect(screen.queryByText(/Carregar mais/)).toBeNull();
  });
  it("upload manual so aparece com a funcao", () => {
    const fn = vi.fn();
    const { unmount } = render(
      <PastaAtendimentosAvulsos
        atendimentosAvulsos={[]}
        onUploadFotoManual={fn}
      />,
    );
    fireEvent.click(screen.getByText("Adicionar Foto / Documento Sem Plano"));
    expect(fn).toHaveBeenCalledTimes(1);
    unmount();
    render(<PastaAtendimentosAvulsos atendimentosAvulsos={[]} />);
    expect(
      screen.queryByText("Adicionar Foto / Documento Sem Plano"),
    ).toBeNull();
  });
  it("expande: observacao, retornos e fotos por categoria na ordem", () => {
    const fotos = [
      { id: "f1", url: "u1", categoria: "depois" },
      { id: "f2", url: "u2", categoria: "antes" },
      { id: "f3", url: "u3", tipoFotoCodigo: "POS_IMEDIATO" },
      { id: "f4", url: "u4", legenda: "Mapa de retorno" },
      { id: "f5", url: "u5", categoria: "avaliacao" },
      { id: "f6", url: "u6" },
    ];
    const { container } = monta({
      observacao: "Obs aqui",
      fotos,
      retornos: [
        {
          id: "r1",
          procedimentoNome: "Ret A",
          criadoEm: "2026-04-12T15:00:00Z",
        },
        { id: "r2" },
      ],
    });
    expect(screen.queryByText("Obs aqui")).toBeNull();
    fireEvent.click(container.querySelector(".cursor-pointer"));
    expect(screen.getByText("Obs aqui")).not.toBeNull();
    const rotulos = [
      ...container.querySelectorAll("span.uppercase.font-extrabold"),
    ].map((s) => s.textContent);
    expect(rotulos).toEqual([
      "Antes · 1 foto",
      "Mapa de Retorno · 1 foto",
      "Pós-Imediato · 1 foto",
      "Depois · 1 foto",
      "Avaliação · 1 foto",
      "Outros Registros · 1 foto",
    ]);
    expect(
      screen.getByText("Fotos Registradas neste Procedimento (6):"),
    ).not.toBeNull();
    expect(screen.getByText("Retornos Vinculados (2):")).not.toBeNull();
    expect(screen.getByText("Ret A")).not.toBeNull();
    expect(screen.getByText("Retorno / Retoque")).not.toBeNull();
    expect(screen.getByText("12/04/2026")).not.toBeNull();
    expect(screen.queryAllByTestId("galeria-mapa-thumb")).toHaveLength(0);
    expect(screen.getAllByTestId("galeria-arquivo-img")).toHaveLength(6);
  });
  it("sem fotos mostra aviso", () => {
    const { container } = monta({});
    fireEvent.click(container.querySelector(".cursor-pointer"));
    expect(
      screen.getByText("Nenhuma foto anexada a este procedimento."),
    ).not.toBeNull();
  });
  it("clique na foto chama onOpenLightbox com a lista do grupo", () => {
    const onOpen = vi.fn();
    const f = {
      id: "f1",
      url: "u1",
      categoria: "antes",
      descricaoLegenda: "Legenda A",
    };
    const { container } = monta({ fotos: [f] }, { onOpenLightbox: onOpen });
    fireEvent.click(container.querySelector(".cursor-pointer"));
    fireEvent.click(screen.getByTitle("Legenda A"));
    expect(onOpen).toHaveBeenCalledWith(f, [f]);
  });
  it("lightbox interno abre, navega e fecha", () => {
    const fotos = [
      { id: "f1", url: "u1", categoria: "antes", descricaoLegenda: "L1" },
      { id: "f2", url: "u2", categoria: "antes", descricaoLegenda: "L2" },
    ];
    const { container } = monta({ fotos });
    fireEvent.click(container.querySelector(".cursor-pointer"));
    fireEvent.click(screen.getByTitle("L1"));
    expect(screen.getByText("Fechar")).not.toBeNull();
    expect(screen.getByLabelText("Próxima foto")).not.toBeNull();
    fireEvent.click(screen.getByLabelText("Foto anterior"));
    fireEvent.click(screen.getByText("Fechar"));
    expect(screen.queryByText("Fechar")).toBeNull();
  });
});
