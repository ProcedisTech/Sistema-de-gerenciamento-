import React, { StrictMode } from "react";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DocumentosAssinadosTab } from "./DocumentosAssinadosTab.jsx";
import { buildPacienteCtx } from "../../../utils/pacienteCtx";
import { formatarInstante } from "../../../utils/datasClinica";

const estado = vi.hoisted(() => ({
  orgId: "11111111-1111-1111-1111-111111111111",
  aviso: null,
  selos: [],
}));

vi.mock("../../../services/api", () => ({
  getFreshToken: vi.fn(async () => "token-falso"),
}));

vi.mock("../../../contexts/OrgContext.jsx", () => ({
  useOrg: () => ({ orgId: estado.orgId, fusoHorario: "America/Sao_Paulo" }),
}));

vi.mock("../../../contexts/useAviso.js", () => ({
  useAviso: (prefixo, callback, opcoes) => {
    estado.aviso = { prefixo, callback, opcoes };
  },
}));

vi.mock("../../../utils/pdfGenerator", () => ({
  generateTermoPdf: vi.fn(async () => {}),
}));

vi.mock("../../termos/TermoIntegridadeSelo.jsx", () => ({
  TermoIntegridadeSelo: (props) => {
    estado.selos.push(props);
    return <span>selo</span>;
  },
}));

const { generateTermoPdf } = await import("../../../utils/pdfGenerator");

function documento(extra) {
  return {
    id: "doc-1",
    titulo: "Termo curto",
    dataAssinatura: "2026-11-25T12:00:00Z",
    conteudoSnapshot: "<p>Texto</p>",
    ipOrigem: "10.0.0.1",
    statusCodigo: "ASSINADO",
    vigente: true,
    ...extra,
  };
}

function arvore(props) {
  return (
    <StrictMode>
      <DocumentosAssinadosTab
        pacienteId="pac-1"
        paciente={{ nomeCompleto: "Ana", cpf: "1" }}
        clinicaInfo={{ nome: "Clinica Sol" }}
        perfilInfo={{ nome: "Dra Lua" }}
        {...props}
      />
    </StrictMode>
  );
}

function renderizar(props) {
  return render(arvore(props));
}

