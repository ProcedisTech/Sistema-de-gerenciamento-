/**
 * Rede da ficha (cs), caixa-preta: PDF da ficha, edição da anamnese, abas e lateral.
 * Esperado gravado a partir do original (arquivo de apoio .esperado.json).
 */
import React from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider, useNavigate } from "react-router";
import { flushSync } from "react-dom";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import process from "node:process";

const CAPTURA = process.env.CS_CAPTURA === "1";
const ARQ_ESPERADO =
  "src/components/patients/PatientProfileView.cs.rede.esperado.json";
const esperado =
  !CAPTURA && existsSync(ARQ_ESPERADO)
    ? JSON.parse(readFileSync(ARQ_ESPERADO, "utf-8"))
    : {};
const gravado = {};
const pura = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
function confere(chave, valor) {
  if (CAPTURA) {
    gravado[chave] = pura(valor);
    return;
  }
  expect(pura(valor)).toEqual(esperado[chave]);
}
const DUMP = process.env.CS_DUMP_DIR;
/** Impressão digital do HTML (tamanho + hash); no modo captura guarda o HTML inteiro fora do repositório. */
function dom(chave, el) {
  const html = el.outerHTML.replace(/\s+/g, " ");
  if (DUMP) {
    mkdirSync(DUMP, { recursive: true });
    writeFileSync(`${DUMP}/${chave.replace(/[^a-z0-9]+/gi, "_")}.html`, html);
  }
  return {
    n: html.length,
    h: createHash("sha1").update(html).digest("hex").slice(0, 12),
  };
}
afterAll(() => {
  if (CAPTURA) {
    const antigo = existsSync(ARQ_ESPERADO)
      ? JSON.parse(readFileSync(ARQ_ESPERADO, "utf-8"))
      : {};
    writeFileSync(
      ARQ_ESPERADO,
      JSON.stringify({ ...antigo, ...gravado }, null, 1),
    );
  }
});

const papel = vi.hoisted(() => ({ atual: {} }));
const toast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
}));
const avisos = vi.hoisted(() => ({ reg: {} }));
const pdf = vi.hoisted(() => ({ chamadas: [], termo: [], termoErro: null }));
const alertas = vi.hoisted(() => ({ atual: null }));
const filhos = vi.hoisted(() => ({ anamneseDoc: [] }));
const api = vi.hoisted(() => {
  const f = (v) => vi.fn().mockResolvedValue(v);
  return {
    pacientesApi: {
      get: f({ id: "p1", nome: "Ana Souza", status: "ativo" }),
      update: f({}),
      inativar: f({}),
      uploadFotoPerfil: f({}),
      registrarDownloadFicha: f({}),
      getDocumentosAssinados: f([]),
    },
    anamneseApi: {
      listPaciente: f([]),
      getPaciente: f({}),
      getFicha: f(null),
    },
    perfilClinicoApi: { get: f({}) },
    organizacaoApi: { getMinhas: f([]) },
    planejamentosApi: { listarPorPaciente: f([]) },
    listarRelatosPorPaciente: f([]),
    pacienteAlertasManuaisApi: {
      list: f([]),
      create: f({}),
      update: f({}),
      remove: f({}),
    },
    pacientesGaleriaApi: {
      list: f([]),
      fetchArquivoBlob: vi.fn().mockRejectedValue(new Error("sem imagem")),
    },
    notasApi: { list: f([]), create: f({}), remove: f({}) },
    procedimentosApi: { byPaciente: f([]) },
    termoAssinaturaApi: { listarPorPaciente: f([]) },
    getApiErrorDetail: (e) => e?.message,
    getFreshToken: f("tok"),
  };
});
const apiP = vi.hoisted(
  () =>
    new Proxy(api, {
      get: (t, k) => {
        if (
          k in t ||
          typeof k !== "string" ||
          k === "then" ||
          k === "__esModule"
        )
          return t[k];
        t[k] = vi.fn().mockResolvedValue([]);
        return t[k];
      },
    }),
);

vi.mock("../../hooks/usePapel", () => ({ usePapel: () => papel.atual }));
vi.mock("../../hooks/usePapel.js", () => ({ usePapel: () => papel.atual }));
vi.mock("../../hooks/useAlertasClinicos", () => ({
  useAlertasClinicos: () => alertas.atual,
}));
vi.mock("../../hooks/useAlertasClinicos.js", () => ({
  useAlertasClinicos: () => alertas.atual,
}));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => toast }));
vi.mock("../../contexts/OrgContext", () => ({
  useOrg: () => ({ orgId: "org-1" }),
}));
vi.mock("../../contexts/useAviso.js", () => ({
  useAviso: (prefixo, handler, opts) => {
    avisos.reg[prefixo] = { handler, opts };
  },
}));
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({
    fuso: "America/Sao_Paulo",
    hojeIso: "2026-11-07",
    agoraMs: 0,
  }),
}));
vi.mock("../../hooks/usePatientProfilePhotoSrc.js", () => ({
  usePatientProfilePhotoSrc: () => ({ src: null, loading: false }),
}));
vi.mock("../../services/api", () => apiP);
vi.mock("../../services/api.js", () => apiP);
vi.mock("../../utils/pdfGenerator", () => ({
  generateFichaPacientePdf: (...a) => {
    pdf.chamadas.push(a);
  },
  generateTermoPdf: async (...a) => {
    pdf.termo.push(a);
    if (pdf.termoErro) throw pdf.termoErro;
  },
}));
vi.mock("../../utils/pdfGenerator.js", () => ({
  generateFichaPacientePdf: (...a) => {
    pdf.chamadas.push(a);
  },
  generateTermoPdf: async (...a) => {
    pdf.termo.push(a);
    if (pdf.termoErro) throw pdf.termoErro;
  },
}));
vi.mock("../../utils/patientProfileDerivedDates.js", async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    fetchNextAppointmentIsoForPaciente: () => Promise.resolve(null),
    buscarProximoAgendamentoDoPaciente: () => Promise.resolve(null),
  };
});
vi.mock("../planos/PlanosTab.jsx", () => ({
  PlanosTab: () => <div data-testid="planos-tab-mock" />,
}));
vi.mock("./PatientForm.jsx", () => ({
  PatientForm: () => <div data-testid="patient-form-mock" />,
}));
vi.mock("./AtendimentosAvulsosTab.jsx", () => ({
  AtendimentosAvulsosTab: () => <div data-testid="avulsos-tab-mock" />,
}));
vi.mock("./documentos/DocumentosAssinadosTab.jsx", () => ({
  DocumentosAssinadosTab: () => <div data-testid="documentos-tab-mock" />,
  default: () => null,
}));
vi.mock("../anamnese/AnamneseDocumentoAssinadoView.jsx", () => ({
  AnamneseDocumentoView: (p) => {
    filhos.anamneseDoc.push(p);
    return <div data-testid="anamnese-doc-mock" />;
  },
}));
vi.mock("../planos/PlanoFotoLightbox.jsx", () => ({
  PlanoFotoLightbox: () => <div data-testid="lightbox-mock" />,
}));

import { PatientProfileView } from "./PatientProfileView.jsx";
import { useRotaAtual } from "../../rotas/useRotaAtual.js";
import { caminhos } from "../../rotas/caminhos.js";

const TUDO = {
  canSeeOrcamentos: true,
  canSeeProntuario: true,
  canStartAnamnese: true,
  canSeeRespostasAnamnese: true,
  canSeeDocumentos: true,
  canEditPacientes: true,
  canInativarPacientes: true,
  canCreateNotaPaciente: true,
  canSeeGaleria: true,
};
const UUID = "11111111-1111-1111-1111-111111111111";
const cb = {
  merge: vi.fn(),
  refresh: vi.fn(),
  cpf: vi.fn(),
  iniciais: vi.fn(() => "AS"),
};
const ctx = {
  paciente: { id: "p1", nome: "Ana Souza", cpf: "" },
  roteador: null,
  roleUserId: UUID,
  clinicaInfo: undefined,
  perfilInfo: undefined,
};

function Perfil() {
  const rota = useRotaAtual();
  const navigate = useNavigate();
  return (
    <PatientProfileView
      selectedPatient={ctx.paciente}
      patientDetailTab={rota.patientDetailTab ?? "planos"}
      rota={rota}
      irPara={navigate}
      voltarParaLista={() => navigate(caminhos.pacientes())}
      getPatientInitials={cb.iniciais}
      roleUserId={ctx.roleUserId}
      clinicaInfo={ctx.clinicaInfo}
      perfilInfo={ctx.perfilInfo}
      mergePatientById={cb.merge}
      refreshPatients={cb.refresh}
      setSelectedPatientCpf={cb.cpf}
    />
  );
}

async function abrir(caminho = "/pacientes/p1", { perm = TUDO } = {}) {
  papel.atual = perm;
  ctx.roteador = createMemoryRouter(
    [
      { path: "/pacientes/:pacienteId/*", element: <Perfil /> },
      { path: "/pacientes", element: <div data-testid="lista" /> },
    ],
    { initialEntries: [caminho] },
  );
  render(<RouterProvider router={ctx.roteador} flushSync={flushSync} />);
  if (ctx.paciente.id) {
    await waitFor(() =>
      expect(api.procedimentosApi.byPaciente).toHaveBeenCalled(),
    );
  }
  await act(async () => {});
  return ctx.roteador;
}
const botao = (nome) => screen.getByRole("button", { name: nome });
const espera = (ms = 40) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });

beforeEach(() => {
  vi.clearAllMocks();
  avisos.reg = {};
  pdf.chamadas.length = 0;
  pdf.termo.length = 0;
  pdf.termoErro = null;
  filhos.anamneseDoc.length = 0;
  alertas.atual = {
    alertasPerfil: [],
    alertasAnamnese: [],
    alertasAlergia: [],
    resumo: null,
    isLoading: false,
  };
  api.pacientesApi.get.mockResolvedValue({
    id: "p1",
    nome: "Ana Souza",
    status: "ativo",
  });
  api.pacientesApi.registrarDownloadFicha.mockResolvedValue({});
  api.pacientesApi.getDocumentosAssinados.mockResolvedValue([]);
  api.anamneseApi.listPaciente.mockResolvedValue([]);
  api.anamneseApi.getPaciente.mockResolvedValue({});
  api.perfilClinicoApi.get.mockResolvedValue({});
  api.organizacaoApi.getMinhas.mockResolvedValue([]);
  api.planejamentosApi.listarPorPaciente.mockResolvedValue([]);
  api.listarRelatosPorPaciente.mockResolvedValue([]);
  api.procedimentosApi.byPaciente.mockResolvedValue([]);
  api.notasApi.list.mockResolvedValue([]);
  api.pacienteAlertasManuaisApi.list.mockResolvedValue([]);
  api.pacientesGaleriaApi.list.mockResolvedValue([]);
  api.termoAssinaturaApi.listarPorPaciente.mockResolvedValue([]);
  ctx.paciente = { id: "p1", nome: "Ana Souza", cpf: "" };
  ctx.roleUserId = UUID;
  ctx.clinicaInfo = undefined;
  ctx.perfilInfo = undefined;
});

async function gerarPdf(paciente, ajuste, perm = TUDO) {
  ctx.paciente = { id: "p1", nome: "Ana Souza", ...paciente };
  ajuste?.();
  await abrir("/pacientes/p1", { perm });
  fireEvent.click(botao("Gerar PDF"));
  await espera(80);
  return pdf.chamadas.length ? pdf.chamadas[0][0] : null;
}

const FICHA = {
  id: "f1",
  itens: [
    {
      id: "i2",
      ordem: 2,
      obrigatorio: true,
      pergunta: {
        id: "q2",
        descricao: "Tem alergia?",
        tipoResposta: "booleano",
        categoriaNome: "Saude",
      },
    },
    {
      id: "i1",
      ordem: 1,
      pergunta: {
        id: "q1",
        descricao: "Queixa",
        tipoResposta: "texto",
        categoriaNome: "Saude",
      },
    },
    {
      id: "i3",
      ordem: 3,
      pergunta: {
        id: "q3",
        descricao: "Outra",
        tipoResposta: "texto",
        categoriaNome: "",
      },
    },
    {
      id: "i4",
      ordem: 4,
      pergunta: {
        id: "q4",
        descricao: "Idade do filho",
        tipoResposta: "numero",
        categoriaNome: "Familia",
        perguntaPaiId: "q2",
        prioridade: "ALERTA",
      },
    },
    {
      id: "i5",
      ordem: 5,
      obrigatorio: true,
      pergunta: {
        id: "q5",
        descricao: "Como conheceu?",
        tipoResposta: "texto",
        categoriaNome: "Familia",
        prioridade: "CRITICA",
      },
    },
  ],
};
const DETALHE = {
  id: "an1",
  anamneseId: "f1",
  observacoes: "OBS ORIG",
  respostas: [
    { perguntaId: "q1", respostaTexto: "queixa orig" },
    { perguntaId: "q2", respostaBoolean: true },
    { perguntaId: "q4", respostaNumero: 3 },
    { perguntaId: "q5", respostaTexto: "indicacao" },
  ],
};
const LISTA = [
  {
    id: "an1",
    dataHora: "2026-10-02T12:00:00Z",
    anamneseNome: "Ficha A",
    assinaturaPaciente: false,
    preenchidoPorPaciente: false,
  },
  {
    id: "an2",
    dataHora: "2026-09-02T12:00:00Z",
    anamneseNome: "Ficha B",
    assinaturaPaciente: true,
    preenchidoPorPaciente: true,
  },
];

