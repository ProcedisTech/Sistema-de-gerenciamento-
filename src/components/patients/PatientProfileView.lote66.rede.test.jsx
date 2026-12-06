/**
 * Rede da ficha (lote 66), caixa-preta: grava o que a ficha faz hoje. Filhos pesados e api simulados.
 */
import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider, useNavigate } from "react-router";
import { flushSync } from "react-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";

const papel = vi.hoisted(() => ({ atual: {} }));
const toast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
}));
const avisos = vi.hoisted(() => ({ reg: {} }));
const filhos = vi.hoisted(() => ({
  doc: [],
  avulsos: [],
  planos: [],
  proximo: vi.fn(),
}));
const api = vi.hoisted(() => {
  const f = (v) => vi.fn().mockResolvedValue(v);
  return {
    pacientesApi: {
      get: f({ id: "p1", nome: "Ana Souza", status: "ativo" }),
      update: f({}),
      inativar: f({}),
      uploadFotoPerfil: f({}),
    },
    anamneseApi: { listPaciente: f([]) },
    pacienteAlertasManuaisApi: {
      list: f([]),
      create: f({}),
      update: f({}),
      remove: f({}),
    },
    pacientesGaleriaApi: { list: f([]) },
    notasApi: { list: f([]), create: f({}), remove: f({}) },
    procedimentosApi: { byPaciente: f([]) },
    termoAssinaturaApi: { listarPorPaciente: f([]) },
    getApiErrorDetail: (e) => e?.message,
    getFreshToken: f("tok"),
  };
});

