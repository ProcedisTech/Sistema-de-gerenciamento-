import React, { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import {
  limparAmbienteSnapshot,
  prepararAmbienteSnapshot,
  assentar,
} from "../../test/snapshotConsulta.jsx";
import {
  termosApi,
  termoAssinaturaApi,
  organizacaoApi,
} from "../../services/api.js";
import { Step3Termos } from "./Step4LGPD.jsx";

const folhas = vi.hoisted(() => []);
vi.mock("jspdf", () => {
  class FolhaFalsa {
    constructor(...args) {
      folhas.push({ op: "new", args });
      return new Proxy(this, {
        get: (alvo, nome) =>
          nome in alvo
            ? alvo[nome]
            : (...resto) => {
                folhas.push({ op: String(nome), args: resto });
                return nome === "then" ? undefined : alvo;
              },
      });
    }
    get internal() {
      return {
        pageSize: { getWidth: () => 210, getHeight: () => 297 },
        getNumberOfPages: () => 1,
      };
    }
  }
  return { default: FolhaFalsa };
});
vi.mock("../../services/api.js", async (importOriginal) => {
  const { apiVazia } = await import("../../test/snapshotConsulta.jsx");
  return apiVazia(await importOriginal());
});
vi.mock("../../contexts/OrgContext", async (importOriginal) => {
  const { orgComTodasPermissoes } =
    await import("../../test/snapshotConsulta.jsx");
  const { PERMISSOES } = await import("../../constants/permissoes.js");
  return orgComTodasPermissoes(
    await importOriginal(),
    Object.values(PERMISSOES),
  );
});

const noop = () => {};
const termo1 = {
  id: "t1",
  titulo: "Termo Um",
  conteudo: "Texto um.",
  ativo: true,
};
const termo2 = {
  id: "t2",
  titulo: "Termo Dois",
  conteudo: "Texto dois.",
  ativo: true,
};

function Harness({
  pend = ["t1", "t2"],
  exigir = false,
  pac = "",
  prof = "data:image/png;base64,PROF",
}) {
  const [assinados, setAssinados] = useState([]);
  const [pendentes, setPendentes] = useState(pend);
  return (
    <Step3Termos
      setTermoLido={noop}
      termoAssinaturaDataUrl={pac}
      setTermoAssinaturaDataUrl={noop}
      setTermoAssinado={noop}
      profissionalAssinaturaDataUrl={prof}
      setProfissionalAssinaturaDataUrl={noop}
      setStep4Errors={noop}
      termosAssinados={assinados}
      setTermosAssinados={setAssinados}
      termosPendentesIds={pendentes}
      setTermosPendentesIds={setPendentes}
      termoTitulo=""
      termoConteudo=""
      onTermoChange={noop}
      onAssinaturaSalva={noop}
      pacienteId="pac-1"
      procedimentoFeitoId={null}
      roleUserId="ru-1"
      pacienteCtx={{ nome: "Ana", cpf: "1", telefone: "1" }}
      clinicaCtx={{ nome: "Clinica", cnpj: "1", endereco: "R", telefone: "1" }}
      profissionalCtx={{ nome: "Dra", cpf: "1", telefone: "1" }}
      onConcluir={noop}
      catalogoIds={exigir ? ["c1"] : []}
      exigirFilaVinculo={exigir}
      atendimentoId="at-1"
      termosDaConsulta={[]}
    />
  );
}

const abrirPrimeiro = async () => {
  fireEvent.click(
    await screen
      .findAllByRole("button", { name: "Ler e Assinar" })
      .then((botoes) => botoes[0]),
  );
  await assentar();
};
const textos = (lista) => lista.map((no) => no.textContent);

describe("Step3Termos — recusa e próximo termo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prepararAmbienteSnapshot();
    termosApi.list.mockResolvedValue([termo1, termo2]);
    termosApi.resolver.mockResolvedValue(null);
    organizacaoApi.getMinhas.mockResolvedValue([]);
    termoAssinaturaApi.listarPorPaciente.mockResolvedValue([]);
    termoAssinaturaApi.criar.mockResolvedValue({
      id: "ass-1",
      termoId: "t1",
      statusCodigo: "RECUSADO",
      recusadoEm: "2026-10-06T13:00:00.000Z",
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    limparAmbienteSnapshot();
  });

  it("recusa pede confirmação, cancela sem gravar e confirmar grava a recusa", async () => {
    render(<Harness />);
    fireEvent.click(
      await screen
        .findAllByRole("button", { name: "Ler e Assinar" })
        .then((botoes) => botoes[0]),
    );
    await assentar();
    fireEvent.click(
      await screen.findByRole("button", { name: "Recusar a assinar" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Confirmar recusa" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/se recusa a assinar o documento/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(
      screen.queryByRole("heading", { name: "Confirmar recusa" }),
    ).not.toBeInTheDocument();
    expect(termoAssinaturaApi.criar).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Recusar a assinar" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Sim, registrar recusa" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Termo salvo com sucesso!" }),
    ).toBeInTheDocument();
    expect(termoAssinaturaApi.criar).toHaveBeenCalled();
    const corpo = termoAssinaturaApi.criar.mock.calls.at(-1)[0];
    expect(corpo.statusCodigo).toBe("RECUSADO");
    expect(corpo.assinaturaPaciente).toBeNull();
  });

  it("depois da recusa, o diálogo oferece o próximo termo e pode ser adiado", async () => {
    render(<Harness />);
    fireEvent.click(
      await screen
        .findAllByRole("button", { name: "Ler e Assinar" })
        .then((botoes) => botoes[0]),
    );
    await assentar();
    fireEvent.click(
      await screen.findByRole("button", { name: "Recusar a assinar" }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Sim, registrar recusa" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Termo salvo com sucesso!" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Deixar para depois" }));
    expect(
      screen.queryByRole("heading", { name: "Termo salvo com sucesso!" }),
    ).not.toBeInTheDocument();
  });

  it("lista os termos da fila em ordem, cada um com o botão Ler e Assinar", async () => {
    render(<Harness />);
    expect(
      await screen.findByRole("heading", {
        name: "Termos aguardando assinatura",
      }),
    ).toBeInTheDocument();
    expect(
      textos(await screen.findAllByText("Aguardando leitura e assinatura")),
    ).toHaveLength(2);
    const botoes = screen.getAllByRole("button", { name: "Ler e Assinar" });
    expect(botoes).toHaveLength(2);
    botoes.forEach((b) => expect(b).toHaveAttribute("type", "button"));
    const titulos = screen
      .getAllByText(/^Termo (Um|Dois)$/)
      .filter((no) => no.tagName === "P");
    expect(textos(titulos)).toEqual(["Termo Um", "Termo Dois"]);
    expect(screen.queryByText("Obrigatório")).not.toBeInTheDocument();
  });

  it("sem termos na fila a lista não aparece", async () => {
    render(<Harness pend={[]} />);
    await assentar();
    expect(
      screen.queryByRole("heading", { name: "Termos aguardando assinatura" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Ler e Assinar" }),
    ).not.toBeInTheDocument();
  });

  it("ler e assinar abre o termo clicado e a lista segue oferecendo o outro", async () => {
    render(<Harness />);
    await abrirPrimeiro();
    expect(document.querySelector("h1")).toHaveTextContent("Termo Um");
    const restantes = screen.getAllByRole("button", { name: "Ler e Assinar" });
    expect(restantes).toHaveLength(1);
    fireEvent.click(restantes[0]);
    await assentar();
    expect(document.querySelector("h1")).toHaveTextContent("Termo Dois");
  });

  it("com fila exigida, só o termo obrigatório leva o selo Obrigatório", async () => {
    termosApi.resolver.mockResolvedValue({ faltantes: [{ termoId: "t2" }] });
    render(<Harness exigir />);
    await assentar();
    const selos = await screen.findAllByText("Obrigatório");
    expect(selos).toHaveLength(1);
    expect(selos[0].tagName).toBe("SPAN");
    expect(selos[0].previousElementSibling).toHaveTextContent("Termo Dois");
    expect(
      screen.getAllByRole("button", { name: "Ler e Assinar" }),
    ).toHaveLength(2);
  });

  it("o diálogo de recusa tem título, aviso e os botões Cancelar e Sim, nessa ordem", async () => {
    render(<Harness />);
    await abrirPrimeiro();
    fireEvent.click(
      await screen.findByRole("button", { name: "Recusar a assinar" }),
    );
    const titulo = await screen.findByRole("heading", {
      name: "Confirmar recusa",
    });
    expect(titulo.tagName).toBe("H3");
    const caixa = titulo.closest(".fixed");
    expect(caixa).toHaveClass("z-[9999]", "inset-0");
    expect(caixa).toHaveTextContent(
      "Tem certeza de que o paciente se recusa a assinar o documento? O registro ficará salvo e o procedimento não poderá prosseguir sem o consentimento.",
    );
    const botoes = [...caixa.querySelectorAll("button")];
    expect(textos(botoes)).toEqual(["Cancelar", "Sim, registrar recusa"]);
    botoes.forEach((b) => expect(b).toHaveAttribute("type", "button"));
    expect(caixa.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(termoAssinaturaApi.criar).not.toHaveBeenCalled();
  });

  it("o diálogo de termo salvo conta os que faltam e abre o próximo sem gravar de novo", async () => {
    render(<Harness />);
    await abrirPrimeiro();
    fireEvent.click(
      await screen.findByRole("button", { name: "Recusar a assinar" }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Sim, registrar recusa" }),
    );
    const titulo = await screen.findByRole("heading", {
      name: "Termo salvo com sucesso!",
    });
    expect(titulo.tagName).toBe("H4");
    const caixa = titulo.closest(".fixed");
    expect(caixa).toHaveClass("z-[320]", "inset-0");
    expect(caixa).toHaveTextContent(
      /Ainda há \d+ termo\(s\) aguardando assinatura\. Deseja abrir o próximo agora\?/,
    );
    const botoes = [...caixa.querySelectorAll("button")];
    expect(textos(botoes)).toEqual([
      "Sim, abrir próximo",
      "Deixar para depois",
    ]);
    botoes.forEach((b) => expect(b).toHaveAttribute("type", "button"));
    expect(termoAssinaturaApi.criar).toHaveBeenCalledTimes(1);

    fireEvent.click(botoes[0]);
    await assentar();
    expect(
      screen.queryByRole("heading", { name: "Termo salvo com sucesso!" }),
    ).not.toBeInTheDocument();
    expect(document.querySelector("h1")).toHaveTextContent("Termo Dois");
    expect(termoAssinaturaApi.criar).toHaveBeenCalledTimes(1);
  });

  it("a recusa grava exatamente os campos e valores do corpo combinado", async () => {
    render(<Harness />);
    await abrirPrimeiro();
    fireEvent.click(
      await screen.findByRole("button", { name: "Recusar a assinar" }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Sim, registrar recusa" }),
    );
    await screen.findByRole("heading", { name: "Termo salvo com sucesso!" });
    expect(termoAssinaturaApi.criar).toHaveBeenCalledTimes(1);
    const corpo = termoAssinaturaApi.criar.mock.calls[0][0];
    expect(Object.keys(corpo)).toEqual([
      "termoId",
      "pacienteId",
      "procedimentoFeitoId",
      "roleUserId",
      "assinaturaProfissional",
      "assinaturaPaciente",
      "pacienteRecusou",
      "statusCodigo",
      "profissionalAssinouEm",
      "pacienteAssinouEm",
      "conteudoSnapshot",
      "userAgent",
      "ipAddress",
      "atendimentoId",
    ]);
    expect(corpo).toMatchObject({
      termoId: "t1",
      pacienteId: "pac-1",
      procedimentoFeitoId: null,
      roleUserId: "ru-1",
      assinaturaProfissional: "data:image/png;base64,PROF",
      assinaturaPaciente: null,
      pacienteRecusou: true,
      statusCodigo: "RECUSADO",
      pacienteAssinouEm: null,
      conteudoSnapshot: "Texto um.",
      userAgent: navigator.userAgent,
      atendimentoId: "at-1",
    });
    expect(Number.isNaN(Date.parse(corpo.profissionalAssinouEm))).toBe(false);
    expect(corpo.ipAddress).toBeUndefined();
    expect(corpo).not.toHaveProperty("recusadoEm");
  });

  it("o termo aberto continua na lista, com destaque e o aviso Aberto abaixo no lugar do botão", async () => {
    termosApi.resolver.mockResolvedValue({ faltantes: [{ termoId: "t2" }] });
    render(<Harness exigir />);
    await assentar();
    fireEvent.click(
      (await screen.findAllByRole("button", { name: "Ler e Assinar" }))[1],
    );
    await assentar();
    const aviso = await screen.findByText("Aberto abaixo");
    expect(aviso.tagName).toBe("SPAN");
    const cartao = aviso.closest(".ring-2");
    expect(cartao).toHaveClass("border-[#00a88e]", "ring-[#00a88e]/20");
    expect(cartao).toHaveTextContent("Termo Dois");
    expect(cartao).toHaveTextContent("Obrigatório");
    expect(cartao).toHaveTextContent("Aguardando leitura e assinatura");
    expect(cartao.querySelector("button")).toBeNull();
    const botoes = screen.getAllByRole("button", { name: "Ler e Assinar" });
    expect(botoes).toHaveLength(1);
    expect(botoes[0].closest(".rounded-xl")).toHaveTextContent("Termo Um");
    const titulos = [...cartao.parentElement.querySelectorAll("p.truncate")];
    expect(textos(titulos)).toEqual(["Termo Um", "Termo Dois"]);
  });

  it("a coluna do paciente não leva atributos data-* e o aviso Após profissional fica num grupo", async () => {
    render(<Harness />);
    await abrirPrimeiro();
    expect(document.querySelector("[data-coluna]")).toBeNull();
    expect(document.querySelector("[data-assinatura]")).toBeNull();
    const aviso = screen.getByText("Após profissional");
    expect(aviso.parentElement).toHaveClass("flex", "items-center", "gap-2");
    expect(aviso.parentElement.previousElementSibling).toHaveTextContent(
      "2. Assinatura do Paciente",
    );
  });

  it("o diálogo de recusa vem depois do botão Concluir Termos no documento", async () => {
    render(<Harness />);
    await abrirPrimeiro();
    fireEvent.click(
      await screen.findByRole("button", { name: "Recusar a assinar" }),
    );
    const titulo = await screen.findByRole("heading", {
      name: "Confirmar recusa",
    });
    const concluir = screen.getByRole("button", { name: "Concluir Termos" });
    expect(
      concluir.compareDocumentPosition(titulo) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  const botaoExportar = () =>
    screen.queryByRole("button", { name: "Exportar PDF em branco" });

  const textosDoPdf = () =>
    folhas.filter((f) => f.op === "text").map((f) => f.args[0]);

  const esperarSalvar = () =>
    waitFor(() => expect(folhas.some((f) => f.op === "save")).toBe(true));

  it("o botão some sem termo aberto e quando os dois já assinaram, e fica com só uma assinatura", async () => {
    const { unmount } = render(<Harness />);
    await assentar();
    expect(botaoExportar()).toBeNull();
    unmount();
    render(<Harness pac="data:image/png;base64,PAC" />);
    await abrirPrimeiro();
    expect(botaoExportar()).toBeNull();
  });

  it("com um termo aberto aparece o botão Exportar PDF em branco, entre a lista e o termo", async () => {
    render(<Harness />);
    await abrirPrimeiro();
    const botao = botaoExportar();
    expect(botao).toBeInTheDocument();
    expect(botao).toHaveAttribute("type", "button");
    expect(botao).toBeEnabled();
    expect(botao).toHaveClass("text-[12px]", "font-semibold", "rounded-lg");
    const grupo = botao.parentElement;
    expect(grupo).toHaveClass("mb-3", "flex", "items-center", "justify-end");
    expect(grupo.previousElementSibling).toHaveClass("mb-6", "space-y-3");
    const miolo = grupo.nextElementSibling;
    expect(miolo).toHaveClass("mb-8");
    expect(miolo.querySelector("article.termo-folha")).not.toBeNull();
  });

  it("o botão aparece com assinatura só do paciente e com a do profissional vazia", async () => {
    render(<Harness prof="" />);
    await abrirPrimeiro();
    expect(botaoExportar()).toBeInTheDocument();
  });

  it("clicar monta a folha A4 retrato com o termo em branco e salva termo_em_branco_<hora>.pdf", async () => {
    folhas.length = 0;
    render(<Harness />);
    await abrirPrimeiro();
    folhas.length = 0;
    fireEvent.click(botaoExportar());
    await esperarSalvar();
    expect(folhas[0]).toEqual({
      op: "new",
      args: [{ orientation: "portrait", format: "a4" }],
    });
    expect(textosDoPdf()).toEqual([
      "Clinica",
      "TERMO DE CONSENTIMENTO",
      "R · Contato: 1",
      "Documento clínico",
      "PACIENTE",
      "PROFISSIONAL",
      "Ana — CPF: 1 — Contato: 1",
      "Dra — Registro/CPF: 1",
      "TERMO UM",
      "Texto um.",
      "PACIENTE",
      "Ana",
      "Paciente · CPF: 1",
      "PROFISSIONAL",
      "Dra",
      "Profissional · Registro/CPF: 1",
      "Procedi · Termo de Consentimento Informado",
      "Página 1 de 1",
    ]);
    expect(folhas.some((f) => f.op === "addImage")).toBe(false);
    expect(folhas.some((f) => f.op === "addPage")).toBe(false);
    const salvos = folhas.filter((f) => f.op === "save");
    expect(salvos).toHaveLength(1);
    expect(salvos[0].args[0]).toMatch(/^termo_em_branco_\d+\.pdf$/);
    expect(folhas.filter((f) => f.op !== "then").at(-1).op).toBe("save");
    expect(termoAssinaturaApi.criar).not.toHaveBeenCalled();
  });

  it("clicar com o termo de profissional sem assinatura gera o mesmo PDF em branco", async () => {
    render(<Harness prof="" />);
    await abrirPrimeiro();
    folhas.length = 0;
    fireEvent.click(botaoExportar());
    await esperarSalvar();
    expect(textosDoPdf()).toContain("TERMO UM");
    expect(textosDoPdf().at(-1)).toBe("Página 1 de 1");
    expect(folhas.filter((f) => f.op === "save")).toHaveLength(1);
  });

  it("termo longo vira várias páginas, repete a continuação e salva uma vez", async () => {
    termosApi.list.mockResolvedValue([
      termo1,
      {
        ...termo2,
        titulo: "Termo Longo",
        conteudo: "Paragrafo de teste. ".repeat(500),
      },
    ]);
    render(<Harness />);
    fireEvent.click(
      await screen
        .findAllByRole("button", { name: "Ler e Assinar" })
        .then((botoes) => botoes[1]),
    );
    await assentar();
    folhas.length = 0;
    fireEvent.click(botaoExportar());
    await esperarSalvar();
    const paginas = folhas.filter((f) => f.op === "addPage");
    expect(paginas).toHaveLength(2);
    paginas.forEach((p) => expect(p.args).toEqual(["a4", "portrait"]));
    expect(textosDoPdf().at(-1)).toBe("Página 3 de 3");
    expect(textosDoPdf()).toContain("TERMO LONGO");
    expect(folhas.filter((f) => f.op === "save")).toHaveLength(1);
  });
});