function prepararAnamnese({
  lista = LISTA,
  detalhe = DETALHE,
  ficha = FICHA,
  edicao,
} = {}) {
  api.anamneseApi.listPaciente.mockResolvedValue(lista);
  api.anamneseApi.getPaciente.mockImplementation(async () => detalhe);
  api.anamneseApi.getFicha.mockImplementation(async () => ficha);
  api.anamneseApi.editPaciente = vi
    .fn()
    .mockImplementation(edicao || (async () => ({})));
}
const lugar = () =>
  `${ctx.roteador.state.location.pathname}|${ctx.roteador.state.historyAction}`;
const chamadasAnamnese = () => ({
  detalhe: api.anamneseApi.getPaciente.mock.calls,
  ficha: api.anamneseApi.getFicha.mock.calls,
  edicao: api.anamneseApi.editPaciente.mock.calls,
});
const toasts = () => ({
  erro: toast.error.mock.calls,
  sucesso: toast.success.mock.calls,
  aviso: toast.warning.mock.calls,
});
const tela = () => screen.getByText("Modificar anamnese").closest(".space-y-4");
async function abrirEdicao(opcoes, caminho = "/pacientes/p1/anamnese") {
  prepararAnamnese(opcoes);
  await abrir(caminho);
  await espera(120);
  if (caminho.endsWith("/editar")) return;
  await act(async () => {
    filhos.anamneseDoc.at(-1).onModificar();
  });
  await espera(120);
}
const caixas = () => [...document.querySelectorAll("textarea")];

describe("anamnese: leitura e abertura da edicao", () => {
  it("lista, detalhe e ficha da primeira anamnese", async () => {
    prepararAnamnese();
    await abrir("/pacientes/p1/anamnese");
    await espera(120);
    const props = filhos.anamneseDoc.at(-1);
    confere("anam|leitura", {
      chamadas: chamadasAnamnese(),
      doc: { ...props, onModificar: typeof props.onModificar },
      opcoes: [...document.querySelectorAll("option")].map(
        (o) => o.textContent,
      ),
      selecionado: document.querySelector("select").value,
      lugar: lugar(),
    });
  });

  it("anamnese escolhida pelo endereco", async () => {
    prepararAnamnese();
    await abrir("/pacientes/p1/anamnese/an2");
    await espera(120);
    const props = filhos.anamneseDoc.at(-1);
    confere("anam|endereco", {
      chamadas: chamadasAnamnese(),
      doc: { ...props, onModificar: typeof props.onModificar },
      selecionado: document.querySelector("select").value,
    });
  });

  it("anamnese inexistente no endereco", async () => {
    prepararAnamnese();
    await abrir("/pacientes/p1/anamnese/zzz");
    await espera(120);
    confere("anam|inexistente", {
      texto: document.body.textContent.includes("Modificar"),
      doc: filhos.anamneseDoc.length,
    });
  });

  it("trocar a anamnese no seletor muda o endereco", async () => {
    prepararAnamnese();
    await abrir("/pacientes/p1/anamnese");
    await espera(120);
    fireEvent.change(document.querySelector("select"), {
      target: { value: "an2" },
    });
    await espera(120);
    confere("anam|trocar", { lugar: lugar(), chamadas: chamadasAnamnese() });
  });

  it("anamnese preenchida pelo paciente nao oferece modificar", async () => {
    prepararAnamnese();
    await abrir("/pacientes/p1/anamnese/an2");
    await espera(120);
    confere("anam|sem modificar", typeof filhos.anamneseDoc.at(-1).onModificar);
  });

  it("sem ficha carregada nao oferece modificar", async () => {
    prepararAnamnese({ ficha: null });
    await abrir("/pacientes/p1/anamnese");
    await espera(120);
    confere("anam|sem ficha", {
      onModificar: typeof filhos.anamneseDoc.at(-1).onModificar,
      chamadas: chamadasAnamnese(),
      toasts: toasts(),
    });
  });

  it("falha ao carregar o detalhe", async () => {
    prepararAnamnese();
    api.anamneseApi.getPaciente.mockRejectedValue(new Error("falha detalhe"));
    await abrir("/pacientes/p1/anamnese");
    await espera(120);
    confere("anam|falha detalhe", {
      onModificar: typeof filhos.anamneseDoc.at(-1)?.onModificar,
      chamadas: chamadasAnamnese(),
      toasts: toasts(),
    });
  });

  it("falha ao carregar a ficha", async () => {
    prepararAnamnese();
    api.anamneseApi.getFicha.mockRejectedValue(new Error("falha ficha"));
    await abrir("/pacientes/p1/anamnese");
    await espera(120);
    confere("anam|falha ficha", {
      onModificar: typeof filhos.anamneseDoc.at(-1)?.onModificar,
      chamadas: chamadasAnamnese(),
      toasts: toasts(),
    });
  });

  it("falha ficha sem mensagem", async () => {
    prepararAnamnese();
    api.anamneseApi.getFicha.mockRejectedValue({});
    await abrir("/pacientes/p1/anamnese");
    await espera(120);
    confere("anam|falha ficha vazia", { toasts: toasts() });
  });

  it("lista vazia", async () => {
    prepararAnamnese({ lista: [] });
    await abrir("/pacientes/p1/anamnese");
    await espera(120);
    confere("anam|vazia", {
      texto: document.body.textContent.includes("Nenhuma anamnese preenchida"),
      chamadas: chamadasAnamnese(),
    });
  });

  it("falha na lista", async () => {
    prepararAnamnese();
    api.anamneseApi.listPaciente.mockRejectedValue(new Error("falha lista"));
    await abrir("/pacientes/p1/anamnese");
    await espera(120);
    confere("anam|falha lista", {
      texto: document.body.textContent.includes("Nenhuma anamnese preenchida"),
    });
  });

  it("aviso ANAMNESE rebusca so a lista", async () => {
    prepararAnamnese();
    await abrir("/pacientes/p1/anamnese");
    await espera(120);
    api.anamneseApi.listPaciente.mockClear();
    api.anamneseApi.listPaciente.mockResolvedValue([
      LISTA[1],
      { id: "an3", dataHora: "2026-11-01T12:00:00Z", anamneseNome: "Ficha C" },
    ]);
    await act(async () => {
      await avisos.reg["ANAMNESE"]?.handler?.({});
    });
    await espera(80);
    confere("anam|aviso", {
      registrado: Object.keys(avisos.reg),
      lista: api.anamneseApi.listPaciente.mock.calls.length,
      opcoes: [...document.querySelectorAll("option")].map((o) => o.value),
      selecionado: document.querySelector("select").value,
    });
  });
});