vi.mock("../../hooks/usePapel", () => ({ usePapel: () => papel.atual }));
vi.mock("../../hooks/usePapel.js", () => ({ usePapel: () => papel.atual }));
vi.mock("../../hooks/useAlertasClinicos", () => ({
  useAlertasClinicos: () => ({
    alertasPerfil: [],
    alertasAnamnese: [],
    resumo: null,
    temAnamneseVigente: true,
    isLoading: false,
  }),
}));
vi.mock("../../hooks/useAlertasClinicos.js", () => ({
  useAlertasClinicos: () => ({
    alertasPerfil: [],
    alertasAnamnese: [],
    resumo: null,
    temAnamneseVigente: true,
    isLoading: false,
  }),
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
vi.mock("../../services/api", () => api);
vi.mock("../../services/api.js", () => api);
vi.mock("../../utils/patientProfileDerivedDates.js", async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    fetchNextAppointmentIsoForPaciente: (...a) => filhos.proximo(...a),
    buscarProximoAgendamentoDoPaciente: (...a) => filhos.proximo(...a),
  };
});
vi.mock("../planos/PlanosTab.jsx", () => ({
  PlanosTab: (p) => {
    filhos.planos.push(Object.keys(p).sort());
    return <div data-testid="planos-tab-mock" />;
  },
}));
vi.mock("./PatientForm.jsx", () => ({
  PatientForm: () => <div data-testid="patient-form-mock" />,
}));
vi.mock("./AtendimentosAvulsosTab.jsx", () => ({
  AtendimentosAvulsosTab: (p) => {
    filhos.avulsos.push(Object.keys(p).sort());
    return <div data-testid="avulsos-tab-mock" />;
  },
}));
vi.mock("./documentos/DocumentosAssinadosTab.jsx", () => ({
  DocumentosAssinadosTab: (p) => {
    filhos.doc.push(p.pacienteId);
    return <div data-testid="documentos-tab-mock" />;
  },
  default: () => null,
}));
vi.mock("../anamnese/AnamneseDocumentoAssinadoView.jsx", () => ({
  AnamneseDocumentoView: () => <div data-testid="anamnese-doc-mock" />,
}));
vi.mock("../planos/PlanoFotoLightbox.jsx", () => ({
  PlanoFotoLightbox: () => <div data-testid="lightbox-mock" />,
}));

import { PatientProfileView } from "./PatientProfileView.jsx";
import { useRotaAtual } from "../../rotas/useRotaAtual.js";
import { caminhos } from "../../rotas/caminhos.js";
import { PREFIXO_AVISO } from "../../services/avisos/tiposAviso.js";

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
const ABAS = {
  planos: "Planos de Tratamento & Evolução Fotográfica",
  avulsos: "Procedimentos e Atendimentos Sem Plano",
  prontuario: "Prontuário Eletrônico",
  anamnese: "Anamnese",
  documentos: "Documentos Assinados",
};
const cb = {
  merge: vi.fn(),
  refresh: vi.fn(),
  cpf: vi.fn(),
  iniciais: vi.fn(() => "AS"),
};
const ctx = {
  roleUserId: UUID,
  paciente: { id: "p1", nome: "Ana Souza", cpf: "" },
  roteador: null,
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
  await waitFor(() =>
    expect(api.procedimentosApi.byPaciente).toHaveBeenCalled(),
  );
  await act(async () => {});
  return ctx.roteador;
}
const caminhoAtual = () => ctx.roteador.state.location.pathname;
const botao = (nome) => screen.getByRole("button", { name: nome });

beforeEach(() => {
  vi.clearAllMocks();
  avisos.reg = {};
  filhos.doc = [];
  filhos.avulsos = [];
  filhos.planos = [];
  filhos.proximo.mockResolvedValue(null);
  api.pacientesApi.get.mockResolvedValue({
    id: "p1",
    nome: "Ana Souza",
    status: "ativo",
  });
  api.pacientesApi.inativar.mockResolvedValue({});
  api.procedimentosApi.byPaciente.mockResolvedValue([]);
  api.notasApi.list.mockResolvedValue([]);
  api.notasApi.create.mockResolvedValue({});
  api.pacienteAlertasManuaisApi.list.mockResolvedValue([]);
  api.pacientesGaleriaApi.list.mockResolvedValue([]);
  api.termoAssinaturaApi.listarPorPaciente.mockResolvedValue([]);
  ctx.roleUserId = UUID;
  ctx.paciente = { id: "p1", nome: "Ana Souza", cpf: "" };
});

describe("ficha · abas e rotas", () => {
  it("rota raiz mostra a aba de planos e as 5 abas com aria-label e title", async () => {
    await abrir();
    expect(screen.getByTestId("planos-tab-mock")).toBeInTheDocument();
    for (const nome of Object.values(ABAS)) {
      expect(botao(nome)).toHaveAttribute("title", nome);
    }
    expect(screen.getByText("Planos & Evolução")).toBeInTheDocument();
    expect(screen.getByText("Atendimentos Sem Plano")).toBeInTheDocument();
  });

  it("PlanosTab recebe o conjunto de props que a ficha passa (nomes ordenados)", async () => {
    await abrir();
    expect(filhos.planos.at(-1)).toEqual([
      "avisoGravacaoBloqueada",
      "galeriaFotosInicial",
      "gravacaoBloqueada",
      "onAbrirPlano",
      "onAgendarItem",
      "onAgendarRetornoItem",
      "onPlanoConcluido",
      "onReagendarItem",
      "onStartAttendance",
      "paciente",
      "pacienteId",
      "pacienteNome",
      "planejamentoIdAlvo",
      "procedimentosFeitos",
      "roleUserId",
      "variant",
    ]);
  });

  it.each([
    ["avulsos", "/pacientes/p1/avulsos"],
    ["prontuario", "/pacientes/p1/prontuario"],
    ["anamnese", "/pacientes/p1/anamnese"],
    ["documentos", "/pacientes/p1/documentos"],
  ])("clicar na aba %s empilha %s", async (chave, destino) => {
    await abrir();
    fireEvent.click(botao(ABAS[chave]));
    expect(caminhoAtual()).toBe(destino);
    expect(ctx.roteador.state.historyAction).toBe("PUSH");
  });

  it("clicar em planos volta ao endereço sem sufixo", async () => {
    await abrir("/pacientes/p1/prontuario");
    fireEvent.click(botao(ABAS.planos));
    expect(caminhoAtual()).toBe("/pacientes/p1");
  });

  it("aba avulsos monta o filho e esconde os planos", async () => {
    await abrir("/pacientes/p1/avulsos");
    expect(screen.getByTestId("avulsos-tab-mock")).toBeInTheDocument();
    expect(screen.queryByTestId("planos-tab-mock")).toBeNull();
    expect(filhos.avulsos.at(-1)).toEqual([
      "galeriaFotosInicial",
      "paciente",
      "pacienteId",
      "procedimentosFeitos",
      "roleUserId",
    ]);
  });

  it("aba documentos entrega o id do paciente ao filho", async () => {
    await abrir("/pacientes/p1/documentos");
    expect(screen.getByTestId("documentos-tab-mock")).toBeInTheDocument();
    expect(filhos.doc.at(-1)).toBe("p1");
  });

  it("aba prontuário vazia e aba anamnese vazia mostram os textos curtos", async () => {
    await abrir("/pacientes/p1/prontuario");
    expect(screen.getByText("Prontuário eletrônico")).toBeInTheDocument();
    fireEvent.click(botao(ABAS.anamnese));
    expect(
      await screen.findByText("Nenhuma anamnese preenchida"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Preencha uma ficha na jornada do paciente"),
    ).toBeInTheDocument();
  });

  it("aba desconhecida (atendimento) mantém o endereço e mostra os planos", async () => {
    await abrir("/pacientes/p1/atendimento");
    expect(caminhoAtual()).toBe("/pacientes/p1/atendimento");
    expect(screen.getByTestId("planos-tab-mock")).toBeInTheDocument();
  });

  it.each([
    [
      "prontuário sem permissão",
      "/pacientes/p1/prontuario",
      { canSeeProntuario: false },
      "/pacientes/p1",
    ],
    [
      "anamnese sem permissão",
      "/pacientes/p1/anamnese",
      { canStartAnamnese: false, canSeeRespostasAnamnese: false },
      "/pacientes/p1",
    ],
    [
      "documentos sem permissão",
      "/pacientes/p1/documentos",
      { canSeeDocumentos: false },
      "/pacientes/p1",
    ],
    [
      "planos sem orçamento cai no prontuário",
      "/pacientes/p1",
      { canSeeOrcamentos: false },
      "/pacientes/p1/prontuario",
    ],
    [
      "planos sem orçamento nem prontuário cai na anamnese",
      "/pacientes/p1",
      { canSeeOrcamentos: false, canSeeProntuario: false },
      "/pacientes/p1/anamnese",
    ],
    [
      "planos sem nada cai nos documentos",
      "/pacientes/p1",
      {
        canSeeOrcamentos: false,
        canSeeProntuario: false,
        canStartAnamnese: false,
        canSeeRespostasAnamnese: false,
      },
      "/pacientes/p1/documentos",
    ],
    [
      "planos sem nada cai nos avulsos",
      "/pacientes/p1",
      {
        canSeeOrcamentos: false,
        canSeeProntuario: false,
        canStartAnamnese: false,
        canSeeRespostasAnamnese: false,
        canSeeDocumentos: false,
      },
      "/pacientes/p1/avulsos",
    ],
  ])("permissão: %s", async (_n, caminho, ajuste, esperado) => {
    await abrir(caminho, { perm: { ...TUDO, ...ajuste } });
    await waitFor(() => expect(caminhoAtual()).toBe(esperado));
    expect(ctx.roteador.state.historyAction).toBe("REPLACE");
  });

  it("anamnese liberada só por canSeeRespostasAnamnese", async () => {
    await abrir("/pacientes/p1/anamnese", {
      perm: { ...TUDO, canStartAnamnese: false },
    });
    expect(caminhoAtual()).toBe("/pacientes/p1/anamnese");
  });
});

describe("ficha · cabeçalho e leituras", () => {
  it("mostra nome, iniciais e situação; getPatientInitials recebe o paciente", async () => {
    await abrir();
    expect(screen.getAllByText("Ana Souza").length).toBeGreaterThan(0);
    expect(screen.getByText("AS")).toBeInTheDocument();
    expect(screen.getByText("Ativo")).toBeInTheDocument();
    expect(cb.iniciais).toHaveBeenCalled();
    expect(cb.iniciais).toHaveBeenCalledWith("Ana Souza");
  });

  it("breadcrumb volta para a lista", async () => {
    await abrir();
    fireEvent.click(botao("Pacientes"));
    expect(caminhoAtual()).toBe("/pacientes");
  });

  it("leituras de carga: argumentos de cada api", async () => {
    await abrir("/pacientes/p1/anamnese");
    await waitFor(() =>
      expect(api.anamneseApi.listPaciente).toHaveBeenCalledWith("p1"),
    );
    expect(api.pacientesApi.get).toHaveBeenCalledWith("p1");
    expect(api.notasApi.list).toHaveBeenCalledWith("p1");
    expect(api.procedimentosApi.byPaciente).toHaveBeenCalledWith("p1");
    expect(api.termoAssinaturaApi.listarPorPaciente).toHaveBeenCalledWith("p1");
    expect(api.pacienteAlertasManuaisApi.list).toHaveBeenCalledWith("p1");
    expect(api.pacientesGaleriaApi.list).not.toHaveBeenCalled();
    expect(filhos.proximo).toHaveBeenCalledWith("p1", {
      pacienteNome: "Ana Souza",
      fuso: "America/Sao_Paulo",
    });
  });

  it("aba sem galeria (documentos) não busca galeria; aba com galeria busca", async () => {
    await abrir("/pacientes/p1/documentos");
    expect(api.pacientesGaleriaApi.list).not.toHaveBeenCalled();
    fireEvent.click(botao(ABAS.prontuario));
    await waitFor(() =>
      expect(api.pacientesGaleriaApi.list).toHaveBeenCalledWith("p1"),
    );
  });

  it("última visita e próximo retorno vêm dos procedimentos e do agendamento", async () => {
    api.procedimentosApi.byPaciente.mockResolvedValue([
      {
        id: "pf1",
        procedimentoNome: "Toxina",
        criadoEm: "2026-10-01T13:00:00Z",
      },
    ]);
    filhos.proximo.mockResolvedValue("2026-12-10T13:00:00Z");
    await abrir();
    expect(await screen.findByText("Última visita")).toBeInTheDocument();
    expect(await screen.findByText("01/10/2026")).toBeInTheDocument();
    expect(screen.getByText("há 37 dias · Toxina")).toBeInTheDocument();
    expect(await screen.findByText("10/12/2026")).toBeInTheDocument();
    expect(screen.queryByText("Sem agendamento")).toBeNull();
  });

  it("sem retorno mostra 'Sem agendamento'", async () => {
    await abrir();
    expect(screen.getAllByText("Sem agendamento").length).toBeGreaterThan(0);
  });

  it("prontuário lista o procedimento", async () => {
    api.procedimentosApi.byPaciente.mockResolvedValue([
      {
        id: "pf1",
        procedimentoNome: "Toxina",
        criadoEm: "2026-10-01T13:00:00Z",
      },
    ]);
    await abrir("/pacientes/p1/prontuario");
    await screen.findAllByText("Toxina");
    expect(document.body.textContent).toContain("01/10/2026 · 10:00");
    expect(document.body.textContent).toContain("Realizado por");
  });

  it("aniversário hoje abre o aviso e 'Entendi' o fecha e grava na sessão", async () => {
    sessionStorage.clear();
    ctx.paciente = {
      id: "p1",
      nome: "Ana Souza",
      cpf: "",
      dataNascimento: "1990-11-07",
    };
    api.pacientesApi.get.mockResolvedValue({
      id: "p1",
      nome: "Ana Souza",
      status: "ativo",
      dataNascimento: "1990-11-07",
    });
    await abrir();
    const dialogo = await screen.findByRole("dialog");
    expect(within(dialogo).getByText("Aniversário hoje")).toBeInTheDocument();
    expect(within(dialogo).getByText("36")).toBeInTheDocument();
    fireEvent.click(within(dialogo).getByRole("button", { name: "Entendi" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(sessionStorage.length).toBe(1);
  });
});

describe("ficha · inativar", () => {
  async function abrirModal() {
    await abrir();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Inativar paciente" })[0],
    );
    return screen.findByRole("dialog");
  }

  it("modal: título, campos e Cancelar fecha sem chamar a api", async () => {
    const d = await abrirModal();
    expect(within(d).getByText("Inativar paciente?")).toBeInTheDocument();
    expect(within(d).getByLabelText("Motivo (opcional)")).toHaveAttribute(
      "maxlength",
      "500",
    );
    expect(within(d).getByLabelText(/Sua senha/)).toHaveAttribute(
      "type",
      "password",
    );
    fireEvent.click(within(d).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.pacientesApi.inativar).not.toHaveBeenCalled();
  });

  it("Fechar (X) fecha o modal", async () => {
    const d = await abrirModal();
    fireEvent.click(within(d).getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("senha vazia: não chama a api e mostra erro", async () => {
    const d = await abrirModal();
    fireEvent.click(
      within(d).getByRole("button", { name: "Confirmar inativação" }),
    );
    expect(api.pacientesApi.inativar).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(d.querySelector("p.text-red-600").textContent).toBe(
      "Senha obrigatória.",
    );
  });

  it("sucesso: pedido com senha e motivo, aviso, volta à lista e avisa o pai", async () => {
    const d = await abrirModal();
    fireEvent.change(within(d).getByLabelText("Motivo (opcional)"), {
      target: { value: "  pediu  " },
    });
    fireEvent.change(within(d).getByLabelText(/Sua senha/), {
      target: { value: " segredo " },
    });
    fireEvent.click(
      within(d).getByRole("button", { name: "Confirmar inativação" }),
    );
    await waitFor(() =>
      expect(api.pacientesApi.inativar).toHaveBeenCalledWith("p1", {
        senha: "segredo",
        motivo: "pediu",
      }),
    );
    await waitFor(() => expect(caminhoAtual()).toBe("/pacientes"));
    expect(toast.success).toHaveBeenCalledWith(
      "Paciente inativado com sucesso.",
    );
    expect(cb.cpf).toHaveBeenCalledWith(null);
    expect(cb.refresh).toHaveBeenCalled();
  });

  it("sem motivo o corpo leva motivo indefinido", async () => {
    const d = await abrirModal();
    fireEvent.change(within(d).getByLabelText(/Sua senha/), {
      target: { value: "x" },
    });
    fireEvent.click(
      within(d).getByRole("button", { name: "Confirmar inativação" }),
    );
    await waitFor(() =>
      expect(api.pacientesApi.inativar).toHaveBeenCalledWith("p1", {
        senha: "x",
        motivo: undefined,
      }),
    );
  });

  it("401: mostra o erro no campo da senha e mantém o modal", async () => {
    api.pacientesApi.inativar.mockRejectedValue(
      Object.assign(new Error("Senha incorreta."), { status: 401 }),
    );
    const d = await abrirModal();
    fireEvent.change(within(d).getByLabelText(/Sua senha/), {
      target: { value: "x" },
    });
    fireEvent.click(
      within(d).getByRole("button", { name: "Confirmar inativação" }),
    );
    expect(await screen.findByText("Senha incorreta.")).toBeInTheDocument();
    expect(toast.error).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("500: aviso de erro e o modal continua", async () => {
    api.pacientesApi.inativar.mockRejectedValue(
      Object.assign(new Error("Falha no servidor"), { status: 500 }),
    );
    const d = await abrirModal();
    fireEvent.change(within(d).getByLabelText(/Sua senha/), {
      target: { value: "x" },
    });
    fireEvent.click(
      within(d).getByRole("button", { name: "Confirmar inativação" }),
    );
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Falha no servidor"),
    );
    expect(caminhoAtual()).toBe("/pacientes/p1");
  });

  it("paciente inativo: sem botão Inativar e situação 'Inativo'", async () => {
    ctx.paciente = { id: "p1", nome: "Ana Souza", cpf: "", status: "inativo" };
    api.pacientesApi.get.mockResolvedValue({
      id: "p1",
      nome: "Ana Souza",
      status: "inativo",
    });
    await abrir();
    expect(
      screen.queryAllByRole("button", { name: "Inativar paciente" }),
    ).toHaveLength(0);
    expect(screen.getByText("Inativo")).toBeInTheDocument();
    expect(
      screen.getByTitle("Paciente inativado. Reative para agendar."),
    ).toBeInTheDocument();
  });
});

describe("ficha · nota rápida e alertas manuais", () => {
  it("cria a nota com roleUserId, texto e autor; recarrega a lista e limpa o campo", async () => {
    await abrir();
    const campo = screen.getByPlaceholderText("Escreva uma nota rápida...");
    fireEvent.change(campo, { target: { value: "oi" } });
    fireEvent.click(botao("Adicionar nota rápida"));
    await waitFor(() =>
      expect(api.notasApi.create).toHaveBeenCalledWith("p1", {
        roleUserId: UUID,
        conteudo: "oi",
        autorNome: "Nota rápida",
      }),
    );
    await waitFor(() => expect(campo).toHaveValue(""));
    expect(api.notasApi.list.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("botão desabilitado com texto vazio", async () => {
    await abrir();
    expect(botao("Adicionar nota rápida")).toBeDisabled();
  });

  it("roleUserId inválido: aviso e nenhum pedido", async () => {
    ctx.roleUserId = "abc";
    await abrir();
    fireEvent.change(
      screen.getByPlaceholderText("Escreva uma nota rápida..."),
      { target: { value: "oi" } },
    );
    fireEvent.click(botao("Adicionar nota rápida"));
    expect(toast.warning).toHaveBeenCalledWith(
      "Selecione o profissional na barra de contexto ou faça login com usuário vinculado à equipe para salvar a nota.",
    );
    expect(api.notasApi.create).not.toHaveBeenCalled();
  });

  it("erro ao criar: aviso com a mensagem e o texto fica", async () => {
    api.notasApi.create.mockRejectedValue(new Error("deu ruim"));
    await abrir();
    const campo = screen.getByPlaceholderText("Escreva uma nota rápida...");
    fireEvent.change(campo, { target: { value: "oi" } });
    fireEvent.click(botao("Adicionar nota rápida"));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("deu ruim"));
    expect(campo).toHaveValue("oi");
  });

  it("sem notas mostra o texto vazio; com notas do servidor lista e exclui chamando remove e recarregando", async () => {
    api.notasApi.list.mockResolvedValue([
      { id: "n1", conteudo: "Nota um", criadoEm: "2026-10-02T13:00:00Z" },
    ]);
    await abrir();
    expect(await screen.findByText("Nota um")).toBeInTheDocument();
    expect(screen.queryByText("Nenhuma nota registrada")).toBeNull();
    api.notasApi.list.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Excluir nota" }));
    await waitFor(() => expect(api.notasApi.remove).toHaveBeenCalledWith("n1"));
    await waitFor(() => expect(api.notasApi.list).toHaveBeenCalledWith("p1"));
  });

  it("sem nenhuma nota aparece 'Nenhuma nota registrada'", async () => {
    await abrir();
    expect(screen.getByText("Nenhuma nota registrada")).toBeInTheDocument();
  });

  it("alerta manual: lista, cria com título e descrição aparados", async () => {
    api.pacienteAlertasManuaisApi.list.mockResolvedValue([
      { id: "a1", titulo: "Alergia X", descricao: "Detalhe do alerta" },
    ]);
    await abrir();
    expect(await screen.findByText("Alergia X")).toBeInTheDocument();
    fireEvent.click(botao("Novo alerta manual"));
    const d = await screen.findByRole("dialog");
    fireEvent.change(
      within(d).getByPlaceholderText("Ex.: Atenção na aplicação"),
      { target: { value: "  T  " } },
    );
    fireEvent.click(within(d).getByRole("button", { name: "Criar alerta" }));
    expect(toast.warning).toHaveBeenCalledWith(
      "Preencha título e descrição do alerta.",
    );
    expect(api.pacienteAlertasManuaisApi.create).not.toHaveBeenCalled();
    fireEvent.change(within(d).getByPlaceholderText("Detalhes do alerta…"), {
      target: { value: " D " },
    });
    fireEvent.click(within(d).getByRole("button", { name: "Criar alerta" }));
    await waitFor(() =>
      expect(api.pacienteAlertasManuaisApi.create).toHaveBeenCalledWith("p1", {
        titulo: "T",
        descricao: "D",
      }),
    );
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Alerta manual criado."),
    );
  });

  it("alerta manual: editar pede confirmação e atualiza; excluir pede confirmação e remove", async () => {
    api.pacienteAlertasManuaisApi.list.mockResolvedValue([
      { id: "a1", titulo: "Alergia X", descricao: "Detalhe do alerta" },
    ]);
    await abrir();
    await screen.findByText("Alergia X");
    fireEvent.click(
      screen.getByRole("button", { name: "Editar alerta manual" }),
    );
    const d = await screen.findByRole("dialog");
    fireEvent.change(
      within(d).getByPlaceholderText("Ex.: Atenção na aplicação"),
      { target: { value: "Novo" } },
    );
    fireEvent.click(within(d).getAllByRole("button").at(-1));
    const conf = await screen.findByRole("alertdialog");
    fireEvent.click(within(conf).getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(api.pacienteAlertasManuaisApi.update).toHaveBeenCalledWith(
        "p1",
        "a1",
        { titulo: "Novo", descricao: "Detalhe do alerta" },
      ),
    );
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    fireEvent.click(
      screen.getByRole("button", { name: "Excluir alerta manual" }),
    );
    const conf2 = await screen.findByRole("alertdialog");
    fireEvent.click(within(conf2).getByRole("button", { name: "Excluir" }));
    await waitFor(() =>
      expect(api.pacienteAlertasManuaisApi.remove).toHaveBeenCalledWith(
        "p1",
        "a1",
      ),
    );
  });

  it("'Ver todos' abre o modal de alertas e o botão Fechar o fecha", async () => {
    await abrir();
    fireEvent.click(botao("Ver todos"));
    const d = await screen.findByRole("dialog");
    expect(
      within(d).getByText("Todos os alertas clínicos"),
    ).toBeInTheDocument();
    fireEvent.click(
      within(d).getAllByRole("button", { name: "Fechar" }).at(-1),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("ficha · cadastro e foto", () => {
  it("botão Cadastro abre o formulário de edição (simulado)", async () => {
    await abrir();
    expect(screen.queryByTestId("patient-form-mock")).toBeNull();
    fireEvent.click(botao("Cadastro"));
    expect(await screen.findByTestId("patient-form-mock")).toBeInTheDocument();
  });

  it("foto de perfil: JPEG vai ao servidor, aviso de sucesso e rebusca o paciente", async () => {
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    api.pacientesApi.uploadFotoPerfil.mockResolvedValue({
      id: "p1",
      nome: "Ana Souza",
      status: "ativo",
    });
    await abrir();
    const arquivo = new File(["a"], "f.jpg", { type: "image/jpeg" });
    const entrada = document.querySelector('input[type="file"]');
    fireEvent.change(entrada, { target: { files: [arquivo] } });
    await waitFor(() =>
      expect(api.pacientesApi.uploadFotoPerfil).toHaveBeenCalledWith(
        "p1",
        arquivo,
      ),
    );
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "Foto de perfil salva no servidor.",
      ),
    );
    expect(cb.refresh).toHaveBeenCalled();
  });

  it("foto de perfil com tipo não aceito: aviso de erro e nenhum envio", async () => {
    await abrir();
    const entrada = document.querySelector('input[type="file"]');
    fireEvent.change(entrada, {
      target: { files: [new File(["a"], "f.gif", { type: "image/gif" })] },
    });
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Use JPEG, PNG ou WebP (como no cadastro do servidor).",
      ),
    );
    expect(api.pacientesApi.uploadFotoPerfil).not.toHaveBeenCalled();
  });
});

describe("ficha · avisos do canal", () => {
  it("registra os prefixos com debounce de 400 ms (paciente com registroId)", async () => {
    await abrir("/pacientes/p1/anamnese");
    const mapa = Object.fromEntries(
      Object.entries(avisos.reg).map(([k, v]) => [k, v.opts]),
    );
    expect(mapa[PREFIXO_AVISO.AGENDA]).toEqual({ debounceMs: 400 });
    expect(mapa[PREFIXO_AVISO.ATENDIMENTO]).toEqual({ debounceMs: 400 });
    expect(mapa[PREFIXO_AVISO.GALERIA]).toEqual({ debounceMs: 400 });
    expect(mapa[PREFIXO_AVISO.TERMOS]).toEqual({ debounceMs: 400 });
    expect(mapa[PREFIXO_AVISO.PACIENTE]).toEqual({
      registroId: "p1",
      debounceMs: 400,
    });
    expect(mapa[PREFIXO_AVISO.ANAMNESE]).toMatchObject({ debounceMs: 400 });
  });

  async function disparar(prefixo, msg = { tipo: "x" }) {
    api.pacientesApi.get.mockClear();
    api.procedimentosApi.byPaciente.mockClear();
    api.pacientesGaleriaApi.list.mockClear();
    api.termoAssinaturaApi.listarPorPaciente.mockClear();
    api.anamneseApi.listPaciente.mockClear();
    filhos.proximo.mockClear();
    await act(async () => {
      await avisos.reg[prefixo].handler(msg);
    });
    return {
      paciente: api.pacientesApi.get.mock.calls.length,
      procedimentos: api.procedimentosApi.byPaciente.mock.calls.length,
      galeria: api.pacientesGaleriaApi.list.mock.calls.length,
      termos: api.termoAssinaturaApi.listarPorPaciente.mock.calls.length,
      anamnese: api.anamneseApi.listPaciente.mock.calls.length,
      proximo: filhos.proximo.mock.calls.length,
    };
  }

  it("AGENDA rebusca detalhe e próximo retorno; sem 'Sincronizando'", async () => {
    await abrir("/pacientes/p1/prontuario");
    expect(await disparar(PREFIXO_AVISO.AGENDA)).toEqual({
      paciente: 1,
      procedimentos: 1,
      galeria: 0,
      termos: 0,
      anamnese: 0,
      proximo: 1,
    });
    expect(screen.queryByText(/Sincronizando com o servidor/)).toBeNull();
  });

  it("ATENDIMENTO e PACIENTE rebuscam só o detalhe; mensagem 'recarregar' é ignorada", async () => {
    await abrir("/pacientes/p1/prontuario");
    const so = {
      paciente: 1,
      procedimentos: 1,
      galeria: 0,
      termos: 0,
      anamnese: 0,
      proximo: 0,
    };
    expect(await disparar(PREFIXO_AVISO.ATENDIMENTO)).toEqual(so);
    expect(await disparar(PREFIXO_AVISO.PACIENTE)).toEqual(so);
    const nada = {
      paciente: 0,
      procedimentos: 0,
      galeria: 0,
      termos: 0,
      anamnese: 0,
      proximo: 0,
    };
    expect(
      await disparar(PREFIXO_AVISO.ATENDIMENTO, { tipo: "recarregar" }),
    ).toEqual(nada);
    expect(
      await disparar(PREFIXO_AVISO.PACIENTE, { tipo: "recarregar" }),
    ).toEqual(nada);
  });

  it("GALERIA rebusca só a galeria e TERMOS só as assinaturas", async () => {
    await abrir("/pacientes/p1/prontuario");
    expect(await disparar(PREFIXO_AVISO.GALERIA)).toEqual({
      paciente: 0,
      procedimentos: 0,
      galeria: 1,
      termos: 0,
      anamnese: 0,
      proximo: 0,
    });
    expect(await disparar(PREFIXO_AVISO.TERMOS)).toEqual({
      paciente: 0,
      procedimentos: 0,
      galeria: 0,
      termos: 1,
      anamnese: 0,
      proximo: 0,
    });
  });

  it("ANAMNESE rebusca só a lista de anamneses", async () => {
    await abrir("/pacientes/p1/anamnese");
    expect(await disparar(PREFIXO_AVISO.ANAMNESE)).toEqual({
      paciente: 0,
      procedimentos: 0,
      galeria: 0,
      termos: 0,
      anamnese: 1,
      proximo: 0,
    });
  });
});

describe("ficha · sem relato de acompanhamento (modal removido)", () => {
  it.each(["", "/avulsos", "/prontuario", "/anamnese", "/documentos"])(
    "aba %s não tem relato nem janela aberta",
    async (aba) => {
      api.procedimentosApi.byPaciente.mockResolvedValue([
        {
          id: "pf1",
          procedimentoNome: "Toxina",
          criadoEm: "2026-10-01T13:00:00Z",
        },
      ]);
      await abrir(`/pacientes/p1${aba}`);
      expect(document.body.textContent.toLowerCase()).not.toContain("relato");
      expect(screen.queryByRole("button", { name: /relato/i })).toBeNull();
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(caminhoAtual()).toBe(`/pacientes/p1${aba}`);
    },
  );
});