describe("DocumentosAssinadosTab", () => {
  beforeEach(() => {
    estado.orgId = "11111111-1111-1111-1111-111111111111";
    estado.aviso = null;
    estado.selos = [];
    generateTermoPdf.mockClear();
    vi.stubGlobal("fetch", vi.fn());
  });

  it("sem organização o giro continua e a busca não sai", async () => {
    estado.orgId = null;
    const { container } = renderizar();
    await waitFor(() => {
      expect(container.querySelector(".animate-spin")).toBeTruthy();
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("mostra a falha e, vazio, as duas frases", async () => {
    fetch.mockResolvedValue({ ok: false, json: async () => ({}) });
    renderizar();
    expect(
      await screen.findByText("Falha ao carregar documentos assinados."),
    ).toBeInTheDocument();

    fetch.mockResolvedValue({ ok: true, json: async () => [] });
    renderizar();
    expect(
      await screen.findByText("Nenhum documento assinado encontrado"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Quando o paciente assinar termos, eles aparecerão aqui.",
      ),
    ).toBeInTheDocument();
  });

  it("pede a lista com Bearer e organização, expande e baixa com o contexto do paciente", async () => {
    fetch.mockResolvedValue({ ok: true, json: async () => [documento()] });
    renderizar();
    await screen.findByText("Termo curto");
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    const chamada = fetch.mock.calls.find((item) =>
      String(item[0]).includes("documentos-assinados"),
    );
    expect(chamada[1].headers.Authorization).toBe("Bearer token-falso");
    expect(chamada[1].headers["X-Org-Id"]).toBe(
      "11111111-1111-1111-1111-111111111111",
    );

    await userEvent.click(screen.getByText("Termo curto"));
    expect(
      await screen.findByText("Conteúdo do Documento"),
    ).toBeInTheDocument();
    expect(screen.getByText("Dados da Assinatura")).toBeInTheDocument();

    await userEvent.click(screen.getByText("Baixar PDF"));
    await waitFor(() => expect(generateTermoPdf).toHaveBeenCalled());
    expect(generateTermoPdf.mock.calls[0][0].pacienteCtx).toEqual(
      buildPacienteCtx({ nomeCompleto: "Ana", cpf: "1" }),
    );
  });

  it("recusa sem miniatura e avisa quando não há fotografia do conteúdo", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({
          statusCodigo: "RECUSADO",
          assinaturaBase64: "data:a",
          selfieUrl: "http://foto",
          conteudoSnapshot: "",
        }),
      ],
    });
    const { container } = renderizar();
    expect(
      await screen.findByText("Recusado pelo paciente"),
    ).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
    expect(
      screen.getByText(
        "O conteúdo deste documento não está disponível para download.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Baixar PDF" })).toBeDisabled();
  });

  it("descarta a resposta antiga e a rebusca do aviso não liga o giro", async () => {
    const pendentes = [];
    fetch.mockImplementation(
      () =>
        new Promise((resolver) => {
          pendentes.push(resolver);
        }),
    );
    const tela = renderizar();
    await waitFor(() => expect(pendentes.length).toBeGreaterThan(0));
    const antiga = pendentes.at(-1);
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [documento({ titulo: "Novo" })],
    });
    await estado.aviso.callback();
    expect(await screen.findByText("Novo")).toBeInTheDocument();
    await act(async () => {
      antiga({ ok: true, json: async () => [documento({ titulo: "Velho" })] });
    });
    expect(screen.queryByText("Velho")).toBeNull();
    expect(screen.getByText("Novo")).toBeInTheDocument();
    expect(tela.container.querySelector(".animate-spin")).toBeNull();
    expect(estado.aviso.opcoes.debounceMs).toBe(400);
  });

  it("três termos no mesmo instante viram três cartões com a data da clínica", async () => {
    const iso = "2026-11-25T15:00:00Z";
    const texto = formatarInstante(iso, "America/Sao_Paulo", "dataHora");
    fetch.mockResolvedValue({
      ok: true,
      json: async () =>
        [1, 2, 3].map((n) =>
          documento({
            id: `igual-${n}`,
            titulo: "Termo igual",
            dataAssinatura: iso,
          }),
        ),
    });
    renderizar();
    expect(await screen.findAllByText("Termo igual")).toHaveLength(3);
    expect(screen.getAllByText(`Assinado em ${texto}`)).toHaveLength(3);
    expect(
      screen.getByText("3 documentos · do mais recente para o mais antigo"),
    ).toBeInTheDocument();
  });

  it("um documento não leva o sufixo de ordem", async () => {
    fetch.mockResolvedValue({ ok: true, json: async () => [documento()] });
    renderizar();
    expect(await screen.findByText("1 documento")).toBeInTheDocument();
    expect(screen.queryByText(/do mais recente/)).toBeNull();
  });

  it("pílula, ícone e prefixo nas quatro situações, e sem status não há botão", async () => {
    const iso = "2026-11-25T15:00:00Z";
    const texto = formatarInstante(iso, "America/Sao_Paulo", "dataHora");
    const casos = [
      ["ASSINADO", "Assinado", "Assinado em", "lucide-file-pen", true],
      [
        "RECUSADO",
        "Recusado pelo paciente",
        "Recusado em",
        "lucide-file-x",
        true,
      ],
      [
        "PENDENTE",
        "Aguardando assinatura",
        "Enviado em",
        "lucide-file-clock",
        false,
      ],
      ["CANCELADO", "Cancelado", "Criado em", "lucide-ban", false],
    ];
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        ...casos.map(([status]) =>
          documento({
            id: status,
            titulo: status,
            statusCodigo: status,
            dataAssinatura: iso,
          }),
        ),
        documento({
          id: "nulo",
          titulo: "Sem status",
          statusCodigo: null,
          dataAssinatura: iso,
        }),
      ],
    });
    renderizar();
    await screen.findByText("Sem status");
    for (const [status, pilula, prefixo, icone, baixa] of casos) {
      const cartao = screen.getByText(status).closest("li");
      expect(cartao.querySelector(`.${icone}`)).toBeTruthy();
      expect(cartao).toHaveTextContent(pilula);
      expect(cartao).toHaveTextContent(`${prefixo} ${texto}`);
      expect(
        cartao.querySelector("button[aria-label='Baixar PDF']") != null,
      ).toBe(baixa);
    }
    const semStatus = screen.getByText("Sem status").closest("li");
    expect(semStatus.querySelector(".lucide-file-text")).toBeTruthy();
    expect(semStatus.innerHTML).toContain("bg-[#e6f7f5]");
    expect(semStatus).toHaveTextContent(texto);
    expect(semStatus).not.toHaveTextContent("Assinado em");
    expect(
      semStatus.querySelector("button[aria-label='Baixar PDF']"),
    ).toBeNull();
  });

  it("mostra validade e chips do catálogo ou do nome avulso", async () => {
    const prazo = "2026-12-01T03:00:00Z";
    const vencido = "2026-01-02T03:00:00Z";
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({
          id: "ativo",
          titulo: "Vigente",
          vigente: true,
          expiradaEm: null,
        }),
        documento({
          id: "prazo",
          titulo: "Prazo",
          vigente: true,
          expiradaEm: prazo,
        }),
        documento({
          id: "vencido",
          titulo: "Vencido",
          vigente: false,
          expiradaEm: vencido,
        }),
        documento({
          id: "lista",
          titulo: "Lista",
          statusCodigo: "PENDENTE",
          procedimentosVinculados: [
            { nomeProcedimento: "Botox" },
            { nomeProcedimento: "Peeling" },
          ],
        }),
        documento({
          id: "avulso",
          titulo: "Avulso",
          statusCodigo: "PENDENTE",
          procedimentosVinculados: [],
          procedimentoNome: "Manual",
        }),
      ],
    });
    renderizar();
    expect(await screen.findByText("Ativo")).toBeInTheDocument();
    expect(
      screen.getByText(
        `Ativo até ${formatarInstante(prazo, "America/Sao_Paulo", "data")}`,
      ),
    ).toBeInTheDocument();
    const utilizado = screen.getByText(
      `Utilizado em ${formatarInstante(vencido, "America/Sao_Paulo", "data")}`,
    );
    expect(utilizado.className).toContain("border-slate-200");
    expect(utilizado.className).not.toContain("border-orange-200");
    expect(screen.getByText("Botox")).toBeInTheDocument();
    expect(screen.getByText("Peeling")).toBeInTheDocument();
    expect(screen.getByText("Manual")).toBeInTheDocument();
  });

  it("aberto mostra aparelho, IP, selo e a faixa de recusa só com data", async () => {
    const iso = "2026-06-01T15:30:00Z";
    const hora = formatarInstante(iso, "America/Sao_Paulo", "dataHora");
    const base = {
      dataAssinatura: iso,
      conteudoSnapshot: "corpo",
      conteudoHash: "abc",
      pacienteNome: null,
      profissionalNome: "Dra Luna",
      profissionalAssinouEm: iso,
      procedimentosVinculados: [{ nomeProcedimento: "Botox" }],
    };
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({
          ...base,
          id: "clinica",
          titulo: "Clinica",
          metodoCodigo: "DISPOSITIVO_CLINICA",
          ipOrigem: null,
        }),
        documento({
          ...base,
          id: "local",
          titulo: "Local",
          metodoCodigo: "DISPOSITIVO_PROPRIO_LOCAL",
          ipOrigem: null,
        }),
        documento({
          ...base,
          id: "remoto",
          titulo: "Remoto",
          metodoCodigo: "DISPOSITIVO_PROPRIO_REMOTO",
          ipOrigem: "2001:db8::1",
        }),
        documento({
          ...base,
          id: "recusa",
          titulo: "Recusa",
          statusCodigo: "RECUSADO",
          metodoCodigo: "OUTRO",
          ipOrigem: null,
        }),
        documento({
          ...base,
          id: "sem-data",
          titulo: "Sem data",
          statusCodigo: "RECUSADO",
          dataAssinatura: null,
        }),
        documento({
          ...base,
          id: "pendente",
          titulo: "Pendente",
          statusCodigo: "PENDENTE",
        }),
      ],
    });
    renderizar();
    await screen.findByText("Clinica");
    expect(screen.queryByText("selo")).toBeNull();

    await userEvent.click(screen.getByText("Clinica"));
    expect(screen.getByText("Tablet da clínica")).toBeInTheDocument();
    expect(screen.getByText("Não registrado")).toBeInTheDocument();
    expect(
      screen.getByText("assinado no tablet da clínica"),
    ).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
    const assinaturas = screen
      .getByRole("heading", { name: "Assinaturas" })
      .closest("section");
    expect(within(assinaturas).getByText("Dra Luna")).toBeInTheDocument();
    expect(within(assinaturas).getAllByText(`assinou em ${hora}`)).toHaveLength(
      2,
    );
    const dados = screen
      .getByRole("heading", { name: "Dados da Assinatura" })
      .closest("section");
    expect(within(dados).queryByText("Paciente")).toBeNull();
    expect(within(dados).queryByText("Profissional")).toBeNull();
    expect(screen.getByText("selo")).toBeInTheDocument();
    expect(
      estado.selos.some(
        (selo) =>
          selo.assinaturaId === "clinica" && selo.conteudoHash === "abc",
      ),
    ).toBe(true);

    await userEvent.click(screen.getByText("Local"));
    expect(
      screen.getByText("Celular do paciente, na clínica"),
    ).toBeInTheDocument();
    expect(screen.getByText("Não registrado")).toBeInTheDocument();
    expect(screen.queryByText("assinado no tablet da clínica")).toBeNull();
    expect(screen.queryByText("sem assinatura do paciente")).toBeNull();
    expect(screen.queryByText("do aparelho do paciente")).toBeNull();

    await userEvent.click(screen.getByText("Remoto"));
    expect(
      screen.getByText("Celular do paciente, por link"),
    ).toBeInTheDocument();
    expect(screen.getByText("2001:db8::1")).toBeInTheDocument();
    expect(screen.getByText("do aparelho do paciente")).toBeInTheDocument();

    await userEvent.click(screen.getByText("Recusa"));
    const dadosRecusa = screen
      .getByRole("heading", { name: "Dados da Assinatura" })
      .closest("section");
    expect(
      within(dadosRecusa).getByText("Aparelho").parentElement,
    ).toHaveTextContent("—");
    expect(screen.getByText("sem assinatura do paciente")).toBeInTheDocument();
    const faixaRecusa = screen.getByText(
      `O paciente recusou este termo em ${hora}.`,
    );
    expect(
      faixaRecusa.compareDocumentPosition(
        screen.getByText("Conteúdo do Documento"),
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText("selo")).toBeInTheDocument();

    await userEvent.click(screen.getByText("Sem data"));
    expect(screen.queryByText(/O paciente recusou este termo/)).toBeNull();

    await userEvent.click(screen.getByText("Pendente"));
    expect(screen.queryByText("selo")).toBeNull();
  });

  it("mostra dez, carrega o resto e a rebusca silenciosa conserva a janela", async () => {
    const lista = (quantidade) =>
      Array.from({ length: quantidade }, (_, indice) =>
        documento({ id: `d-${indice}`, titulo: `Doc ${indice}` }),
      );
    fetch.mockResolvedValue({ ok: true, json: async () => lista(25) });
    const primeira = renderizar();
    await screen.findByText("Doc 0");
    expect(
      screen.getByText("25 documentos · do mais recente para o mais antigo"),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/^Doc \d+$/)).toHaveLength(10);
    await userEvent.click(
      screen.getByRole("button", {
        name: "Carregar mais documentos (+10) · Exibindo 10 de 25",
      }),
    );
    expect(screen.getAllByText(/^Doc \d+$/)).toHaveLength(20);
    await userEvent.click(
      screen.getByRole("button", {
        name: "Carregar mais documentos (+5) · Exibindo 20 de 25",
      }),
    );
    expect(screen.getAllByText(/^Doc \d+$/)).toHaveLength(25);
    expect(
      screen.queryByRole("button", { name: /Carregar mais documentos/ }),
    ).toBeNull();
    expect(
      screen.getByText("25 documentos · do mais recente para o mais antigo"),
    ).toBeInTheDocument();
    primeira.unmount();

    fetch.mockResolvedValue({ ok: true, json: async () => lista(25) });
    renderizar();
    await screen.findByText("Doc 0");
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Carregar mais documentos (+10) · Exibindo 10 de 25",
      }),
    );
    expect(screen.getAllByText(/^Doc \d+$/)).toHaveLength(20);
    fetch.mockResolvedValue({ ok: true, json: async () => lista(26) });
    await estado.aviso.callback();
    expect(
      await screen.findByRole("button", {
        name: "Carregar mais documentos (+6) · Exibindo 20 de 26",
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/^Doc \d+$/)).toHaveLength(20);

    fetch.mockResolvedValue({ ok: true, json: async () => lista(5) });
    await estado.aviso.callback();
    await waitFor(() =>
      expect(screen.getAllByText(/^Doc \d+$/)).toHaveLength(5),
    );
    expect(
      screen.queryByRole("button", { name: /Carregar mais documentos/ }),
    ).toBeNull();
  });

  it("rebusca silenciosa que falha mantém os cartões", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [documento({ id: "fica", titulo: "Permanece" })],
    });
    renderizar();
    await screen.findByText("Permanece");
    fetch.mockResolvedValue({ ok: false, json: async () => ({}) });
    await estado.aviso.callback();
    expect(screen.getByText("Permanece")).toBeInTheDocument();
    expect(
      screen.queryByText("Falha ao carregar documentos assinados."),
    ).toBeNull();
  });

  it("rebusca que traz um id novo mostra Novo só nele", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [documento({ id: "antigo", titulo: "Antigo" })],
    });
    renderizar();
    await screen.findByText("Antigo");
    expect(screen.queryByText("Novo")).toBeNull();
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({ id: "antigo", titulo: "Antigo" }),
        documento({ id: "chegou", titulo: "Chegou" }),
      ],
    });
    await estado.aviso.callback();
    expect(await screen.findByText("Chegou")).toBeInTheDocument();
    expect(screen.getAllByText("Novo")).toHaveLength(1);
    expect(screen.getByText("Chegou").closest("li")).toHaveTextContent("Novo");
    expect(screen.getByText("Antigo").closest("li")).not.toHaveTextContent(
      "Novo",
    );
  });

  it("pdf em geração e em falha fica só no cartão clicado", async () => {
    let rejeitar;
    generateTermoPdf.mockImplementation(
      () =>
        new Promise((_resolver, reject) => {
          rejeitar = reject;
        }),
    );
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({
          id: "com",
          titulo: "Com texto",
          conteudoSnapshot: "abc",
          profissionalNome: "Dra Luna",
        }),
        documento({ id: "sem", titulo: "Sem texto", conteudoSnapshot: "" }),
      ],
    });
    renderizar();
    await screen.findByText("Sem texto");
    expect(
      screen.getAllByText(
        "O conteúdo deste documento não está disponível para download.",
      ),
    ).toHaveLength(1);
    await userEvent.click(
      screen.getAllByRole("button", { name: "Baixar PDF" })[0],
    );
    expect(await screen.findByText("Gerando…")).toBeInTheDocument();
    expect(screen.getAllByText("Gerando…")).toHaveLength(1);
    await act(async () => {
      rejeitar(new Error("falha"));
    });
    expect(
      await screen.findByText("Erro ao gerar o arquivo PDF."),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Erro ao gerar o arquivo PDF.")).toHaveLength(1);
    generateTermoPdf.mockResolvedValue(undefined);
    await userEvent.click(
      screen.getByRole("button", { name: "Tentar de novo" }),
    );
    await waitFor(() => expect(generateTermoPdf).toHaveBeenCalledTimes(2));
    expect(generateTermoPdf.mock.calls[0][0].profissionalNome).toBe("Dra Luna");
    expect(generateTermoPdf.mock.calls[0][0].conteudoSnapshot).toBe("abc");
    expect(generateTermoPdf.mock.calls[0][0].ipOrigem).toBe("10.0.0.1");
  });

  it("conserva a quebra de linha e tira o script do conteúdo", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({
          id: "texto",
          titulo: "Texto",
          conteudoSnapshot: "linha um\nlinha dois",
        }),
        documento({
          id: "sujo",
          titulo: "Sujo",
          conteudoSnapshot: "<p>visivel</p><script>alert(1)</script>",
        }),
      ],
    });
    const { container } = renderizar();
    await screen.findByText("Texto");
    await userEvent.click(screen.getByText("Texto"));
    const bloco = container.querySelector(".whitespace-pre-line");
    expect(bloco.textContent).toBe("linha um\nlinha dois");
    await userEvent.click(screen.getByText("Sujo"));
    expect(screen.getByText("visivel")).toBeInTheDocument();
    expect(container.innerHTML).not.toContain("alert");
    expect(container.innerHTML).not.toContain("<script");
  });

  it("troca o nbsp por espaço e o cartão não guarda o caractere", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({
          titulo: "Espaços",
          conteudoSnapshot: "palavra&nbsp;seguinte e outra\u00A0palavra",
        }),
      ],
    });
    const { container } = renderizar();
    await screen.findByText("Espaços");
    await userEvent.click(screen.getByText("Espaços"));
    expect(container.textContent).toContain("palavra seguinte");
    expect(container.textContent).toContain("outra palavra");
    expect(container.innerHTML).not.toContain("\u00A0");
    expect(container.innerHTML).not.toContain("&nbsp;");
  });

  it("tira o parágrafo vazio e não cola a linha que termina em um", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({
          titulo: "Parágrafos",
          conteudoSnapshot: "<p></p><p><br></p><p>um</p><p>proximo</p>",
        }),
      ],
    });
    const { container } = renderizar();
    await screen.findByText("Parágrafos");
    await userEvent.click(screen.getByText("Parágrafos"));
    const secao = screen
      .getByRole("heading", { name: "Conteúdo do Documento" })
      .closest("section");
    expect(within(secao).getByText("um")).toBeInTheDocument();
    expect(within(secao).getByText("proximo")).toBeInTheDocument();
    expect(container.innerHTML).not.toContain("umproximo");
    expect(secao.innerHTML).not.toContain("<p></p>");
    expect(secao.innerHTML).not.toContain("<p><br></p>");
  });

  it("preenche o marcador com a ficha e o profissional que assinou, dentro do destaque", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({
          titulo: "Marcadores",
          profissionalNome: "Dra Luna",
          conteudoSnapshot: [
            "<p>paciente [NOME DO PACIENTE]</p>",
            "<p>[DATA DE NASCIMENTO DO PACIENTE]</p>",
            "<p>[NOME DA CLÍNICA]</p>",
            "<p>[CNPJ DA CLÍNICA]</p>",
            "<p>[NOME DO PROFISSIONAL]</p>",
            "<p>[RG DO PACIENTE]</p>",
            "<p>[PROCEDIMENTO]</p>",
          ].join(""),
        }),
      ],
    });
    const { container } = renderizar({
      paciente: {
        nomeCompleto: "Ana <Costa>",
        cpf: "1",
        dataNascimento: "1990-05-03",
      },
      clinicaInfo: { nome: "Clinica Sol", cnpj: "12.345.678/0001-90" },
      perfilInfo: { nome: "Dra Lua" },
    });
    await screen.findByText("Marcadores");
    await userEvent.click(screen.getByText("Marcadores"));
    const marcas = [
      ...container.querySelectorAll('[title="Preenchido com o cadastro"]'),
    ];
    expect(marcas.map((marca) => marca.textContent)).toEqual([
      "Ana <Costa>",
      "03/05/1990",
      "Clinica Sol",
      "12.345.678/0001-90",
      "Dra Luna",
    ]);
    expect(marcas[0].innerHTML).toContain("&lt;");
    expect(marcas[0].innerHTML).not.toContain("<Costa");
    expect(marcas[0].className).toContain("bg-[#f0fdfa]");
    const rg = screen.getByText("[RG DO PACIENTE]");
    expect(rg.querySelector('[title="Preenchido com o cadastro"]')).toBeNull();
    const linha = screen.getByText("_".repeat(45));
    expect(
      linha.querySelector('[title="Preenchido com o cadastro"]'),
    ).toBeNull();
    expect(container.textContent).not.toContain("Dra Lua");
  });

  it("marca só o primeiro parágrafo quando ele está todo em maiúsculas", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({
          id: "titulo",
          titulo: "Com título",
          conteudoSnapshot:
            "<p>TERMO DE CONSENTIMENTO</p><p>texto</p><p>RISCOS</p>",
        }),
        documento({
          id: "minusculo",
          titulo: "Sem título",
          conteudoSnapshot: "<p>termo comum</p><p>RISCOS</p>",
        }),
      ],
    });
    renderizar();
    await screen.findByText("Com título");
    await userEvent.click(screen.getByText("Com título"));
    const comTitulo = screen
      .getByRole("heading", { name: "Conteúdo do Documento" })
      .closest("section");
    const primeiro = within(comTitulo).getByText("TERMO DE CONSENTIMENTO");
    const riscos = within(comTitulo).getByText("RISCOS");
    expect(primeiro.className).toContain("tracking-widest");
    expect(primeiro.className).toContain("text-[13.5px]");
    expect(riscos.className).not.toContain("tracking-widest");
    await userEvent.click(screen.getByText("Sem título"));
    const semTitulo = screen
      .getByRole("heading", { name: "Conteúdo do Documento" })
      .closest("section");
    expect(semTitulo.innerHTML).not.toContain("tracking-widest");
  });

  it("recolhe termo longo de html e de texto, e não o html curto de verdade", async () => {
    const longoHtml = `<p>${"a".repeat(1201)}</p>`;
    const htmlInchado = `<p>curto</p>${"<b></b>".repeat(200)}`;
    const longoPuro = "b".repeat(1201);
    const noLimite = "c".repeat(1200);
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({
          id: "html",
          titulo: "Html longo",
          conteudoSnapshot: longoHtml,
        }),
        documento({
          id: "inchado",
          titulo: "Html inchado",
          conteudoSnapshot: htmlInchado,
        }),
        documento({
          id: "puro",
          titulo: "Texto longo",
          conteudoSnapshot: longoPuro,
        }),
        documento({
          id: "limite",
          titulo: "No limite",
          conteudoSnapshot: noLimite,
        }),
      ],
    });
    const { container } = renderizar();
    await screen.findByText("Html longo");

    await userEvent.click(screen.getByText("Html longo"));
    const ler = screen.getByRole("button", { name: "Ler o termo completo" });
    expect(ler).toHaveAttribute("aria-expanded", "false");
    expect(container.innerHTML).toContain("max-h-[500px]");
    await userEvent.click(ler);
    const recolher = screen.getByRole("button", { name: "Recolher o termo" });
    expect(recolher).toHaveAttribute("aria-expanded", "true");
    expect(container.innerHTML).not.toContain("max-h-[500px]");

    await userEvent.click(screen.getByText("Texto longo"));
    expect(
      screen.getByRole("button", { name: "Ler o termo completo" }),
    ).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(screen.getByText("Html longo"));
    expect(
      screen.getByRole("button", { name: "Recolher o termo" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Ler o termo completo" }),
    ).toBeNull();

    await userEvent.click(screen.getByText("Html inchado"));
    expect(
      screen.queryByRole("button", { name: "Ler o termo completo" }),
    ).toBeNull();
    expect(screen.getByText("curto")).toBeInTheDocument();

    await userEvent.click(screen.getByText("No limite"));
    expect(
      screen.queryByRole("button", { name: "Ler o termo completo" }),
    ).toBeNull();
  });

  it("mostra a faixa de cada situação e nenhuma quando o status é nulo", async () => {
    const prazo = "2026-12-01T03:00:00Z";
    const usado = "2026-01-02T03:00:00Z";
    const iso = "2026-06-01T15:30:00Z";
    const dataPrazo = formatarInstante(prazo, "America/Sao_Paulo", "data");
    const dataUsado = formatarInstante(usado, "America/Sao_Paulo", "data");
    const horaRecusa = formatarInstante(iso, "America/Sao_Paulo", "dataHora");
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({ id: "ativo", titulo: "Faixa ativa", expiradaEm: null }),
        documento({
          id: "prazo",
          titulo: "Faixa prazo",
          expiradaEm: prazo,
        }),
        documento({
          id: "usado",
          titulo: "Faixa usada",
          vigente: false,
          expiradaEm: usado,
        }),
        documento({
          id: "recusa",
          titulo: "Faixa recusa",
          statusCodigo: "RECUSADO",
          dataAssinatura: iso,
        }),
        documento({
          id: "pendente",
          titulo: "Faixa pendente",
          statusCodigo: "PENDENTE",
        }),
        documento({
          id: "cancelado",
          titulo: "Faixa cancelada",
          statusCodigo: "CANCELADO",
        }),
        documento({
          id: "nulo",
          titulo: "Faixa nula",
          statusCodigo: null,
        }),
      ],
    });
    renderizar();
    await screen.findByText("Faixa ativa");

    await userEvent.click(screen.getByText("Faixa ativa"));
    const ativa = screen.getByText(
      "Assinado pelo paciente e pelo profissional · ativo",
    );
    expect(ativa.closest("div").className).toContain("bg-[#f0fdfa]");

    await userEvent.click(screen.getByText("Faixa prazo"));
    expect(
      screen.getByText(
        `Assinado pelo paciente e pelo profissional · ativo até ${dataPrazo}`,
      ),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByText("Faixa usada"));
    const usada = screen.getByText(
      `Assinado pelo paciente e pelo profissional · utilizado em ${dataUsado}.`,
    );
    expect(usada.closest("div").className).toContain("bg-[#f0fdfa]");
    expect(usada.closest("div").className).not.toContain("orange");
    expect(
      usada.closest("div").querySelector(".lucide-shield-check"),
    ).toBeTruthy();

    await userEvent.click(screen.getByText("Faixa recusa"));
    const recusa = screen.getByText(
      `O paciente recusou este termo em ${horaRecusa}.`,
    );
    expect(recusa.closest("div").className).toContain("bg-[#fef2f2]");

    await userEvent.click(screen.getByText("Faixa pendente"));
    expect(
      screen.getByText("Aguardando a assinatura do paciente.").closest("div")
        .className,
    ).toContain("bg-amber-50");

    await userEvent.click(screen.getByText("Faixa cancelada"));
    expect(
      screen
        .getByText("Cancelado antes da assinatura do paciente.")
        .closest("div").className,
    ).toContain("bg-slate-100");

    await userEvent.click(screen.getByText("Faixa nula"));
    expect(
      screen.queryByText(/Assinado pelo paciente e pelo profissional/),
    ).toBeNull();
    expect(screen.queryByText(/O paciente recusou este termo/)).toBeNull();
    expect(
      screen.queryByText("Aguardando a assinatura do paciente."),
    ).toBeNull();
    expect(
      screen.queryByText("Cancelado antes da assinatura do paciente."),
    ).toBeNull();
  });

  it("mostra a assinatura, a recusa, quem não assinou e a foto só do assinado", async () => {
    const iso = "2026-06-01T15:30:00Z";
    const quando = formatarInstante(iso, "America/Sao_Paulo", "dataHora");
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({
          id: "ok",
          titulo: "Com assinatura",
          dataAssinatura: iso,
          assinaturaBase64: "data:paciente",
          assinaturaProfissionalBase64: "data:profissional",
          selfieUrl: "http://foto",
          profissionalNome: "Dra Luna",
          profissionalAssinouEm: iso,
          pacienteNome: "Ana Costa",
        }),
        documento({
          id: "nao",
          titulo: "Sem traço",
          statusCodigo: "RECUSADO",
          dataAssinatura: iso,
          assinaturaBase64: "data:recusada",
          selfieUrl: "http://foto-recusa",
          profissionalNome: "Dra Luna",
          profissionalAssinouEm: iso,
        }),
        documento({
          id: "espera",
          titulo: "Ainda não",
          statusCodigo: "PENDENTE",
          selfieUrl: "http://foto-pendente",
        }),
      ],
    });
    const { container } = renderizar();
    await screen.findByText("Com assinatura");
    await userEvent.click(screen.getByText("Com assinatura"));
    const imagem = screen.getByAltText("Assinatura");
    expect(imagem.className).not.toContain("grayscale");
    expect(imagem.className).toContain("max-h-[92px]");
    const bloco = screen
      .getByRole("heading", { name: "Assinaturas" })
      .closest("section");
    expect(within(bloco).getAllByText(`assinou em ${quando}`)).toHaveLength(2);
    expect(screen.getByText("Foto de Validação")).toBeInTheDocument();
    expect(
      screen.getByText("tirada no momento da assinatura"),
    ).toBeInTheDocument();
    expect(screen.getByAltText("Foto de validação").className).toContain(
      "h-[104px]",
    );

    await userEvent.click(screen.getByText("Sem traço"));
    expect(
      screen.getByText("Recusou o termo · sem assinatura"),
    ).toBeInTheDocument();
    expect(screen.queryByAltText("Assinatura")).toBeNull();
    expect(container.innerHTML).not.toContain("data:recusada");
    expect(screen.queryByText("Foto de Validação")).toBeNull();
    expect(screen.getByText(`assinou em ${quando}`)).toBeInTheDocument();

    await userEvent.click(screen.getByText("Ainda não"));
    expect(screen.getByText("Não assinou")).toBeInTheDocument();
    expect(screen.queryByText("Foto de Validação")).toBeNull();
  });

  it("mascara o CPF de 11 dígitos e omite quando falta ou é curto", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [documento({ titulo: "Com cpf" })],
    });
    const comCpf = renderizar({
      paciente: { nomeCompleto: "Ana", cpf: "123.456.789-09" },
    });
    await screen.findByText("Com cpf");
    await userEvent.click(screen.getByText("Com cpf"));
    expect(
      screen.getByText("Paciente · CPF 123.***.***-09"),
    ).toBeInTheDocument();
    comCpf.unmount();

    fetch.mockResolvedValue({
      ok: true,
      json: async () => [documento({ titulo: "Cpf curto" })],
    });
    const curto = renderizar({ paciente: { nomeCompleto: "Ana", cpf: "123" } });
    await screen.findByText("Cpf curto");
    await userEvent.click(screen.getByText("Cpf curto"));
    expect(screen.getByText("Paciente")).toBeInTheDocument();
    expect(screen.queryByText(/· CPF/)).toBeNull();
    curto.unmount();

    fetch.mockResolvedValue({
      ok: true,
      json: async () => [documento({ titulo: "Sem cpf" })],
    });
    renderizar({ paciente: { nomeCompleto: "Ana" } });
    await screen.findByText("Sem cpf");
    await userEvent.click(screen.getByText("Sem cpf"));
    expect(screen.getByText("Paciente")).toBeInTheDocument();
    expect(screen.queryByText(/· CPF/)).toBeNull();
  });

  it("o cartão aberto não rola por dentro e limita só o termo e a imagem", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({
          titulo: "Curto com traço",
          conteudoSnapshot: "<p>texto curto</p>",
          assinaturaBase64: "data:traço",
        }),
      ],
    });
    const { container } = renderizar();
    await screen.findByText("Curto com traço");
    await userEvent.click(screen.getByText("Curto com traço"));
    expect(container.innerHTML).not.toMatch(/overflow-(?:y-)?auto/);
    expect(container.innerHTML).not.toContain("max-h-[420px]");
    expect(container.innerHTML).not.toContain("max-h-[500px]");
    expect(container.innerHTML).toContain("max-h-[92px]");
    expect(
      container.querySelector(
        "img.max-h-\\[92px\\], img[class*='max-h-[92px]']",
      ),
    ).toBeTruthy();
  });

  it("no cartão fechado a miniatura, o PDF e a seta ficam nessa ordem, sem grayscale", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({
          titulo: "Fechado",
          assinaturaBase64: "data:mini",
          selfieUrl: "http://selfie",
        }),
      ],
    });
    const { container } = renderizar();
    const cartao = (await screen.findByText("Fechado")).closest("li");
    expect(container.innerHTML).not.toContain("grayscale");
    expect(cartao.querySelector("img.rounded-full")).toBeNull();
    const miniatura = cartao.querySelector("img");
    const pdf = cartao.querySelector("button[aria-label='Baixar PDF']");
    const seta = cartao.querySelector("button[aria-label='Abrir o documento']");
    expect(miniatura.className).not.toContain("grayscale");
    expect(miniatura.className).toContain("2xl:block");
    expect(miniatura.className).not.toContain("md:block");
    expect(
      miniatura.compareDocumentPosition(pdf) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      pdf.compareDocumentPosition(seta) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("primeira entrada faz uma busca só, com o giro", async () => {
    let soltar;
    fetch.mockImplementation(
      () =>
        new Promise((resolver) => {
          soltar = resolver;
        }),
    );
    const tela = renderizar();
    expect(tela.container.querySelector(".animate-spin")).toBeTruthy();
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(String(fetch.mock.calls[0][0])).toContain("documentos-assinados");
    await act(async () => {
      soltar({ ok: true, json: async () => [documento()] });
    });
    expect(await screen.findByText("Termo curto")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(tela.container.querySelector(".animate-spin")).toBeNull();
  });

  it("esconder e voltar rebusca em silêncio e conserva janela, cartão e termo", async () => {
    const longo = `<p>${"a".repeat(1201)}</p>`;
    const lista = () =>
      Array.from({ length: 25 }, (_, indice) =>
        documento({
          id: `d-${indice}`,
          titulo: `Doc ${indice}`,
          conteudoSnapshot: indice === 0 ? longo : "<p>Texto</p>",
        }),
      );
    fetch.mockResolvedValue({ ok: true, json: async () => lista() });
    const tela = renderizar({ ativa: true });
    await screen.findByText("Doc 0");
    expect(fetch).toHaveBeenCalledTimes(1);
    await userEvent.click(
      screen.getByRole("button", {
        name: "Carregar mais documentos (+10) · Exibindo 10 de 25",
      }),
    );
    expect(screen.getAllByText(/^Doc \d+$/)).toHaveLength(20);
    await userEvent.click(screen.getByText("Doc 0"));
    expect(
      await screen.findByText("Conteúdo do Documento"),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Ler o termo completo" }),
    );
    expect(
      screen.getByRole("button", { name: "Recolher o termo" }),
    ).toBeInTheDocument();

    tela.rerender(arvore({ ativa: false }));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Doc 0")).toBeInTheDocument();

    let soltar;
    fetch.mockImplementation(
      () =>
        new Promise((resolver) => {
          soltar = resolver;
        }),
    );
    tela.rerender(arvore({ ativa: true }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(screen.getByText("Doc 0")).toBeInTheDocument();
    expect(screen.getByText("Conteúdo do Documento")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Recolher o termo" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/^Doc \d+$/)).toHaveLength(20);
    expect(tela.container.querySelector(".animate-spin")).toBeNull();
    expect(
      screen.getByRole("button", {
        name: "Carregar mais documentos (+5) · Exibindo 20 de 25",
      }),
    ).toBeInTheDocument();

    await act(async () => {
      soltar({ ok: true, json: async () => lista() });
    });
    await waitFor(() => expect(screen.queryByText("Novo")).toBeNull());
    expect(screen.getAllByText(/^Doc \d+$/)).toHaveLength(20);
    expect(screen.getByText("Doc 0")).toBeInTheDocument();
    expect(screen.getByText("Doc 19")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Recolher o termo" }),
    ).toBeInTheDocument();
  });

  it("a volta com um termo novo mostra Novo só nele", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [documento({ id: "antigo", titulo: "Antigo" })],
    });
    const tela = renderizar({ ativa: true });
    await screen.findByText("Antigo");
    tela.rerender(arvore({ ativa: false }));
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({ id: "antigo", titulo: "Antigo" }),
        documento({ id: "chegou", titulo: "Chegou" }),
      ],
    });
    tela.rerender(arvore({ ativa: true }));
    expect(await screen.findByText("Chegou")).toBeInTheDocument();
    expect(screen.getAllByText("Novo")).toHaveLength(1);
    expect(screen.getByText("Chegou").closest("li")).toHaveTextContent("Novo");
    expect(screen.getByText("Antigo").closest("li")).not.toHaveTextContent(
      "Novo",
    );
  });

  it("a volta que falha mantém a lista", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [documento({ id: "fica", titulo: "Permanece" })],
    });
    const tela = renderizar({ ativa: true });
    await screen.findByText("Permanece");
    tela.rerender(arvore({ ativa: false }));
    fetch.mockResolvedValue({ ok: false, json: async () => ({}) });
    tela.rerender(arvore({ ativa: true }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(screen.getByText("Permanece")).toBeInTheDocument();
    expect(
      screen.queryByText("Falha ao carregar documentos assinados."),
    ).toBeNull();
    expect(tela.container.querySelector(".animate-spin")).toBeNull();
  });

  it("troca de paciente busca com giro e volta a janela para 10", async () => {
    const lista = (prefixo) =>
      Array.from({ length: 25 }, (_, indice) =>
        documento({
          id: `${prefixo}-${indice}`,
          titulo: `${prefixo} ${indice}`,
        }),
      );
    fetch.mockResolvedValue({ ok: true, json: async () => lista("a") });
    const tela = renderizar();
    await screen.findByText("a 0");
    await userEvent.click(
      screen.getByRole("button", {
        name: "Carregar mais documentos (+10) · Exibindo 10 de 25",
      }),
    );
    expect(screen.getAllByText(/^a \d+$/)).toHaveLength(20);

    let soltar;
    fetch.mockImplementation(
      () =>
        new Promise((resolver) => {
          soltar = resolver;
        }),
    );
    tela.rerender(arvore({ pacienteId: "pac-2" }));
    expect(tela.container.querySelector(".animate-spin")).toBeTruthy();
    expect(screen.queryByText("a 0")).toBeNull();
    await waitFor(() => {
      const doNovo = fetch.mock.calls.filter((chamada) =>
        String(chamada[0]).includes("/pacientes/pac-2/"),
      );
      expect(doNovo).toHaveLength(1);
    });
    await act(async () => {
      soltar({ ok: true, json: async () => lista("b") });
    });
    expect(await screen.findByText("b 0")).toBeInTheDocument();
    expect(screen.getAllByText(/^b \d+$/)).toHaveLength(10);
    expect(screen.queryByText("a 0")).toBeNull();
    expect(
      screen.getByRole("button", {
        name: "Carregar mais documentos (+10) · Exibindo 10 de 25",
      }),
    ).toBeInTheDocument();
  });

  it("no cartão fechado pílulas e chips ficam fora do título e a linha abre o cartão", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({
          titulo: "Termo com chip",
          procedimentoNome: "Botox",
          assinaturaBase64: "data:mini",
        }),
      ],
    });
    renderizar();
    const titulo = await screen.findByText("Termo com chip");
    const bloco = titulo.closest("span.flex-col");
    expect(within(bloco).queryByText("Assinado")).toBeNull();
    expect(within(bloco).queryByText("Botox")).toBeNull();
    expect(within(bloco).getByText(/Assinado em/)).toHaveClass(
      "whitespace-nowrap",
    );
    const chip = screen.getByText("Botox");
    const linha = chip.closest("button");
    expect(linha).not.toHaveTextContent("Termo com chip");
    expect(linha).toHaveTextContent("Assinado");
    const cartao = titulo.closest("li");
    const miniatura = cartao.querySelector("img");
    const pdf = cartao.querySelector("button[aria-label='Baixar PDF']");
    const seta = cartao.querySelector("button[aria-label='Abrir o documento']");
    expect(miniatura.className).toContain("2xl:block");
    expect(
      miniatura.compareDocumentPosition(pdf) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      pdf.compareDocumentPosition(seta) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await userEvent.click(chip);
    expect(
      await screen.findByText("Conteúdo do Documento"),
    ).toBeInTheDocument();
    expect(generateTermoPdf).not.toHaveBeenCalled();
  });
});