describe("anamnese: edicao", () => {
  it("abrir a edicao mostra a ficha com as respostas", async () => {
    await abrirEdicao();
    confere("anam|edicao aberta", {
      lugar: lugar(),
      html: dom("anam_edicao_aberta", tela()),
      caixas: caixas().map((c) => c.value),
      chamadas: chamadasAnamnese(),
    });
  });

  it("endereco /editar direto", async () => {
    await abrirEdicao(undefined, "/pacientes/p1/anamnese/an1/editar");
    confere("anam|editar direto", {
      lugar: lugar(),
      html: dom("anam_editar_direto", tela()),
      caixas: caixas().map((c) => c.value),
    });
  });

  it("/editar direto de anamnese do paciente tambem abre", async () => {
    await abrirEdicao(undefined, "/pacientes/p1/anamnese/an2/editar");
    confere("anam|editar do paciente", {
      lugar: lugar(),
      texto: document.body.textContent.includes("Modificar anamnese"),
    });
  });

  it("/editar com falha na ficha mostra o erro e Cancelar volta", async () => {
    prepararAnamnese();
    api.anamneseApi.getFicha.mockRejectedValue(new Error("falha ficha"));
    await abrir("/pacientes/p1/anamnese/an1/editar");
    await espera(150);
    const antes = {
      erro: document.body.textContent.includes(
        "Não foi possível carregar a anamnese.",
      ),
      toasts: toasts(),
    };
    fireEvent.click(botao("Cancelar"));
    await espera(60);
    confere("anam|editar erro", { antes, lugar: lugar() });
  });

  it("/editar enquanto carrega mostra o aviso de carregando", async () => {
    prepararAnamnese();
    let solta;
    api.anamneseApi.getFicha.mockImplementation(
      () =>
        new Promise((r) => {
          solta = r;
        }),
    );
    await abrir("/pacientes/p1/anamnese/an1/editar");
    await espera(100);
    const durante = document.body.textContent.includes(
      "Carregando anamnese...",
    );
    solta(FICHA);
    await espera(100);
    confere("anam|editar carregando", {
      durante,
      depois: document.body.textContent.includes("Modificar anamnese"),
    });
  });

  it("salvar envia respostas e observacoes e volta com replace", async () => {
    await abrirEdicao();
    fireEvent.change(caixas()[0], { target: { value: "  Obs nova  " } });
    fireEvent.change(caixas()[1], { target: { value: "queixa nova" } });
    await espera(30);
    fireEvent.click(botao("Salvar Alterações"));
    await espera(150);
    confere("anam|salvar", {
      chamadas: chamadasAnamnese(),
      toasts: toasts(),
      lugar: lugar(),
    });
  });

  it("salvar sem mexer", async () => {
    await abrirEdicao();
    fireEvent.click(botao("Salvar Alterações"));
    await espera(150);
    confere("anam|salvar igual", {
      chamadas: chamadasAnamnese(),
      toasts: toasts(),
      lugar: lugar(),
    });
  });

  it("observacoes vazias", async () => {
    await abrirEdicao();
    fireEvent.change(caixas()[0], { target: { value: "   " } });
    fireEvent.click(botao("Salvar Alterações"));
    await espera(150);
    confere("anam|obs vazia", {
      edicao: api.anamneseApi.editPaciente.mock.calls,
      toasts: toasts(),
    });
  });

  it("detalhe sem observacoes", async () => {
    await abrirEdicao({ detalhe: { ...DETALHE, observacoes: undefined } });
    const antes = caixas().map((c) => c.value);
    fireEvent.click(botao("Salvar Alterações"));
    await espera(150);
    confere("anam|sem obs", {
      antes,
      edicao: api.anamneseApi.editPaciente.mock.calls,
    });
  });

  it("obrigatoria vazia nao salva", async () => {
    await abrirEdicao({
      detalhe: {
        ...DETALHE,
        respostas: [{ perguntaId: "q1", respostaTexto: "x" }],
      },
    });
    fireEvent.click(botao("Salvar Alterações"));
    await espera(150);
    confere("anam|obrigatoria", {
      edicao: api.anamneseApi.editPaciente.mock.calls,
      toasts: toasts(),
      html: dom("anam_obrigatoria", tela()),
      lugar: lugar(),
    });
  });

  it("preencher a obrigatoria limpa o aviso e salva", async () => {
    await abrirEdicao({
      detalhe: {
        ...DETALHE,
        respostas: [{ perguntaId: "q1", respostaTexto: "x" }],
      },
    });
    fireEvent.click(botao("Salvar Alterações"));
    await espera(100);
    fireEvent.click(botao("Sim"));
    await espera(30);
    const apos = dom("anam_obrigatoria_corrigida", tela());
    fireEvent.click(botao("Salvar Alterações"));
    await espera(150);
    confere("anam|obrigatoria corrigida", {
      apos,
      edicao: api.anamneseApi.editPaciente.mock.calls,
      toasts: toasts(),
    });
  });

  it("resposta filha so conta quando a pai permite", async () => {
    await abrirEdicao();
    fireEvent.click(botao("Não"));
    await espera(30);
    const html = dom("anam_filha_oculta", tela());
    fireEvent.click(botao("Salvar Alterações"));
    await espera(150);
    confere("anam|filha", {
      html,
      edicao: api.anamneseApi.editPaciente.mock.calls,
    });
  });

  it("falha ao salvar", async () => {
    await abrirEdicao({
      edicao: async () => {
        throw new Error("falha salvar");
      },
    });
    fireEvent.click(botao("Salvar Alterações"));
    await espera(150);
    confere("anam|falha salvar", {
      toasts: toasts(),
      lugar: lugar(),
      botoes: screen
        .getAllByRole("button")
        .map((b) => `${b.textContent}:${b.disabled}`)
        .filter((x) => /Salvar|Salvando|Cancelar/.test(x)),
    });
  });

  it("falha ao salvar sem mensagem", async () => {
    await abrirEdicao({
      edicao: async () => {
        throw {};
      },
    });
    fireEvent.click(botao("Salvar Alterações"));
    await espera(150);
    confere("anam|falha salvar vazia", { toasts: toasts() });
  });

  it("salvando mostra o botao ocupado e nao repete", async () => {
    let solta;
    await abrirEdicao({
      edicao: () =>
        new Promise((r) => {
          solta = r;
        }),
    });
    fireEvent.click(botao("Salvar Alterações"));
    await espera(40);
    const durante = screen
      .getAllByRole("button")
      .map((b) => `${b.textContent}:${b.disabled}`)
      .filter((x) => /Salv|Cancelar/.test(x));
    fireEvent.click(
      screen.getAllByRole("button").find((b) => /Salv/.test(b.textContent)),
    );
    await espera(30);
    solta({});
    await espera(100);
    confere("anam|salvando", {
      durante,
      chamadas: api.anamneseApi.editPaciente.mock.calls.length,
      toasts: toasts(),
    });
  });

  it("sem profissional valido nao salva", async () => {
    ctx.roleUserId = "";
    await abrirEdicao();
    fireEvent.click(botao("Salvar Alterações"));
    await espera(150);
    confere("anam|sem role", {
      edicao: api.anamneseApi.editPaciente.mock.calls,
      toasts: toasts(),
      lugar: lugar(),
    });
  });

  it("role invalido", async () => {
    ctx.roleUserId = "abc";
    await abrirEdicao();
    fireEvent.click(botao("Salvar Alterações"));
    await espera(150);
    confere("anam|role invalido", {
      edicao: api.anamneseApi.editPaciente.mock.calls,
      toasts: toasts(),
    });
  });

  it("cancelar empilha o endereco da anamnese", async () => {
    await abrirEdicao();
    fireEvent.click(screen.getAllByRole("button", { name: "Cancelar" })[0]);
    await espera(60);
    confere("anam|cancelar", {
      lugar: lugar(),
      edicao: api.anamneseApi.editPaciente.mock.calls.length,
      texto: document.body.textContent.includes("Modificar anamnese"),
    });
  });

  it("cancelar do rodape", async () => {
    await abrirEdicao();
    fireEvent.click(screen.getAllByRole("button", { name: "Cancelar" }).at(-1));
    await espera(60);
    confere("anam|cancelar rodape", { lugar: lugar() });
  });

  it("respostas de varios tipos chegam ao salvar", async () => {
    const ficha = {
      id: "f2",
      itens: [
        {
          id: "a",
          ordem: 1,
          pergunta: { id: "t1", descricao: "Texto", tipoResposta: "texto" },
        },
        {
          id: "b",
          ordem: 2,
          pergunta: { id: "t2", descricao: "Num", tipoResposta: "numero" },
        },
        {
          id: "c",
          ordem: 3,
          pergunta: { id: "t3", descricao: "Bool", tipoResposta: "booleano" },
        },
        {
          id: "d",
          ordem: 4,
          pergunta: {
            id: "t4",
            descricao: "Escolha",
            tipoResposta: "escolha_unica",
            opcoes: [
              { id: "o1", descricao: "Opcao 1" },
              { id: "o2", descricao: "Opcao 2" },
            ],
          },
        },
        {
          id: "e",
          ordem: 5,
          pergunta: {
            id: "t5",
            descricao: "Multi",
            tipoResposta: "multipla_escolha",
            opcoes: [
              { id: "m1", descricao: "M1" },
              { id: "m2", descricao: "M2" },
            ],
          },
        },
        {
          id: "f",
          ordem: 6,
          pergunta: {
            id: "t6",
            descricao: "Trivalente",
            tipoResposta: "sim_nao_naosei",
          },
        },
      ],
    };
    const detalhe = {
      id: "an1",
      anamneseId: "f2",
      observacoes: "o",
      respostas: [
        { perguntaId: "t1", respostaTexto: "tx" },
        { perguntaId: "t2", respostaNumero: 4 },
        { perguntaId: "t3", respostaBoolean: false },
        { perguntaId: "t4", perguntaOpcaoId: "o2" },
        { perguntaId: "t5", opcoesSelecionadas: ["m1"] },
        { perguntaId: "t6", respostaTrivalente: "NAO_SEI" },
      ],
    };
    await abrirEdicao({ ficha, detalhe });
    const html = dom("anam_tipos", tela());
    fireEvent.click(botao("Salvar Alterações"));
    await espera(150);
    confere("anam|tipos", {
      html,
      edicao: api.anamneseApi.editPaciente.mock.calls,
    });
  });

  it("anamnese sem respostas salva so observacoes", async () => {
    await abrirEdicao({ detalhe: { ...DETALHE, respostas: [] } });
    fireEvent.click(botao("Salvar Alterações"));
    await espera(150);
    confere("anam|sem respostas", {
      edicao: api.anamneseApi.editPaciente.mock.calls,
      toasts: toasts(),
    });
  });

  it("erro de obrigatoria persiste ao cancelar e reabrir?", async () => {
    await abrirEdicao({
      detalhe: {
        ...DETALHE,
        respostas: [{ perguntaId: "q1", respostaTexto: "x" }],
      },
    });
    fireEvent.click(botao("Salvar Alterações"));
    await espera(100);
    fireEvent.click(screen.getAllByRole("button", { name: "Cancelar" })[0]);
    await espera(60);
    await act(async () => {
      filhos.anamneseDoc.at(-1).onModificar();
    });
    await espera(100);
    confere("anam|reabrir", {
      lugar: lugar(),
      html: dom("anam_reabrir", tela()),
      caixas: caixas().map((c) => c.value),
    });
  });

  it("editar, cancelar e reabrir volta aos valores do servidor", async () => {
    await abrirEdicao();
    fireEvent.change(caixas()[1], { target: { value: "mudei" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Cancelar" })[0]);
    await espera(60);
    await act(async () => {
      filhos.anamneseDoc.at(-1).onModificar();
    });
    await espera(100);
    confere("anam|reabrir limpo", {
      caixas: caixas().map((c) => c.value),
      chamadas: chamadasAnamnese(),
    });
  });

  it("voltar para a primeira anamnese nao busca de novo", async () => {
    prepararAnamnese();
    await abrir("/pacientes/p1/anamnese");
    await espera(120);
    fireEvent.change(document.querySelector("select"), {
      target: { value: "an2" },
    });
    await espera(120);
    fireEvent.change(document.querySelector("select"), {
      target: { value: "an1" },
    });
    await espera(120);
    confere("anam|ida e volta", {
      chamadas: chamadasAnamnese(),
      lugar: lugar(),
    });
  });

  it("salvar nao rebusca a lista nem o detalhe", async () => {
    await abrirEdicao();
    api.anamneseApi.listPaciente.mockClear();
    fireEvent.click(botao("Salvar Alterações"));
    await espera(150);
    confere("anam|salvar sem rebusca", {
      lista: api.anamneseApi.listPaciente.mock.calls.length,
      detalhe: api.anamneseApi.getPaciente.mock.calls.length,
      doc: filhos.anamneseDoc.at(-1)
        ? filhos.anamneseDoc.at(-1).preenchimentoId
        : null,
    });
  });

  it("perguntas de catalogo na edicao", async () => {
    const ficha = {
      id: "f3",
      itens: [
        {
          id: "a",
          ordem: 1,
          pergunta: {
            id: "c1",
            descricao: "Alergias",
            tipoResposta: "catalogo_reacao",
            categoriaNome: "Cat",
          },
        },
        {
          id: "b",
          ordem: 2,
          pergunta: {
            id: "c2",
            descricao: "Medicamentos",
            tipoResposta: "catalogo_medicamento",
            categoriaNome: "Cat",
          },
        },
      ],
    };
    const detalhe = {
      id: "an1",
      anamneseId: "f3",
      observacoes: "",
      respostas: [{ perguntaId: "c1", declarouAusencia: true }],
    };
    await abrirEdicao({ ficha, detalhe });
    await espera(100);
    const html = dom("anam_catalogo", tela());
    fireEvent.click(botao("Salvar Alterações"));
    await espera(150);
    confere("anam|catalogo", {
      html,
      edicao: api.anamneseApi.editPaciente.mock.calls,
      toasts: toasts(),
    });
  });

  it("ficha sem itens", async () => {
    await abrirEdicao({
      ficha: { id: "f1", itens: [] },
      detalhe: { ...DETALHE, respostas: [] },
    });
    const html = dom("anam_sem_itens", tela());
    fireEvent.click(botao("Salvar Alterações"));
    await espera(150);
    confere("anam|sem itens", {
      html,
      edicao: api.anamneseApi.editPaciente.mock.calls,
    });
  });

  it("prioridade e categorias variadas", async () => {
    const ficha = {
      id: "f4",
      itens: [
        {
          id: "a",
          ordem: 1,
          pergunta: {
            id: "p1",
            descricao: "A",
            tipoResposta: "texto",
            categoriaNome: "X",
            prioridade: "alerta",
          },
        },
        {
          id: "b",
          ordem: 2,
          pergunta: {
            id: "p2",
            descricao: "B",
            tipoResposta: "texto",
            categoriaNome: "X",
            prioridade: "CRITICA",
          },
        },
        {
          id: "c",
          ordem: 3,
          pergunta: {
            id: "p3",
            descricao: "C",
            tipoResposta: "texto",
            categoriaNome: "Y",
            prioridade: "ALERTA",
          },
        },
        {
          id: "d",
          ordem: 4,
          pergunta: {
            id: "p4",
            descricao: "D",
            tipoResposta: "texto",
            categoriaNome: "X",
          },
        },
      ],
    };
    await abrirEdicao({
      ficha,
      detalhe: { id: "an1", anamneseId: "f4", observacoes: "", respostas: [] },
    });
    confere("anam|prioridades", { html: dom("anam_prioridades", tela()) });
  });
});

const CHAMADAS = () => ({
  registrar: api.pacientesApi.registrarDownloadFicha.mock.calls,
  perfil: api.perfilClinicoApi.get.mock.calls,
  relatos: api.listarRelatosPorPaciente.mock.calls,
  anamneseLista: api.anamneseApi.listPaciente.mock.calls,
  anamneseDetalhe: api.anamneseApi.getPaciente.mock.calls,
  org: api.organizacaoApi.getMinhas.mock.calls,
  docs: api.pacientesApi.getDocumentosAssinados.mock.calls,
  planos: api.planejamentosApi.listarPorPaciente.mock.calls,
  galeria: api.pacientesGaleriaApi.list.mock.calls,
});

const PERFIL_RICO = {
  alergias: [
    { id: "a1", codigo: "al1", nome: "Penicilina", observacao: "grave" },
  ],
  alergiasPrincipioAtivo: [{ id: "a2", nome: "Dipirona" }],
  medicamentosEmUso: [
    { id: "m1", nome: "Losartana", dose: "50mg", frequencia: "1x" },
  ],
  antecedentes: [
    { id: "x1", codigo: "ant_has", nome: "Hipertensao" },
    { id: "x2", codigo: "ant_gestacao", nome: "Gestacao" },
    { id: "x3", codigo: "ant_amamentacao", nome: "Amamentacao" },
    { id: "x4", codigo: "ant_menopausa", nome: "Menopausa" },
    { id: "x5", codigo: "ant_cicatriz_queloide", nome: "Queloide" },
    { id: "x6", codigo: "ant_queloides", nome: "Hist queloides" },
    { id: "x7", codigo: "ant_etilismo", nome: "Etilismo" },
    { id: "x8", codigo: "ant_tabagismo", nome: "Tabagismo" },
  ],
};

const PROCS = [
  {
    id: "pf1",
    procedimentoNome: "Toxina",
    criadoEm: "2026-10-01T13:00:00Z",
    profissionalNome: "Dra Lua",
  },
  {
    id: "pf2",
    nome: "Preenchimento",
    criadoEm: "2026-10-05T13:00:00Z",
    profissionalNome: "Dr Sol",
  },
  { id: "pf3", procedimentoNome: "Peeling", criadoEm: "2026-09-20T09:00:00Z" },
  { id: "pf4", procedimentoNome: "Sem data" },
  { id: "pf5", criadoEm: "2026-08-01T09:00:00Z", profissionalNome: "Dra Lua" },
];

const RELATOS = [
  {
    id: "r1",
    procedimentoFeitoId: "pf1",
    reacoes: ["Hematoma", "Edema"],
    observacoes: "obs1",
  },
  { id: "r2", procedimentoFeitoId: "pf1", reacoes: [], observacoes: "obs2" },
  { id: "r3", procedimentoFeitoId: "pf2", reacoes: "Dor", observacoes: "" },
  { id: "r4", procedimentoFeitoId: "pf3", observacoes: "  so obs  " },
  { id: "r5", procedimentoFeitoId: "pfX", observacoes: "de outro" },
  { id: "r6", observacoes: "sem proc" },
  { id: "r7", procedimentoFeitoId: "pf5", reacoes: ["Eritema"] },
];

const DOCS = [
  {
    id: "d1",
    titulo: "Termo A",
    dataAssinatura: "2026-09-01T12:00:00Z",
    statusCodigo: "ASSINADO",
  },
  {
    id: "d2",
    titulo: "Termo B",
    dataAssinatura: "2026-09-02T12:00:00Z",
    recusadoEm: "2026-09-02T12:00:00Z",
  },
  { id: "d3", titulo: "Termo C", statusCodigo: "RECUSADO" },
  { id: "d4" },
  {
    id: "d5",
    titulo: "Termo E",
    dataAssinatura: "2026-09-04T12:00:00Z",
    statusCodigo: "PENDENTE",
  },
];

const PLANOS = [
  {
    id: "pl0",
    statusCodigo: "concluido",
    criadoEm: "2026-01-01T10:00:00Z",
    itens: [{ statusItem: "FINALIZADO" }],
  },
  {
    id: "pl1",
    statusCodigo: "ativo",
    criadoEm: "2026-08-01T10:00:00Z",
    itens: [
      { statusItem: "FINALIZADO" },
      { statusItem: "FINALIZADO" },
      { statusItem: "PLANEJADO" },
      { statusItem: "CANCELADO" },
    ],
  },
];

const GALERIA = [
  {
    id: "g1",
    url: "http://x/1.jpg",
    legenda: "[antes] foto 1",
    procedimentoFeitoId: "pf1",
    nomeProcedimento: "Toxina",
    dataReferencia: "2026-10-01",
  },
  {
    id: "g2",
    url: "http://x/2.jpg",
    legenda: "[depois] foto 2",
    procedimentoFeitoId: "pf1",
    nomeProcedimento: "Toxina",
    dataReferencia: "2026-10-01",
  },
  {
    id: "g3",
    url: "http://x/3.jpg",
    legenda: "[mapa] foto 3",
    procedimentoFeitoId: "pf1",
    nomeProcedimento: "Toxina",
    dataReferencia: "2026-10-01",
  },
  {
    id: "g4",
    url: "http://x/4.jpg",
    legenda: "sem tag",
    dataReferencia: "2026-09-10",
  },
  {
    id: "g5",
    url: "http://x/5.jpg",
    legenda: "[avaliacao] a",
    dataReferencia: "2026-09-10",
    nomeProcedimento: "Consulta X",
  },
  {
    id: "g6",
    url: "http://x/6.jpg",
    legenda: "[planejamento] b",
    dataReferencia: "2026-08-10",
    procedimentoNome: "Peeling",
  },
  {
    id: "g7",
    url: "http://x/7.jpg",
    tipoFotoCodigo: "pos_imediato",
    dataReferencia: "2026-08-10",
    procedimentoNome: "Peeling",
  },
  {
    id: "g8",
    url: "http://x/8.jpg",
    legenda: "[modelo] m",
    dataReferencia: "2026-07-10",
  },
  { id: "g9", legenda: "sem url", dataReferencia: "2026-07-10" },
];

const ORG_OK = [
  {
    id: "outra",
    responsavelTecnicoNome: "Outro",
    responsavelTecnicoRegistro: "X",
  },
  {
    id: "org-1",
    nome: "Clinica Sol",
    responsavelTecnicoNome: "Dr RT",
    responsavelTecnicoRegistro: "CRM 1",
  },
];

const ANAMNESES = [
  { id: "an1", dataHora: "2026-10-02T12:00:00Z" },
  { id: "an2", dataHora: "2026-10-05T15:30:00Z" },
  { id: "an3" },
];

function ricos() {
  api.perfilClinicoApi.get.mockResolvedValue(PERFIL_RICO);
  api.procedimentosApi.byPaciente.mockResolvedValue(PROCS);
  api.listarRelatosPorPaciente.mockResolvedValue(RELATOS);
  api.pacientesApi.getDocumentosAssinados.mockResolvedValue(DOCS);
  api.planejamentosApi.listarPorPaciente.mockResolvedValue(PLANOS);
  api.pacientesGaleriaApi.list.mockResolvedValue(GALERIA);
  api.organizacaoApi.getMinhas.mockResolvedValue(ORG_OK);
  api.anamneseApi.listPaciente.mockResolvedValue(ANAMNESES);
  api.anamneseApi.getPaciente.mockResolvedValue({
    id: "an2",
    dataHora: "2026-10-05T15:30:00Z",
    respostas: [],
  });
}

async function rodar(chave, { paciente = RICO, ajuste, perm } = {}) {
  toast.error.mockClear();
  toast.success.mockClear();
  toast.warning.mockClear();
  toast.info.mockClear();
  const arg = await gerarPdf(paciente, ajuste, perm);
  confere(`pdf|${chave}`, {
    payload: arg,
    chamadas: CHAMADAS(),
    toasts: {
      erro: toast.error.mock.calls,
      sucesso: toast.success.mock.calls,
      aviso: toast.warning.mock.calls,
      info: toast.info.mock.calls,
    },
    botao: screen.getByRole("button", { name: /Gerar PDF|Gerando/ })
      .textContent,
    pdfChamadas: pdf.chamadas.length,
  });
}

describe("PDF da ficha: montagem do pedido", () => {
  it("completo", () => rodar("completo", { ajuste: ricos }));
  it("tudo vazio", () => rodar("vazio"));
  it("so perfil", () =>
    rodar("so perfil", {
      ajuste: () => api.perfilClinicoApi.get.mockResolvedValue(PERFIL_RICO),
    }));
  it("sem permissao de prontuario", () =>
    rodar("sem prontuario", {
      ajuste: ricos,
      perm: { ...TUDO, canSeeProntuario: false },
    }));
  it("sem permissao de documentos", () =>
    rodar("sem documentos", {
      ajuste: ricos,
      perm: { ...TUDO, canSeeDocumentos: false },
    }));
  it("sem permissao de galeria", () =>
    rodar("sem galeria", {
      ajuste: ricos,
      perm: { ...TUDO, canSeeGaleria: false },
    }));
  it("sem nenhuma permissao", () =>
    rodar("sem permissoes", {
      ajuste: ricos,
      perm: {
        ...TUDO,
        canSeeProntuario: false,
        canSeeDocumentos: false,
        canSeeGaleria: false,
        canSeeOrcamentos: false,
        canStartAnamnese: false,
        canSeeRespostasAnamnese: false,
      },
    }));

  const FALHAS = {
    registrar: () =>
      api.pacientesApi.registrarDownloadFicha.mockRejectedValue(
        new Error("falha registrar"),
      ),
    perfil: () =>
      api.perfilClinicoApi.get.mockRejectedValue(new Error("falha perfil")),
    relatos: () =>
      api.listarRelatosPorPaciente.mockRejectedValue(
        new Error("falha relatos"),
      ),
    "anamnese lista": () =>
      api.anamneseApi.listPaciente.mockRejectedValue(new Error("falha lista")),
    "anamnese detalhe": () =>
      api.anamneseApi.getPaciente.mockRejectedValue(new Error("falha detalhe")),
    org: () =>
      api.organizacaoApi.getMinhas.mockRejectedValue(new Error("falha org")),
    docs: () =>
      api.pacientesApi.getDocumentosAssinados.mockRejectedValue(
        new Error("falha docs"),
      ),
    planos: () =>
      api.planejamentosApi.listarPorPaciente.mockRejectedValue(
        new Error("falha planos"),
      ),
    galeria: () =>
      api.pacientesGaleriaApi.list.mockRejectedValue(
        new Error("falha galeria"),
      ),
    "registrar sem mensagem": () =>
      api.pacientesApi.registrarDownloadFicha.mockRejectedValue({}),
    "registrar com status": () =>
      api.pacientesApi.registrarDownloadFicha.mockRejectedValue(
        Object.assign(new Error("proibido"), { status: 403 }),
      ),
    "perfil sem mensagem": () => api.perfilClinicoApi.get.mockRejectedValue({}),
    "perfil texto": () =>
      api.perfilClinicoApi.get.mockRejectedValue("so texto"),
  };
  it.each(Object.keys(FALHAS))("falha em %s", (nome) =>
    rodar(`falha ${nome}`, {
      ajuste: () => {
        ricos();
        FALHAS[nome]();
      },
    }),
  );

  const VARIA = {
    "org objeto": () =>
      api.organizacaoApi.getMinhas.mockResolvedValue({
        id: "org-1",
        responsavelTecnicoNome: "Dr Obj",
      }),
    "org content": () =>
      api.organizacaoApi.getMinhas.mockResolvedValue({ content: ORG_OK }),
    "org ausente": () =>
      api.organizacaoApi.getMinhas.mockResolvedValue([
        { id: "outra", responsavelTecnicoNome: "Outro" },
      ]),
    "org sem rt": () =>
      api.organizacaoApi.getMinhas.mockResolvedValue([
        { id: "org-1", nome: "Clinica Sol" },
      ]),
    "org rt so registro": () =>
      api.organizacaoApi.getMinhas.mockResolvedValue([
        { id: "org-1", responsavelTecnicoRegistro: "CRM 9" },
      ]),
    "planos content": () =>
      api.planejamentosApi.listarPorPaciente.mockResolvedValue({
        content: PLANOS,
      }),
    "plano sem itens": () =>
      api.planejamentosApi.listarPorPaciente.mockResolvedValue([
        { id: "p", statusCodigo: "ativo", criadoEm: "2026-08-01T10:00:00Z" },
      ]),
    "plano sem criado": () =>
      api.planejamentosApi.listarPorPaciente.mockResolvedValue([
        {
          id: "p",
          statusCodigo: "ativo",
          itens: [{ statusItem: "FINALIZADO" }],
        },
      ]),
    "plano todos feitos": () =>
      api.planejamentosApi.listarPorPaciente.mockResolvedValue([
        {
          id: "p",
          statusCodigo: "ativo",
          itens: [
            { statusItem: "FINALIZADO" },
            { statusItem: "FINALIZADO" },
            { statusItem: "FINALIZADO" },
          ],
        },
      ]),
    "plano um terco": () =>
      api.planejamentosApi.listarPorPaciente.mockResolvedValue([
        {
          id: "p",
          statusCodigo: "ativo",
          itens: [
            { statusItem: "FINALIZADO" },
            { statusItem: "X" },
            { statusItem: "X" },
          ],
        },
      ]),
    "plano dois terços": () =>
      api.planejamentosApi.listarPorPaciente.mockResolvedValue([
        {
          id: "p",
          statusCodigo: "ativo",
          itens: [
            { statusItem: "FINALIZADO" },
            { statusItem: "FINALIZADO" },
            { statusItem: "X" },
          ],
        },
      ]),
    "so plano concluido": () =>
      api.planejamentosApi.listarPorPaciente.mockResolvedValue([PLANOS[0]]),
    "dois planos ativos": () =>
      api.planejamentosApi.listarPorPaciente.mockResolvedValue([
        { ...PLANOS[1], id: "a", criadoEm: "2026-02-01T10:00:00Z", itens: [] },
        PLANOS[1],
      ]),
    "docs content": () =>
      api.pacientesApi.getDocumentosAssinados.mockResolvedValue({
        content: DOCS,
      }),
    "docs nao array": () =>
      api.pacientesApi.getDocumentosAssinados.mockResolvedValue({}),
    "docs nulo": () =>
      api.pacientesApi.getDocumentosAssinados.mockResolvedValue(null),
    "relatos nao array": () =>
      api.listarRelatosPorPaciente.mockResolvedValue({}),
    "relatos content": () =>
      api.listarRelatosPorPaciente.mockResolvedValue({ content: RELATOS }),
    "relatos so reacoes": () =>
      api.listarRelatosPorPaciente.mockResolvedValue([
        { procedimentoFeitoId: "pf1", reacoes: ["A", "B", "C"] },
      ]),
    "relatos so observacoes": () =>
      api.listarRelatosPorPaciente.mockResolvedValue([
        { procedimentoFeitoId: "pf1", observacoes: "x" },
        { procedimentoFeitoId: "pf1", observacoes: "y" },
      ]),
    "relatos reacoes e observacao": () =>
      api.listarRelatosPorPaciente.mockResolvedValue([
        { procedimentoFeitoId: "pf1", reacoes: ["A"], observacoes: "x" },
      ]),
    "relatos id numerico": () =>
      api.listarRelatosPorPaciente.mockResolvedValue([
        { procedimentoFeitoId: 1, observacoes: "num" },
      ]),
    "perfil nulo": () => api.perfilClinicoApi.get.mockResolvedValue(null),
    "perfil parcial": () =>
      api.perfilClinicoApi.get.mockResolvedValue({
        antecedentes: [{ codigo: "ant_etilismo", nome: "Etilismo" }],
      }),
    "perfil so gestacao": () =>
      api.perfilClinicoApi.get.mockResolvedValue({
        antecedentes: [
          { codigo: "ant_gestacao" },
          { codigo: "ant_gestacao", nome: "dup" },
        ],
      }),
    "perfil etilismo duplicado": () =>
      api.perfilClinicoApi.get.mockResolvedValue({
        antecedentes: [
          { codigo: "ant_etilismo", nome: "A" },
          { codigo: "ant_etilismo", nome: "B" },
        ],
      }),
    "perfil etilismo sem nome": () =>
      api.perfilClinicoApi.get.mockResolvedValue({
        antecedentes: [{ codigo: "ant_etilismo" }],
      }),
    "anamnese vazia": () => api.anamneseApi.listPaciente.mockResolvedValue([]),
    "anamnese sem data": () =>
      api.anamneseApi.listPaciente.mockResolvedValue([{ id: "an3" }]),
    "anamnese detalhe sem data": () =>
      api.anamneseApi.getPaciente.mockResolvedValue({ id: "an2" }),
    "anamnese detalhe nulo": () =>
      api.anamneseApi.getPaciente.mockResolvedValue(null),
    "anamnese nao lista": () =>
      api.anamneseApi.listPaciente.mockResolvedValue({}),
    "procs vazio": () => api.procedimentosApi.byPaciente.mockResolvedValue([]),
    "procs 20": () =>
      api.procedimentosApi.byPaciente.mockResolvedValue(
        Array.from({ length: 20 }, (_, i) => ({
          id: `q${i}`,
          procedimentoNome: `Proc ${i}`,
          criadoEm: `2026-09-${String(i + 1).padStart(2, "0")}T10:00:00Z`,
        })),
      ),
    "galeria tipo foto": () =>
      api.pacientesGaleriaApi.list.mockResolvedValue([
        {
          id: "t1",
          url: "u",
          tipoFotoCodigo: "ANTES",
          dataReferencia: "2026-10-01",
        },
        {
          id: "t2",
          url: "u",
          tipoFotoCodigo: "DEPOIS",
          dataReferencia: "2026-10-02",
        },
        {
          id: "t3",
          url: "u",
          tipoFotoCodigo: "POS_IMEDIATO",
          legenda: "[depois] x",
          dataReferencia: "2026-10-03",
        },
        {
          id: "t4",
          url: "u",
          tipoFotoCodigo: "CUSTOM_ALGO",
          dataReferencia: "2026-10-04",
        },
        {
          id: "t5",
          url: "u",
          tipoFotoCodigo: "ANTES",
          legenda: "[antes] y",
          dataReferencia: "2026-10-05",
        },
        {
          id: "t6",
          url: "u",
          tipoFotoCodigo: "MAPA",
          dataReferencia: "2026-10-06",
        },
        {
          id: "t7",
          url: "u",
          tipoFotoCodigo: "pos_imediato",
          dataReferencia: "2026-10-07",
        },
        {
          id: "t8",
          url: "u",
          tipoFotoCodigo: "AVALIACAO",
          dataReferencia: "2026-10-08",
        },
        {
          id: "t9",
          url: "u",
          tipoFotoCodigo: "OUTRO",
          dataReferencia: "2026-10-09",
        },
        {
          id: "t10",
          url: "u",
          tipoFotoCodigo: "PLANEJAMENTO",
          dataReferencia: "2026-10-10",
        },
        {
          id: "t11",
          url: "u",
          tipoFotoCodigo: "MODELO",
          dataReferencia: "2026-10-11",
        },
      ]),
    "relatos id numerico casado": () => {
      api.procedimentosApi.byPaciente.mockResolvedValue([
        { id: 7, procedimentoNome: "Num", criadoEm: "2026-10-01T10:00:00Z" },
      ]);
      api.listarRelatosPorPaciente.mockResolvedValue([
        { procedimentoFeitoId: "7", observacoes: "casou" },
      ]);
    },
    "relatos id numerico dos dois": () => {
      api.procedimentosApi.byPaciente.mockResolvedValue([
        { id: 7, procedimentoNome: "Num", criadoEm: "2026-10-01T10:00:00Z" },
      ]);
      api.listarRelatosPorPaciente.mockResolvedValue([
        { procedimentoFeitoId: 7, observacoes: "casou" },
      ]);
    },
    "relatos espacos": () =>
      api.listarRelatosPorPaciente.mockResolvedValue([
        {
          procedimentoFeitoId: "pf1",
          reacoes: ["  ", "A "],
          observacoes: "  ",
        },
        { procedimentoFeitoId: "pf1", reacoes: "  ", observacoes: " z " },
      ]),
    "procs nome vazio": () =>
      api.procedimentosApi.byPaciente.mockResolvedValue([
        {
          id: "n1",
          procedimentoNome: "",
          nome: "Nome B",
          criadoEm: "2026-10-01T10:00:00Z",
        },
        { id: "n2", procedimentoNome: " ", criadoEm: "2026-10-02T10:00:00Z" },
      ]),
    "procs profissional vazio": () =>
      api.procedimentosApi.byPaciente.mockResolvedValue([
        {
          id: "n1",
          procedimentoNome: "A",
          profissionalNome: "",
          criadoEm: "2026-10-01T10:00:00Z",
        },
      ]),
    "relatos reacao so espaco": () =>
      api.listarRelatosPorPaciente.mockResolvedValue([
        { procedimentoFeitoId: "pf1", reacoes: ["  "], observacoes: "o" },
      ]),
    "docs recusado e assinado": () =>
      api.pacientesApi.getDocumentosAssinados.mockResolvedValue([
        {
          statusCodigo: "RECUSADO",
          recusadoEm: "2026-09-01T10:00:00Z",
          dataAssinatura: "2026-09-01T10:00:00Z",
          titulo: "R",
        },
        {
          statusCodigo: "assinado",
          titulo: "S",
          dataAssinatura: "2026-09-02T10:00:00Z",
        },
      ]),
    "galeria vazia": () => api.pacientesGaleriaApi.list.mockResolvedValue([]),
    "galeria content": () =>
      api.pacientesGaleriaApi.list.mockResolvedValue({ fotos: GALERIA }),
    "galeria 12 fotos": () =>
      api.pacientesGaleriaApi.list.mockResolvedValue(
        Array.from({ length: 12 }, (_, i) => ({
          id: `f${i}`,
          url: `http://x/${i}.jpg`,
          legenda: i % 2 ? "[antes] a" : "[depois] d",
          dataReferencia: "2026-10-01",
          procedimentoFeitoId: "pf1",
          nomeProcedimento: "Toxina",
        })),
      ),
    "galeria sem data": () =>
      api.pacientesGaleriaApi.list.mockResolvedValue([
        { id: "z", url: "http://x/z.jpg", legenda: "[antes] sem" },
      ]),
    "galeria duas sessoes mesmo dia": () =>
      api.pacientesGaleriaApi.list.mockResolvedValue([
        {
          id: "a",
          url: "u1",
          legenda: "[antes] a",
          dataReferencia: "2026-10-01",
          procedimentoFeitoId: "pf1",
          nomeProcedimento: "Toxina",
        },
        {
          id: "b",
          url: "u2",
          legenda: "[antes] b",
          dataReferencia: "2026-10-01",
          procedimentoFeitoId: "pf2",
          nomeProcedimento: "Fio",
        },
      ]),
  };
  it.each(Object.keys(VARIA))("variacao %s", (nome) =>
    rodar(`var ${nome}`, {
      ajuste: () => {
        ricos();
        VARIA[nome]();
      },
    }),
  );

  it("paciente com proximo retorno e ultima visita", () =>
    rodar("agenda", {
      paciente: {
        ...RICO,
        ultimaVinda: "2026-10-20T10:00:00Z",
        proximoAgendamento: "2026-12-01",
      },
      ajuste: ricos,
    }));
  it("dados da clinica vindos da tela", () =>
    rodar("clinica", {
      ajuste: () => {
        ricos();
        ctx.clinicaInfo = {
          nome: "Clinica Sol",
          endereco: "Rua A, 1",
          telefone: "1133",
          cnpj: "00.000.000/0001-00",
          email: "x@y",
          responsavelTecnicoNome: "Fulano",
          logo: "l",
        };
      },
    }));
  it("dados da clinica parciais", () =>
    rodar("clinica parcial", {
      ajuste: () => {
        ricos();
        ctx.clinicaInfo = { nome: "So nome" };
      },
    }));
  it("dados da clinica vazios", () =>
    rodar("clinica vazia", {
      ajuste: () => {
        ricos();
        ctx.clinicaInfo = {};
      },
    }));
  it("dados da clinica nulos", () =>
    rodar("clinica nula", {
      ajuste: () => {
        ricos();
        ctx.clinicaInfo = null;
      },
    }));
  it("perfil da tela nao muda o pedido", () =>
    rodar("perfil info", {
      ajuste: () => {
        ricos();
        ctx.perfilInfo = { nome: "Dra", registro: "1", cpf: "2" };
      },
    }));
  it("paciente inativo", () =>
    rodar("inativo", {
      paciente: { ...RICO, status: "inativo" },
      ajuste: ricos,
    }));
  it("paciente sem criacao", () =>
    rodar("sem criacao", {
      paciente: { ...RICO, createdAt: undefined },
      ajuste: ricos,
    }));
  it("paciente sem cpf nem nome", () =>
    rodar("sem cpf", {
      paciente: { ...RICO, cpf: "", nome: "" },
      ajuste: ricos,
    }));

  it("botao fica ocupado e um segundo clique nao repete", async () => {
    ricos();
    let solta;
    api.pacientesApi.registrarDownloadFicha.mockImplementation(
      () =>
        new Promise((r) => {
          solta = r;
        }),
    );
    ctx.paciente = { id: "p1", nome: "Ana Souza", ...RICO };
    await abrir();
    const b = botao("Gerar PDF");
    fireEvent.click(b);
    await espera(30);
    const durante = {
      texto: screen.getByRole("button", { name: /Gerando/ }).textContent,
      ocupado: screen
        .getByRole("button", { name: /Gerando/ })
        .getAttribute("aria-busy"),
      desabilitado: screen.getByRole("button", { name: /Gerando/ }).disabled,
    };
    fireEvent.click(screen.getByRole("button", { name: /Gerando/ }));
    await espera(30);
    solta({});
    await espera(100);
    confere("pdf|ocupado", {
      durante,
      registrar: api.pacientesApi.registrarDownloadFicha.mock.calls.length,
      pdf: pdf.chamadas.length,
      depois: screen.getByRole("button", { name: /Gerar PDF|Gerando/ })
        .textContent,
      depoisOcupado: screen
        .getByRole("button", { name: /Gerar PDF|Gerando/ })
        .getAttribute("aria-busy"),
    });
  });

  it("clicar de novo depois de terminar gera outro", async () => {
    ricos();
    ctx.paciente = { id: "p1", nome: "Ana Souza", ...RICO };
    await abrir();
    fireEvent.click(botao("Gerar PDF"));
    await espera(100);
    fireEvent.click(botao("Gerar PDF"));
    await espera(100);
    confere("pdf|duas vezes", {
      pdf: pdf.chamadas.length,
      registrar: api.pacientesApi.registrarDownloadFicha.mock.calls.length,
    });
  });
});

const lateral = () =>
  [...document.querySelectorAll("div")].find(
    (d) => /lg:col-span-1/.test(d.className) && /lg:sticky/.test(d.className),
  );
const NOTAS_LAT = [
  {
    id: "n1",
    conteudo: "Primeira nota",
    autorNome: "Dra Lua",
    criadoEm: "2026-10-01T13:00:00Z",
  },
  { id: "n2", conteudo: "Segunda nota", criadoEm: "2026-10-02T13:00:00Z" },
  { id: "n3", conteudo: "Terceira", autorNome: "", criadoEm: "" },
];
const ALERTAS_LAT = {
  alertasPerfil: [{ titulo: "Alergia", valor: "Penicilina", chave: "a1" }],
  alertasAnamnese: [{ titulo: "Gestante", valor: "Sim", chave: "b1" }],
  alertasAlergia: [{ titulo: "Latex", valor: "Grave", chave: "c1" }],
  resumo: { total: 2 },
  isLoading: false,
};

async function abrirLateral({
  notas = [],
  manuais = [],
  clinicos,
  paciente,
  perm = TUDO,
  caminho = "/pacientes/p1",
} = {}) {
  api.notasApi.list.mockResolvedValue(notas);
  api.pacienteAlertasManuaisApi.list.mockResolvedValue(manuais);
  if (clinicos) alertas.atual = clinicos;
  if (paciente) ctx.paciente = { id: "p1", nome: "Ana Souza", ...paciente };
  await abrir(caminho, { perm });
  await espera(120);
}

describe("lateral: avisos, notas e alertas", () => {
  it("lateral vazia", async () => {
    await abrirLateral();
    confere("lat|vazia", { html: dom("lat_vazia", lateral()) });
  });

  it("notas do servidor e locais", async () => {
    await abrirLateral({
      notas: NOTAS_LAT,
      paciente: {
        notas: [
          { texto: "Local 1", autor: "Eu", data: "01/01/2026" },
          { texto: "Local 2" },
        ],
      },
    });
    confere("lat|notas", { html: dom("lat_notas", lateral()) });
  });

  it("nota rapida: digitar habilita e limpa ao salvar", async () => {
    await abrirLateral();
    const area = screen.getByPlaceholderText(/nota/i);
    const antes = screen.getByRole("button", {
      name: /Adicionar nota/,
    }).disabled;
    fireEvent.change(area, { target: { value: "  texto da nota  " } });
    await espera(30);
    const depois = screen.getByRole("button", {
      name: /Adicionar nota/,
    }).disabled;
    fireEvent.click(screen.getByRole("button", { name: /Adicionar nota/ }));
    await espera(100);
    confere("lat|nota rapida", {
      antes,
      depois,
      criada: api.notasApi.create.mock.calls,
      campo: area.value,
      html: dom("lat_nota_rapida", lateral()),
    });
  });

  it("nota rapida so com espacos nao salva", async () => {
    await abrirLateral();
    const area = screen.getByPlaceholderText(/nota/i);
    fireEvent.change(area, { target: { value: "   " } });
    await espera(30);
    confere("lat|nota espacos", {
      desabilitado: screen.getByRole("button", { name: /Adicionar nota/ })
        .disabled,
      chamadas: api.notasApi.create.mock.calls.length,
    });
  });

  it("nota rapida sem paciente no servidor fica local", async () => {
    await abrirLateral({ paciente: { id: undefined } });
    const area = screen.getByPlaceholderText(/nota/i);
    fireEvent.change(area, { target: { value: "so local" } });
    await espera(30);
    fireEvent.click(screen.getByRole("button", { name: /Adicionar nota/ }));
    await espera(100);
    confere("lat|nota local", {
      mesclagens: cb.merge.mock.calls.length,
      criadas: api.notasApi.create.mock.calls.length,
      campo: area.value,
    });
  });

  it("excluir nota do servidor", async () => {
    await abrirLateral({ notas: NOTAS_LAT });
    const botoes = screen.getAllByRole("button", { name: "Excluir nota" });
    fireEvent.click(botoes[0]);
    await espera(100);
    confere("lat|excluir nota", {
      quantos: botoes.length,
      removidas: api.notasApi.remove.mock.calls,
      listas: api.notasApi.list.mock.calls.length,
    });
  });

  it("falha ao excluir nota", async () => {
    await abrirLateral({ notas: NOTAS_LAT });
    api.notasApi.remove.mockRejectedValue(new Error("falha excluir"));
    fireEvent.click(screen.getAllByRole("button", { name: "Excluir nota" })[0]);
    await espera(100);
    confere("lat|excluir falha", { toasts: toast.error.mock.calls });
  });

  it("sem permissao de criar nota", async () => {
    await abrirLateral({ perm: { ...TUDO, canCreateNotaPaciente: false } });
    confere("lat|sem nota", { html: dom("lat_sem_nota", lateral()) });
  });

  it("alertas manuais listados", async () => {
    await abrirLateral({
      manuais: [
        { id: "m1", titulo: "Alergia X", descricao: "Detalhe 1" },
        { id: "m2", descricao: "Sem titulo" },
      ],
    });
    confere("lat|manuais", { html: dom("lat_manuais", lateral()) });
  });

  it("alertas manuais carregando", async () => {
    api.pacienteAlertasManuaisApi.list.mockImplementation(
      () => new Promise(() => {}),
    );
    await abrir("/pacientes/p1");
    await espera(80);
    confere("lat|manuais carregando", {
      html: dom("lat_manuais_carregando", lateral()),
    });
  });

  it("alertas manuais com erro 404 e 500", async () => {
    api.pacienteAlertasManuaisApi.list.mockRejectedValue(
      Object.assign(new Error("nao achou"), { status: 404 }),
    );
    await abrir("/pacientes/p1");
    await espera(80);
    const quatroZeroQuatro = {
      toasts: toast.error.mock.calls.length,
      html: dom("lat_manuais_404", lateral()),
    };
    confere("lat|manuais 404", quatroZeroQuatro);
  });

  it("alertas manuais com erro 500", async () => {
    api.pacienteAlertasManuaisApi.list.mockRejectedValue(
      Object.assign(new Error("quebrou"), { status: 500 }),
    );
    await abrir("/pacientes/p1");
    await espera(80);
    confere("lat|manuais 500", {
      toasts: toast.error.mock.calls,
      html: dom("lat_manuais_500", lateral()),
    });
  });

  it("alertas manuais sem paciente no servidor", async () => {
    await abrirLateral({ paciente: { id: undefined } });
    confere("lat|manuais sem id", {
      html: dom("lat_manuais_sem_id", lateral()),
    });
  });

  it("alertas clinicos aparecem na lateral e no modal", async () => {
    await abrirLateral({
      clinicos: ALERTAS_LAT,
      manuais: [{ id: "m1", titulo: "Manual", descricao: "Desc" }],
    });
    const lat = dom("lat_clinicos", lateral());
    fireEvent.click(screen.getByRole("button", { name: "Ver todos" }));
    await espera(60);
    const dialogo = screen.getByRole("dialog");
    confere("lat|clinicos", {
      lat,
      modal: dom("lat_clinicos_modal", dialogo),
      mesclagem: cb.merge.mock.calls.length,
    });
  });

  it("modal de alertas: fechar pelo X, pelo fundo e pelo botao", async () => {
    await abrirLateral({ clinicos: ALERTAS_LAT });
    const saida = [];
    for (const como of ["x", "fundo", "botao"]) {
      fireEvent.click(screen.getByRole("button", { name: "Ver todos" }));
      await espera(40);
      const d = screen.getByRole("dialog");
      saida.push({ como, antes: dom(`lat_modal_${como}`, d) });
      if (como === "x")
        fireEvent.click(
          within(d).getAllByRole("button", { name: "Fechar" })[0],
        );
      if (como === "fundo")
        fireEvent.click(
          d.parentElement.firstElementChild === d
            ? d.parentElement
            : d.parentElement.firstElementChild,
        );
      if (como === "botao")
        fireEvent.click(
          within(d).getAllByRole("button", { name: "Fechar" }).at(-1),
        );
      await espera(40);
      saida[saida.length - 1].aberto = screen.queryByRole("dialog") !== null;
      if (screen.queryByRole("dialog"))
        fireEvent.click(
          within(screen.getByRole("dialog"))
            .getAllByRole("button", { name: "Fechar" })
            .at(-1),
        );
      await espera(40);
    }
    confere("lat|modal fechar", saida);
  });

  it("modal de alertas sem nenhum alerta", async () => {
    // sem anamnese vigente o cartão mostra "Solicitar anamnese" e não tem "Ver todos"; com vigente vazia, tem
    await abrirLateral({
      clinicos: {
        alertasPerfil: [],
        alertasAnamnese: [],
        alertasAlergia: [],
        resumo: null,
        temAnamneseVigente: true,
        isLoading: false,
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ver todos" }));
    await espera(40);
    confere("lat|modal vazio", {
      html: dom("lat_modal_vazio", screen.getByRole("dialog")),
    });
  });

  it("clicar em gerenciar alertas rola ate o cartao", async () => {
    await abrirLateral({ clinicos: ALERTAS_LAT });
    const rolou = [];
    Element.prototype.scrollIntoView = function (...a) {
      rolou.push(a);
    };
    const gerenciar = screen
      .queryAllByRole("button")
      .find(
        (b) =>
          /alerta/i.test(b.textContent) &&
          /gerenciar|ver|abrir/i.test(
            b.textContent + (b.getAttribute("aria-label") || ""),
          ),
      );
    if (gerenciar) fireEvent.click(gerenciar);
    confere("lat|gerenciar", {
      achou: Boolean(gerenciar),
      texto: gerenciar?.textContent,
      rolou,
    });
  });

  it("aviso de aniversario na lateral", async () => {
    await abrirLateral({ paciente: { dataNascimento: "1990-11-07" } });
    confere("lat|aniversario hoje", {
      html: dom("lat_aniversario_hoje", lateral()),
    });
  });

  it("aniversario amanha e em dias", async () => {
    const saida = {};
    for (const [nome, data] of [
      ["amanha", "1990-11-08"],
      ["dias", "1990-11-20"],
      ["passado", "1990-01-02"],
    ]) {
      cleanup();
      ctx.paciente = { id: "p1", nome: "Ana Souza", dataNascimento: data };
      papel.atual = TUDO;
      await abrir("/pacientes/p1");
      await espera(60);
      saida[nome] = lateral().textContent.match(
        /Anivers[^.]*|Cadastre[^.]*/,
      )?.[0];
    }
    confere("lat|aniversarios", saida);
  });

  it("alertas clinicos carregando", async () => {
    await abrirLateral({ clinicos: { ...ALERTAS_LAT, isLoading: true } });
    confere("lat|clinicos carregando", {
      html: dom("lat_clinicos_carregando", lateral()),
    });
  });

  it("so alertas de alergia", async () => {
    await abrirLateral({
      clinicos: {
        alertasPerfil: [],
        alertasAnamnese: [],
        alertasAlergia: [
          { titulo: "Latex", valor: "Grave", nome: "Latex" },
          { nome: "Dipirona" },
        ],
        resumo: null,
        isLoading: false,
      },
    });
    confere("lat|so alergia", { html: dom("lat_so_alergia", lateral()) });
  });

  it("alertas so de perfil e so de anamnese", async () => {
    await abrirLateral({
      clinicos: {
        alertasPerfil: [{ titulo: "A", valor: "B" }],
        alertasAnamnese: [],
        alertasAlergia: [],
        resumo: null,
        isLoading: false,
      },
    });
    const perfil = dom("lat_so_perfil", lateral());
    cleanup();
    alertas.atual = {
      alertasPerfil: [],
      alertasAnamnese: [{ titulo: "C", valor: "D" }],
      alertasAlergia: [],
      resumo: null,
      isLoading: false,
    };
    await abrir("/pacientes/p1");
    await espera(60);
    confere("lat|perfil e anamnese", {
      perfil,
      anamnese: dom("lat_so_anamnese", lateral()),
    });
  });

  it("mescla os alertas no paciente", async () => {
    await abrirLateral({ clinicos: ALERTAS_LAT });
    const f = cb.merge.mock.calls.map(([id, fn]) => [id, fn({ nome: "x" })]);
    confere("lat|mescla alertas", f);
  });

  it("papel sem edicao: botoes dos alertas manuais", async () => {
    await abrirLateral({
      manuais: [{ id: "m1", titulo: "Manual", descricao: "Desc" }],
      perm: { ...TUDO, canEditPacientes: false },
    });
    confere("lat|manuais sem edicao", {
      html: dom("lat_manuais_sem_edicao", lateral()),
    });
  });

  it("papel sem nada: lateral", async () => {
    await abrirLateral({
      manuais: [{ id: "m1", titulo: "Manual", descricao: "Desc" }],
      notas: NOTAS_LAT,
      perm: {
        ...TUDO,
        canEditPacientes: false,
        canCreateNotaPaciente: false,
        canSeeProntuario: false,
        canInativarPacientes: false,
      },
    });
    confere("lat|papel minimo", {
      html: dom("lat_papel_minimo", lateral()),
      caminho: ctx.roteador.state.location.pathname,
    });
  });
});

const RICO = {
  cpf: "12345678901",
  rg: "1234567",
  sexo: "F",
  dataNascimento: "1990-05-10",
  indicacao: "Instagram",
  estadoCivil: "Casada",
  profissaoNome: "Advogada",
  instagram: "@ana",
  tiktok: "@anat",
  telefone: "(11) 99999-0000",
  email: "ana@x.com",
  cep: "01310100",
  enderecoRua: "Rua A",
  enderecoNumero: "10",
  enderecoComplemento: "ap 2",
  enderecoBairro: "Centro",
  enderecoCidade: "Sao Paulo",
  enderecoEstado: "SP",
  endereco: "legado",
  createdAt: "2026-01-02T10:00:00Z",
  status: "ativo",
  idade: 36,
};

const CASOS_CTX = {
  rico: RICO,
  vazio: {},
  "sexo M": { sexo: "M" },
  "sexo Masculino": { sexo: "Masculino" },
  "sexo FEMININO": { sexo: "FEMININO" },
  "sexo outro": { sexo: "Outro" },
  "sexo sem": { sexo: "" },
  "so rua": { enderecoRua: "Rua B" },
  "rua e numero": { enderecoRua: "Rua B", enderecoNumero: "5" },
  "numero e complemento": { enderecoNumero: "5", enderecoComplemento: "c" },
  "so bairro": { enderecoBairro: "Bairro" },
  "so cidade": { enderecoCidade: "Cidade" },
  "so estado": { enderecoEstado: "RJ" },
  "so cep": { cep: "12345678" },
  "cep formatado": { cep: "12345-678" },
  "cidade e estado": { enderecoCidade: "Cidade", enderecoEstado: "RJ" },
  "rua cidade cep": { enderecoRua: "R", enderecoCidade: "C", cep: "12345678" },
  "so endereco legado": { endereco: "Av Antiga 1" },
  "endereco legado e rua": { endereco: "Av Antiga 1", enderecoRua: "Rua Nova" },
  "cpf formatado": { cpf: "123.456.789-01" },
  "cpf curto": { cpf: "123" },
  "rg 9 digitos": { rg: "123456789" },
  "rg letras": { rg: "MG-12.345.678" },
  "idade string": { idade: "40", dataNascimento: "1980-01-01" },
  "idade 1": { dataNascimento: "2025-10-01", idade: 1 },
  "idade zero": { dataNascimento: "2026-10-20" },
  "so nascimento": { dataNascimento: "1980-12-31" },
  "nascimento invalido": { dataNascimento: "xx" },
  "menor com pais": {
    dataNascimento: "2018-03-04",
    nomePai: "Pai X",
    nomeMae: "Mae Y",
  },
  "menor so mae": { dataNascimento: "2018-03-04", nomeMae: "Mae Y" },
  "menor so pai": { dataNascimento: "2018-03-04", nomePai: "Pai X" },
  "menor com responsavel": {
    dataNascimento: "2018-03-04",
    responsavelLegal: "Resp Z",
    responsavelLegalNome: "Resp Z2",
    responsavelNome: "Resp Z3",
    nomeResponsavel: "Resp Z4",
    nomeMae: "Mae Y",
  },
  "menor idade explicita": { idade: 12, nomeMae: "Mae Y", nomePai: "Pai X" },
  "maior com pais": {
    dataNascimento: "1980-03-04",
    nomePai: "Pai X",
    nomeMae: "Mae Y",
    responsavelLegal: "Resp Z",
  },
  dezessete: { dataNascimento: "2009-06-01", nomeMae: "Mae Y" },
  dezoito: { dataNascimento: "2008-06-01", nomeMae: "Mae Y" },
  "telefone sem mascara": { telefone: "11988887777" },
  celular: { celular: "11977776666" },
  "profissao id": { profissaoId: 3, profissao: "Medica" },
  "estado civil id": { estadoCivilId: 2, estadoCivilNome: "Solteira" },
  "instagram sem arroba": { instagram: "ana", tiktok: "anat" },
  inativo: { status: "inativo" },
  "status outro": { status: "suspenso" },
  "sem criado": { createdAt: "" },
  "nome social": { nomeSocial: "Aninha", nome: "Ana Souza" },
  "nome vazio": { nome: "" },
  "nome com espacos": { nome: "  Ana  " },
  "nome indefinido": { nome: undefined },
  "indicacao vazia": { indicacao: "" },
  "campos vazios": {
    instagram: "",
    tiktok: "",
    email: "",
    telefone: "",
    estadoCivil: "",
    profissaoNome: "",
    cpf: "",
    rg: "",
  },
  "campos so espacos": {
    instagram: "  ",
    email: " ",
    telefone: " ",
    indicacao: " ",
    estadoCivil: " ",
    profissaoNome: " ",
  },
  "idade vazia": { idade: "", dataNascimento: "1990-05-10" },
  "idade zero numero": { idade: 0, dataNascimento: "1990-05-10" },
  "idade nula": { idade: null, dataNascimento: "1990-05-10" },
  "idade texto": { idade: "abc", dataNascimento: "1990-05-10" },
  "sexo N": { sexo: "N" },
  "sexo minusculo": { sexo: "masculino" },
  "sexo f minusculo": { sexo: "f" },
  "so complemento": { enderecoComplemento: "sala 3" },
  "rua e complemento": { enderecoRua: "Rua C", enderecoComplemento: "sala 3" },
  "rua numero complemento bairro": {
    enderecoRua: "Rua C",
    enderecoNumero: "9",
    enderecoComplemento: "sl",
    enderecoBairro: "Vila",
  },
  "bairro e cidade": { enderecoBairro: "Vila", enderecoCidade: "Rio" },
  "bairro cidade estado": {
    enderecoBairro: "Vila",
    enderecoCidade: "Rio",
    enderecoEstado: "RJ",
  },
  "bairro e cep": { enderecoBairro: "Vila", cep: "99999999" },
  "enderecos com espacos": {
    enderecoRua: "  Rua D ",
    enderecoNumero: " 7 ",
    enderecoComplemento: " c ",
    enderecoBairro: " Vila ",
    enderecoCidade: " Rio ",
    enderecoEstado: " RJ ",
    cep: " 11111111 ",
  },
  "menor sem pais": { dataNascimento: "2018-03-04" },
  "menor pais espacos": {
    dataNascimento: "2018-03-04",
    nomeMae: "  ",
    nomePai: " Pai X ",
  },
  "recem nascido com mae": { dataNascimento: "2026-10-20", nomeMae: "Mae Y" },
  "idade zero explicita com mae": { idade: 0, nomeMae: "Mae Y" },
  "idade texto menor": {
    idade: "abc",
    dataNascimento: "2018-03-04",
    nomeMae: "Mae Y",
  },
  "idade string menor": { idade: "9", nomeMae: "Mae Y" },
  "nascimento invalido com mae": { dataNascimento: "xx", nomeMae: "Mae Y" },
  "nascimento sem zero": { dataNascimento: "1990-5-1" },
  "nascimento com hora": { dataNascimento: "1990-05-10T00:00:00" },
  "rg curto": { rg: "12" },
  "rg numero": { rg: 1234567 },
  "cpf numero": { cpf: 12345678901 },
  "cpf com letras": { cpf: "abc123" },
  "campos nulos": {
    indicacao: null,
    instagram: null,
    tiktok: null,
    email: null,
    telefone: null,
    estadoCivil: null,
    profissaoNome: null,
    cpf: null,
    rg: null,
    sexo: null,
    dataNascimento: null,
    nome: null,
  },
  "enderecos vazios": {
    enderecoRua: "",
    enderecoNumero: "",
    enderecoComplemento: "",
    enderecoBairro: "",
    enderecoCidade: "",
    enderecoEstado: "",
    cep: "",
    endereco: "",
  },
  "enderecos nulos": {
    enderecoRua: null,
    enderecoNumero: null,
    enderecoComplemento: null,
    enderecoBairro: null,
    enderecoCidade: null,
    enderecoEstado: null,
    cep: null,
  },
  "numero zero": { enderecoNumero: 0, enderecoRua: "R" },
  "idade vazia com mae": { idade: "", nomeMae: "Mae Y" },
  "prontuario numero": { numeroProntuario: 77, cpf: "12345678901" },
};

describe("PDF da ficha: contexto do paciente", () => {
  it.each(Object.keys(CASOS_CTX))("%s", async (nome) => {
    const arg = await gerarPdf(CASOS_CTX[nome]);
    expect(arg).not.toBeNull();
    confere(`ctx|${nome}`, {
      pacienteCtx: arg.pacienteCtx,
      numeroProntuario: arg.numeroProntuario,
      statusLabel: arg.statusLabel,
      dataCadastroDisplay: arg.dataCadastroDisplay,
    });
  });
});

const PERGUNTAS = [
  "Qual sua queixa estética principal?",
  "Qual resultado você espera alcançar?",
  "Qual sua relação com tabaco?",
  "Frequência de exposição solar sem proteção?",
  "Pratica atividade física regularmente?",
  "Já realizou procedimentos estéticos antes? Quais?",
];

const CASOS_RESPOSTAS = {
  "todas por texto": PERGUNTAS.map((p, i) => ({
    perguntaDescricao: p,
    respostaTexto: `T${i}`,
  })),
  "todas por opcao": PERGUNTAS.map((p, i) => ({
    perguntaDescricao: p,
    opcaoSelecionada: `O${i}`,
  })),
  "todas por booleano": PERGUNTAS.map((p, i) => ({
    perguntaDescricao: p,
    respostaBoolean: i % 2 === 0,
  })),
  "opcao objeto": [
    { perguntaDescricao: PERGUNTAS[0], opcaoSelecionada: { nome: "x" } },
  ],
  "opcao lista": [
    { perguntaDescricao: PERGUNTAS[0], opcaoSelecionada: ["a", "b"] },
  ],
  "booleanos estranhos": [
    { perguntaDescricao: PERGUNTAS[0], respostaBoolean: "false" },
    { perguntaDescricao: PERGUNTAS[1], respostaBoolean: 0 },
    { perguntaDescricao: PERGUNTAS[2], respostaBoolean: "" },
    { perguntaDescricao: PERGUNTAS[3], respostaBoolean: 1 },
  ],
  prioridade: [
    {
      perguntaDescricao: PERGUNTAS[0],
      opcaoSelecionada: "OPC",
      respostaTexto: "TXT",
      respostaBoolean: true,
    },
    {
      perguntaDescricao: PERGUNTAS[1],
      opcaoSelecionada: "  ",
      respostaTexto: "TXT",
      respostaBoolean: true,
    },
    {
      perguntaDescricao: PERGUNTAS[2],
      opcaoSelecionada: "",
      respostaTexto: " ",
      respostaBoolean: false,
    },
    {
      perguntaDescricao: PERGUNTAS[3],
      opcaoSelecionada: null,
      respostaTexto: null,
      respostaBoolean: null,
    },
  ],
  "textos com espacos e numero": [
    { perguntaDescricao: PERGUNTAS[0], respostaTexto: "  oi  " },
    { perguntaDescricao: PERGUNTAS[1], respostaTexto: 7 },
  ],
  "ultima vale": [
    { perguntaDescricao: PERGUNTAS[0], respostaTexto: "PRIMEIRA" },
    { perguntaDescricao: PERGUNTAS[0], respostaTexto: "SEGUNDA" },
    { perguntaDescricao: PERGUNTAS[1], respostaTexto: "X" },
    { perguntaDescricao: PERGUNTAS[1] },
  ],
  "descricao diferente": [
    {
      perguntaDescricao: "  qual sua queixa estética principal?  ",
      respostaTexto: "A",
    },
    {
      perguntaDescricao: "QUAL RESULTADO VOCÊ ESPERA ALCANÇAR?",
      respostaTexto: "B",
    },
    { perguntaDescricao: null, respostaTexto: "N" },
    { respostaTexto: "SEM" },
    null,
  ],
  "nao e lista": "texto",
  "sem respostas": undefined,
};

describe("PDF da ficha: estética vinda da anamnese", () => {
  it.each(Object.keys(CASOS_RESPOSTAS))("%s", async (nome) => {
    const arg = await gerarPdf({ cpf: "1" }, () => {
      api.anamneseApi.listPaciente.mockResolvedValue([
        { id: "an1", dataHora: "2026-10-02T12:00:00Z" },
      ]);
      api.anamneseApi.getPaciente.mockResolvedValue({
        id: "an1",
        dataHora: "2026-10-02T12:00:00Z",
        respostas: CASOS_RESPOSTAS[nome],
      });
    });
    confere(`resp|${nome}`, arg.anamneseEstetica);
  });

  it("a anamnese mais recente e a escolhida", async () => {
    const arg = await gerarPdf({ cpf: "1" }, () => {
      api.anamneseApi.listPaciente.mockResolvedValue([
        { id: "velha", dataHora: "2026-01-02T12:00:00Z" },
        { id: "nova", dataHora: "2026-10-02T12:00:00Z" },
        { id: "sem" },
      ]);
    });
    confere("resp|escolha", {
      detalhe: api.anamneseApi.getPaciente.mock.calls,
      estetica: arg.anamneseEstetica,
    });
  });
});

const PROCS_TAB = [
  {
    id: "pf1",
    procedimentoNome: "Toxina Botulinica",
    criadoEm: "2026-10-01T13:00:00Z",
    profissionalNome: "Dra Lua",
    tipoProcedimentoCodigo: "procedimento",
    produto: "Botox",
    regiao: "Testa",
    observacoes: "Sem intercorrencias",
    valor: 1200,
    duracaoMinutos: 45,
    horaInicio: "10:00",
    horaFim: "10:45",
    statusNome: "Concluido",
  },
  {
    id: "pf2",
    procedimentoNome: "Retorno Toxina",
    criadoEm: "2026-10-15T13:00:00Z",
    profissionalNome: "Dra Lua",
    tipoProcedimentoCodigo: "retorno",
    procedimentoFeitoOrigemId: "pf1",
    isRetoque: true,
  },
  {
    id: "pf3",
    procedimentoNome: "Consulta inicial",
    criadoEm: "2026-09-20T09:00:00Z",
    profissionalNome: "Dr Sol",
    tipoProcedimentoCodigo: "consulta",
  },
  { id: "pf4", nome: "Peeling", criadoEm: "2026-08-02T09:00:00Z" },
  { id: "pf5" },
];
const TERMOS_TAB = [
  {
    id: "t1",
    procedimentoFeitoId: "pf1",
    termoTitulo: "Termo de toxina",
    conteudoSnapshot: "<p>Texto do termo</p>",
    assinaturaProfissional: "data:image/png;base64,AAA",
    assinaturaPaciente: "data:image/png;base64,BBB",
    profissionalAssinouEm: "2026-10-01T14:00:00Z",
    pacienteAssinouEm: "2026-10-01T14:05:00Z",
    ipAddress: "10.0.0.1",
    statusCodigo: "ASSINADO",
  },
  {
    id: "t2",
    procedimentoFeitoId: "pf3",
    termo: { titulo: "Termo consulta", conteudo: "<p>Outro</p>" },
    statusCodigo: "RECUSADO",
    recusadoEm: "2026-09-20T10:00:00Z",
    profissionalAssinouEm: "2026-09-20T09:30:00Z",
  },
];
const FOTOS_TAB = [
  {
    id: "g1",
    url: "http://x/1.jpg",
    legenda: "[antes] a",
    procedimentoFeitoId: "pf1",
    dataReferencia: "2026-10-01",
  },
  {
    id: "g2",
    url: "http://x/2.jpg",
    legenda: "[depois] b",
    procedimentoFeitoId: "pf1",
    dataReferencia: "2026-10-01",
  },
  {
    id: "g3",
    url: "http://x/3.jpg",
    legenda: "[mapa] c",
    procedimentoFeitoId: "pf1",
    dataReferencia: "2026-10-01",
  },
  {
    id: "g4",
    url: "http://x/4.jpg",
    legenda: "d",
    procedimentoFeitoId: "pf1",
    dataReferencia: "2026-10-01",
  },
  {
    id: "g5",
    url: "http://x/5.jpg",
    legenda: "[antes] e",
    procedimentoFeitoId: "pf1",
    dataReferencia: "2026-10-01",
  },
  {
    id: "g6",
    url: "http://x/6.jpg",
    legenda: "[avaliacao] f",
    nomeProcedimento: "Peeling",
    dataReferencia: "2026-08-02",
  },
];

const aba = () =>
  screen.getByText("Prontuário eletrônico").closest(".space-y-4");
async function abrirProntuario({
  procs = PROCS_TAB,
  termos = TERMOS_TAB,
  fotos = FOTOS_TAB,
  perm = TUDO,
  caminho = "/pacientes/p1/prontuario",
  paciente,
} = {}) {
  api.procedimentosApi.byPaciente.mockResolvedValue(procs);
  api.termoAssinaturaApi.listarPorPaciente.mockResolvedValue(termos);
  api.pacientesGaleriaApi.list.mockResolvedValue(fotos);
  if (paciente) ctx.paciente = { id: "p1", nome: "Ana Souza", ...paciente };
  await abrir(caminho, { perm });
  await espera(120);
}
const textos = () => aba().textContent;

describe("prontuario: aba", () => {
  it("lista vazia", async () => {
    await abrirProntuario({ procs: [], termos: [], fotos: [] });
    confere("pront|vazio", { html: dom("pront_vazio", aba()) });
  });

  it("carregando", async () => {
    api.procedimentosApi.byPaciente.mockImplementation(
      () => new Promise(() => {}),
    );
    ctx.paciente = { id: "p1", nome: "Ana Souza" };
    papel.atual = TUDO;
    ctx.roteador = createMemoryRouter(
      [
        { path: "/pacientes/:pacienteId/*", element: <Perfil /> },
        { path: "/pacientes", element: <div /> },
      ],
      { initialEntries: ["/pacientes/p1/prontuario"] },
    );
    render(<RouterProvider router={ctx.roteador} flushSync={flushSync} />);
    await espera(120);
    confere("pront|carregando", { html: dom("pront_carregando", aba()) });
  });

  it("lista completa recolhida", async () => {
    await abrirProntuario();
    confere("pront|recolhida", {
      html: dom("pront_recolhida", aba()),
      texto: textos(),
    });
  });

  it("expandir cada linha mostra os detalhes", async () => {
    await abrirProntuario();
    const saida = {};
    for (const nome of ["Toxina Botulinica", "Consulta inicial", "Peeling"]) {
      const alvo = screen.getAllByText(nome)[0];
      fireEvent.click(
        alvo.closest("[role=button], button, div[tabindex], .cursor-pointer") ||
          alvo,
      );
      await espera(40);
      saida[nome] = dom(`pront_exp_${nome}`, aba());
    }
    confere("pront|expandidas", { saida, texto: textos() });
  });

  it("retornos: expandir a lista de retornos", async () => {
    await abrirProntuario();
    const botoes = screen
      .queryAllByRole("button")
      .filter((b) => /etorno/.test(b.textContent));
    const antes = botoes.map((b) => b.textContent);
    for (const b of botoes) {
      fireEvent.click(b);
      await espera(30);
    }
    confere("pront|retornos", { antes, html: dom("pront_retornos", aba()) });
  });

  it.each(["Todos", "Procedimentos", "Consultas", "Retornos"])(
    "filtro %s",
    async (nome) => {
      await abrirProntuario();
      const chip = screen
        .queryAllByRole("button")
        .find((b) => b.textContent.startsWith(nome));
      if (chip) fireEvent.click(chip);
      await espera(40);
      confere(`pront|filtro ${nome}`, {
        achou: Boolean(chip),
        html: dom(`pront_filtro_${nome}`, aba()),
      });
    },
  );

  it("poucos procedimentos nao mostram filtros", async () => {
    await abrirProntuario({ procs: PROCS_TAB.slice(0, 2) });
    confere("pront|sem filtros", { html: dom("pront_sem_filtros", aba()) });
  });

  it("muitos procedimentos paginam de 15 em 15", async () => {
    const muitos = Array.from({ length: 40 }, (_, i) => ({
      id: `m${i}`,
      procedimentoNome: `Proc ${i}`,
      criadoEm: `2026-09-${String((i % 28) + 1).padStart(2, "0")}T10:00:00Z`,
    }));
    await abrirProntuario({ procs: muitos, termos: [], fotos: [] });
    const saida = {
      inicio: dom("pront_pag0", aba()),
      botoes: screen
        .getAllByRole("button")
        .map((b) => b.textContent)
        .filter((t) => /mais|Ver|Carregar/i.test(t)),
    };
    const mais = screen
      .getAllByRole("button")
      .find(
        (b) =>
          /mais|Ver|Carregar/i.test(b.textContent) &&
          !/Ver todos|Ver todas/.test(b.textContent),
      );
    if (mais) {
      fireEvent.click(mais);
      await espera(40);
      saida.apos1 = dom("pront_pag1", aba());
      const mais2 = screen
        .getAllByRole("button")
        .find(
          (b) =>
            /mais|Ver|Carregar/i.test(b.textContent) &&
            !/Ver todos|Ver todas/.test(b.textContent),
        );
      if (mais2) {
        fireEvent.click(mais2);
        await espera(40);
        saida.apos2 = dom("pront_pag2", aba());
      }
    }
    confere("pront|paginas", saida);
  });

  it("filtro volta a primeira pagina", async () => {
    const muitos = Array.from({ length: 40 }, (_, i) => ({
      id: `m${i}`,
      procedimentoNome: `Proc ${i}`,
      tipoProcedimentoCodigo: i % 2 ? "consulta" : "procedimento",
      criadoEm: `2026-09-${String((i % 28) + 1).padStart(2, "0")}T10:00:00Z`,
    }));
    await abrirProntuario({ procs: muitos, termos: [], fotos: [] });
    const mais = screen
      .getAllByRole("button")
      .find(
        (b) =>
          /mais|Ver|Carregar/i.test(b.textContent) &&
          !/Ver todos|Ver todas/.test(b.textContent),
      );
    if (mais) fireEvent.click(mais);
    await espera(40);
    const chip = screen
      .getAllByRole("button")
      .find((b) => b.textContent.startsWith("Consultas"));
    fireEvent.click(chip);
    await espera(40);
    confere("pront|filtro volta", { html: dom("pront_filtro_volta", aba()) });
  });

  it("termo assinado: linha com assinatura expandida", async () => {
    await abrirProntuario();
    fireEvent.click(
      screen
        .getAllByText("Toxina Botulinica")[0]
        .closest("[role=button], button, div[tabindex], .cursor-pointer") ||
        screen.getAllByText("Toxina Botulinica")[0],
    );
    await espera(60);
    confere("pront|termo", {
      texto: textos(),
      html: dom("pront_termo", aba()),
    });
  });

  it("fotos da sessao e previa", async () => {
    await abrirProntuario();
    fireEvent.click(
      screen
        .getAllByText("Toxina Botulinica")[0]
        .closest("[role=button], button, div[tabindex], .cursor-pointer") ||
        screen.getAllByText("Toxina Botulinica")[0],
    );
    await espera(60);
    const fotos = screen
      .queryAllByRole("button")
      .filter(
        (b) => b.querySelector("img") || /Ver todas|\+\d/.test(b.textContent),
      );
    const antes = fotos.length;
    if (fotos[0]) {
      fireEvent.click(fotos[0]);
      await espera(60);
    }
    confere("pront|fotos", {
      antes,
      html: dom("pront_fotos", aba()),
      previa: document.querySelectorAll("[data-testid=lightbox-mock]").length,
    });
  });

  it("sem profissional e sem data", async () => {
    await abrirProntuario({
      procs: [
        { id: "x1", procedimentoNome: "Sem nada" },
        {
          id: "x2",
          procedimentoNome: "Com data",
          criadoEm: "2026-10-01T13:00:00Z",
        },
      ],
      termos: [],
      fotos: [],
    });
    confere("pront|sem dados", { html: dom("pront_sem_dados", aba()) });
  });

  it("procedimento sem id usa a posicao", async () => {
    await abrirProntuario({
      procs: [
        { procedimentoNome: "Sem id A" },
        { procedimentoNome: "Sem id B" },
      ],
      termos: [],
      fotos: [],
    });
    fireEvent.click(
      screen
        .getAllByText("Sem id A")[0]
        .closest("[role=button], button, div[tabindex], .cursor-pointer") ||
        screen.getAllByText("Sem id A")[0],
    );
    await espera(40);
    confere("pront|sem id", { html: dom("pront_sem_id", aba()) });
  });
});

const abrirTermo = async (termo, nomeProc = "Toxina Botulinica") => {
  await abrirProntuario({
    termos: [termo],
    procs: [PROCS_TAB[0], PROCS_TAB[2]],
    fotos: [],
  });
  fireEvent.click(
    screen.getAllByText(nomeProc)[0].closest("button") ||
      screen.getAllByText(nomeProc)[0],
  );
  await espera(60);
};

describe("prontuario: termo assinado", () => {
  const BASE = TERMOS_TAB[0];
  const CASOS = {
    completo: BASE,
    "so profissional": {
      ...BASE,
      assinaturaPaciente: undefined,
      pacienteAssinouEm: undefined,
    },
    "so paciente": {
      ...BASE,
      assinaturaProfissional: undefined,
      profissionalAssinouEm: undefined,
    },
    "campos em snake case": {
      id: "t3",
      procedimentoFeitoId: "pf1",
      termoTitulo: "Snake",
      assinatura_profissional: "data:image/png;base64,CCC",
      assinatura_paciente: "data:image/png;base64,DDD",
      profissional_assinou_em: "2026-10-01T14:00:00Z",
      paciente_assinou_em: "2026-10-01T14:05:00Z",
    },
    "sem titulo": { id: "t4", procedimentoFeitoId: "pf1" },
    "titulo no termo": {
      id: "t5",
      procedimentoFeitoId: "pf1",
      termo: { titulo: "Do termo", title: "Title" },
    },
    "titulo title": {
      id: "t6",
      procedimentoFeitoId: "pf1",
      termo: { title: "Title so" },
    },
    "conteudo do termo": {
      id: "t7",
      procedimentoFeitoId: "pf1",
      termo: { conteudo: "<p>do termo</p>" },
    },
    "recusado por status": {
      ...BASE,
      statusCodigo: "RECUSADO",
      assinaturaPaciente: undefined,
    },
    "recusado por data": { ...BASE, recusadoEm: "2026-10-02T10:00:00Z" },
    "id numerico": { ...BASE, procedimentoFeitoId: 1 },
    "conteudo nos dois": {
      ...BASE,
      termo: { titulo: "T2", conteudo: "<p>do termo</p>" },
    },
    "titulo nos dois": {
      ...BASE,
      termo: { titulo: "T2" },
      termoTitulo: undefined,
    },
    "titulo vazio": { ...BASE, termoTitulo: "" },
    "camel e snake": {
      ...BASE,
      assinatura_paciente: "data:image/png;base64,ZZZ",
      assinatura_profissional: "data:image/png;base64,YYY",
      profissional_assinou_em: "2026-10-05T14:00:00Z",
    },
    "so ip": { id: "t8", procedimentoFeitoId: "pf1", ipAddress: "9.9.9.9" },
    "ip vazio": { ...BASE, ipAddress: "" },
    "assinou so paciente em": { ...BASE, profissionalAssinouEm: undefined },
    "procedimento sem profissional": { ...BASE, procedimentoFeitoId: "pf3" },
  };
  it.each(Object.keys(CASOS))("exportar: %s", async (nome) => {
    const termo = CASOS[nome];
    await abrirTermo(termo);
    const bloco = screen.queryByText("Termo Assinado")?.closest(".rounded-xl");
    const antes = bloco ? dom(`termo_${nome}`, bloco) : null;
    const botaoExportar = screen.queryByRole("button", {
      name: /Exportar PDF/,
    });
    if (botaoExportar) fireEvent.click(botaoExportar);
    await espera(100);
    confere(`termo|${nome}`, {
      antes,
      exportado: pdf.termo.map(([a]) => ({
        ...a,
        fileName: a.fileName?.replace(/_\d+\.pdf$/, "_T.pdf"),
      })),
      toasts: [
        toast.error.mock.calls,
        toast.success.mock.calls,
        toast.warning.mock.calls,
      ],
    });
  });

  it("paciente com contato e endereco no pedido", async () => {
    ctx.paciente = {
      id: "p1",
      nome: "Ana Souza",
      cpf: "12345678901",
      telefone: "(11) 99999-0000",
      email: "a@b.c",
      enderecoRua: "Rua A",
      enderecoCidade: "SP",
      enderecoEstado: "SP",
      cep: "01310100",
      endereco: "legado",
    };
    await abrirProntuario({
      termos: [BASE],
      procs: [PROCS_TAB[0]],
      fotos: [],
      paciente: ctx.paciente,
    });
    fireEvent.click(
      screen.getAllByText("Toxina Botulinica")[0].closest("button"),
    );
    await espera(60);
    fireEvent.click(screen.getByRole("button", { name: /Exportar PDF/ }));
    await espera(100);
    confere("termo|paciente", {
      exportado: pdf.termo.map(([a]) => ({
        ...a,
        fileName: a.fileName?.replace(/_\d+\.pdf$/, "_T.pdf"),
      })),
    });
  });
});
