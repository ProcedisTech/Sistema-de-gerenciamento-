// Convite de pessoa: comportamento da tela (formulário, perfil de acesso, validação, criação) e contrato dos ícones.
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as RTL from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Info,
  Lock,
  PenLine,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserCog,
  Users,
  X,
} from "lucide-react";

const { act, fireEvent, render, screen, waitFor, within } = RTL;

const dobles = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
  signUp: vi.fn(),
  equipeCreate: vi.fn(),
}));

vi.mock("../../contexts/useToast.js", () => ({ useToast: () => dobles.toast }));
vi.mock("../hooks/useAgoraDaClinica.js", () => {
  const relogio = { hojeIso: "2026-10-04" };
  return { useAgoraDaClinica: () => relogio };
});
vi.mock("../../hooks/useEstadosCivis.js", () => {
  const retorno = {
    estadosCivis: [{ id: "civil", nome: "Solteiro(a)" }],
    loading: false,
  };
  return { useEstadosCivis: () => retorno };
});
vi.mock("@supabase/supabase-js", async () => ({
  createClient: () => ({ auth: { signUp: dobles.signUp } }),
}));
vi.mock("../../services/api", () => ({
  equipeApi: { create: dobles.equipeCreate },
  getApiErrorToastMessage: (err, padrao) => err?.message || padrao,
  authHeadersForFetch: vi.fn(),
}));

import { InviteModal } from "./InviteModal";
import PrototypeIcon from "./PrototypeIcon";

// Catálogo de 53 funções em 9 módulos; a da agenda "Aparecer na Agenda como Profissional" é a de id 10.
function funcoes(modulo, prefixo, primeiroId, quantidade) {
  return Array.from({ length: quantidade }, (_, i) => ({
    permissaoId: primeiroId + i,
    codigo: i === 0 ? `${prefixo}_VER` : `${prefixo}_FUNCAO_${i}`,
    nome: i === 0 ? `Ver ${modulo}` : `Função ${i} de ${modulo}`,
    modulo,
  }));
}
const catalogo = [
  {
    permissaoId: 1,
    codigo: "AGENDA_VER",
    nome: "Visualizar Agenda",
    modulo: "Agenda",
  },
  {
    permissaoId: 2,
    codigo: "AGENDA_CRIAR",
    nome: "Criar Agendamento",
    modulo: "Agenda",
  },
  {
    permissaoId: 3,
    codigo: "AGENDA_EDITAR",
    nome: "Editar Agendamento",
    modulo: "Agenda",
  },
  {
    permissaoId: 4,
    codigo: "AGENDA_CANCELAR",
    nome: "Cancelar Agendamento",
    modulo: "Agenda",
  },
  {
    permissaoId: 5,
    codigo: "AGENDA_CONFIRMAR",
    nome: "Confirmar Agendamento",
    modulo: "Agenda",
  },
  {
    permissaoId: 6,
    codigo: "AGENDA_MULTI_VER",
    nome: "Ver múltiplas agendas",
    modulo: "Agenda",
  },
  {
    permissaoId: 7,
    codigo: "AGENDA_TROCAR_PROFISSIONAL",
    nome: "Trocar Profissional",
    modulo: "Agenda",
  },
  {
    permissaoId: 8,
    codigo: "AGENDA_BLOQUEIO_GERENCIAR",
    nome: "Gerenciar Bloqueios",
    modulo: "Agenda",
  },
  {
    permissaoId: 9,
    codigo: "AGENDA_REMARCAR",
    nome: "Remarcar Agendamento",
    modulo: "Agenda",
  },
  {
    permissaoId: 10,
    codigo: "AGENDA_APARECER",
    nome: "Aparecer na Agenda como Profissional",
    modulo: "Agenda",
  },
  ...funcoes("Pacientes", "PACIENTE", 11, 12),
  ...funcoes("Atendimento", "ATENDIMENTO", 23, 6),
  ...funcoes("Prontuário", "PRONTUARIO", 29, 5),
  ...funcoes("Documentos", "DOC", 34, 4),
  ...funcoes("Catálogo", "CATALOGO", 38, 3),
  ...funcoes("Equipe", "EQUIPE", 41, 7),
  ...funcoes("Clínica", "CLINICA", 48, 3),
  ...funcoes("Sistema", "SISTEMA", 51, 3),
];
// Do perfil Clínico: ver a agenda, aparecer na agenda e seis funções de pacientes.
const IDS_DO_CLINICO = [1, 10, 11, 12, 13, 14, 15, 16];

const ROLES = [
  { id: "dentista", nome: "DENTISTA", perfilAcessoPadraoId: "clinico" },
  { id: "medico", nome: "MEDICO", perfilAcessoPadraoId: "clinico" },
  { id: "recepcao", nome: "SECRETARIA", perfilAcessoPadraoId: "secretaria" },
  { id: "outro", nome: "OUTRO", perfilAcessoPadraoId: "dono" },
];
const PERFIS = [
  { id: "dono", nome: "Dono", codigo: "DONO" },
  { id: "clinico", nome: "Clínico", codigo: "PROFISSIONAL_CLINICO" },
  { id: "secretaria", nome: "Recepção", codigo: "SECRETARIA" },
  { id: "custom", nome: "Perfil da clínica", organizacaoSaudeId: "org-1" },
];

let fetchMock;
const chamadas = (metodo, trecho) =>
  fetchMock.mock.calls.filter(
    ([url, init]) =>
      (init?.method ?? "GET") === metodo && String(url).includes(trecho),
  );
const leituras = () => chamadas("GET", "/permissoes");
const resposta = (dados, ok = true, status = 200) => ({
  ok,
  status,
  json: async () => dados,
});

function props(extra = {}) {
  return {
    roles: ROLES,
    perfisAcesso: PERFIS,
    permissoes: catalogo,
    especialidadesList: [{ id: "esp-1", nome: "Odontologia" }],
    fetchHeaders: async () => ({}),
    onSuccess: vi.fn(),
    onClose: vi.fn(),
    ...extra,
  };
}

function montar(extra = {}) {
  const p = props(extra);
  const user = userEvent.setup();
  const utils = render(<InviteModal {...p} />);
  return { p, user, ...utils };
}
beforeEach(function prepararServidor() {
  fetchMock = vi.fn(async (url, init) => {
    const metodo = init?.method ?? "GET";
    if (String(url).includes("/permissoes") && metodo === "GET")
      return resposta(IDS_DO_CLINICO);
    return resposta({});
  });
  vi.stubGlobal("fetch", fetchMock);
  dobles.signUp.mockResolvedValue({
    data: { user: { id: "u-1" }, session: { access_token: "tok" } },
    error: null,
  });
  dobles.equipeCreate.mockResolvedValue({});
});

afterEach(function desfazerServidor() {
  vi.clearAllMocks();
  RTL.cleanup();
  vi.unstubAllGlobals();
});
const escolherPerfil = (user, id) =>
  user.selectOptions(screen.getByLabelText("Perfil de acesso"), id);
const escolherCargo = (user, id) =>
  user.selectOptions(screen.getByLabelText("Cargo na Clínica"), id);
const botaoDoModulo = (nome) =>
  screen.findByRole("button", { name: new RegExp(`^${nome}`) });
const regiaoDoModulo = (nome) =>
  screen.getByRole("region", { name: `Funções de ${nome}` });
// Região de funções de um módulo (o resumo do perfil também é uma região).
const regiaoAberta = () =>
  screen.queryByRole("region", { name: /^Funções de / });
const modulosDoPerfil = () =>
  screen.queryByRole("group", { name: "Módulos do perfil" });
const aguardarModulos = () =>
  screen.findByRole("group", { name: "Módulos do perfil" });

const PREENCHIDO = {
  cargo: "dentista",
  perfil: "clinico",
  nome: "Dra. Ana Silva",
  email: "ana.silva@clinica.com",
  cpf: "52998224725",
  senha: "senhaSegura123",
  nascimento: "1990-05-15",
  estadoCivil: "civil",
  telefone: "11987654321",
};
// Preenche o convite inteiro; `trocas` muda um campo, e "" deixa o campo vazio.
async function preencher(user, trocas = {}) {
  const v = { ...PREENCHIDO, ...trocas };
  if (v.cargo) await escolherCargo(user, v.cargo);
  if (v.perfil) {
    await escolherPerfil(user, v.perfil);
    await aguardarModulos();
  }
  // Os campos de texto entram de uma vez (a digitação tecla a tecla é testada nos casos próprios).
  const digitar = (rotulo, valor) =>
    fireEvent.change(screen.getByLabelText(rotulo), {
      target: { value: valor },
    });
  if (v.nome) digitar("Nome Completo", v.nome);
  if (v.email) digitar("E-mail", v.email);
  if (v.cpf) digitar("CPF", v.cpf);
  if (v.senha) digitar("Senha inicial", v.senha);
  if (v.nascimento) {
    fireEvent.change(screen.getByLabelText("Data de Nascimento"), {
      target: { value: v.nascimento },
    });
  }
  if (v.estadoCivil)
    await user.selectOptions(
      screen.getByLabelText("Estado Civil"),
      v.estadoCivil,
    );
  if (v.telefone) digitar("Telefone Celular", v.telefone);
}
const enviar = (user) =>
  user.click(screen.getByRole("button", { name: "Criar acesso" }));
const contador = (n) =>
  screen.getByText(`${n} de 9 campos obrigatórios preenchidos`);
// Erro de validação: toast com a mensagem, campo marcado, mensagem junto do campo e nada sai para a rede.
async function esperarRecusa({ campo, mensagem }) {
  await waitFor(() =>
    expect(dobles.toast.error).toHaveBeenCalledWith(mensagem),
  );
  expect(screen.getByLabelText(campo)).toHaveAttribute("data-invalido", "true");
  expect(screen.getByText(mensagem)).toBeInTheDocument();
  expect(dobles.signUp).not.toHaveBeenCalled();
  expect(chamadas("POST", "/api/auth/completar-perfil")).toHaveLength(0);
}
describe("convite de pessoa", () => {
  it("abre pedindo cadastro completo, sem oferecer Dono, e o cargo não mexe no perfil escolhido", async () => {
    const { p, user } = montar();
    const dialogo = screen.getByRole("dialog", { name: "Convidar pessoa" });
    expect(dialogo).toHaveFocus();
    expect(screen.getByLabelText("CPF")).toBeInTheDocument();
    expect(screen.getByLabelText("Senha inicial")).toBeInTheDocument();
    expect(screen.getByLabelText("Estado Civil")).toBeInTheDocument();
    expect(screen.getByLabelText("CEP")).toBeInTheDocument();
    expect(screen.getByText("Odontologia")).toBeInTheDocument();
    const perfis = screen.getByLabelText("Perfil de acesso");
    expect(
      within(perfis).queryByRole("option", { name: "Dono" }),
    ).not.toBeInTheDocument();

    await escolherPerfil(user, "clinico");
    await aguardarModulos();
    expect(leituras()).toHaveLength(1);
    await escolherCargo(user, "recepcao");
    expect(perfis).toHaveValue("clinico");
    expect(p.onSuccess).not.toHaveBeenCalled();
  });

  it("Tab fica preso no convite, Escape fecha e o foco volta a quem abriu", async () => {
    const gatilho = document.createElement("button");
    document.body.appendChild(gatilho);
    gatilho.focus();
    const { p, user, unmount } = montar();

    await user.keyboard("{Tab}");
    expect(
      screen.getByRole("button", { name: "Fechar convite" }),
    ).toHaveFocus();
    await user.keyboard("{Shift>}{Tab}{/Shift}");
    expect(screen.getByRole("button", { name: "Criar acesso" })).toHaveFocus();
    await user.keyboard("{Tab}");
    expect(
      screen.getByRole("button", { name: "Fechar convite" }),
    ).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(p.onClose).toHaveBeenCalledTimes(1);
    unmount();
    expect(gatilho).toHaveFocus();
    gatilho.remove();
  });

  it("o cartão do perfil não traz botões de mexer no perfil", async () => {
    const { user } = montar();
    await escolherPerfil(user, "clinico");
    await aguardarModulos();
    expect(leituras()).toHaveLength(1);
    expect(
      screen.queryByRole("button", { name: /Editar este perfil/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Criar perfil|novo com base/ }),
    ).not.toBeInTheDocument();
  });

  it("falha ao carregar as funções do perfil mostra o erro e não deixa criar o acesso", async () => {
    const silencio = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      fetchMock.mockImplementation(async () => resposta({}, false, 500));
      const { user } = montar();
      await escolherPerfil(user, "clinico");
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Não foi possível carregar as permissões",
      );
      expect(
        screen.getByRole("button", { name: "Criar acesso" }),
      ).toBeDisabled();
    } finally {
      silencio.mockRestore();
    }
  });

  it("o seletor de perfil agrupa os perfis da clínica e os modelos do sistema, sem Dono", () => {
    montar();
    const seletor = screen.getByLabelText("Perfil de acesso");
    expect(seletor).toHaveAttribute("data-testid", "invite-perfil-select");
    expect(seletor.tagName).toBe("SELECT");
    const grupos = [...seletor.querySelectorAll("optgroup")].map((g) =>
      g.getAttribute("label"),
    );
    expect(grupos).toEqual([
      "Perfis da sua clínica",
      "Modelos prontos do sistema",
    ]);
    expect(
      within(seletor).getByRole("option", { name: "Clínico" }),
    ).toBeInTheDocument();
    expect(
      within(seletor).getByRole("option", { name: "Perfil da clínica" }),
    ).toBeInTheDocument();
    expect(
      within(seletor).queryByRole("option", { name: "Dono" }),
    ).not.toBeInTheDocument();
  });
  it("escolher o perfil no seletor troca o cartão e pede as funções de cada perfil", async () => {
    const { user } = montar();
    await escolherPerfil(user, "clinico");
    expect(
      await screen.findByText("Modelo pronto · protegido"),
    ).toBeInTheDocument();
    expect(await screen.findByText("funções liberadas")).toBeInTheDocument();
    expect(leituras()).toHaveLength(1);
    await escolherPerfil(user, "custom");
    expect(
      await screen.findByText("Perfil da sua Clínica"),
    ).toBeInTheDocument();
    expect(leituras()).toHaveLength(2);
  });

  it("o seletor visual começa vazio, abre a lista de perfis e passa a oferecer Alterar perfil", async () => {
    const { user } = montar();
    expect(
      screen.getByText("Escolha um perfil para conferir o acesso desta pessoa"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("listbox", { name: "Perfis Disponíveis" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("convite-seletor-perfis"),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Selecionar perfil" }));
    const lista = screen.getByRole("listbox", { name: "Perfis Disponíveis" });
    expect(screen.getByTestId("convite-seletor-perfis")).toContainElement(
      lista,
    );
    await user.click(within(lista).getByRole("option", { name: "Clínico" }));
    expect(
      screen.queryByRole("listbox", { name: "Perfis Disponíveis" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(
        "Escolha um perfil para conferir o acesso desta pessoa",
      ),
    ).not.toBeInTheDocument();
    const escolhido = screen.getByLabelText("Perfil de acesso");
    expect(escolhido).toHaveValue("clinico");
    await user.click(screen.getByRole("button", { name: "Alterar perfil" }));
    expect(
      screen.getByRole("listbox", { name: "Perfis Disponíveis" }),
    ).toBeInTheDocument();
  });

  it("Escape sem janela aberta fecha o convite", async () => {
    const { p, user } = montar();
    await user.keyboard("{Escape}");
    expect(p.onClose).toHaveBeenCalledTimes(1);
  });

  it("trocar o cargo sugere o perfil padrão dele e carrega as funções desse perfil", async () => {
    const { user } = montar();
    const perfis = screen.getByLabelText("Perfil de acesso");
    await escolherCargo(user, "medico");
    expect(perfis).toHaveValue("clinico");
    await waitFor(() =>
      expect(chamadas("GET", "/perfis-acesso/clinico/permissoes")).toHaveLength(
        1,
      ),
    );
    await escolherCargo(user, "recepcao");
    expect(perfis).toHaveValue("secretaria");
    await waitFor(() =>
      expect(
        chamadas("GET", "/perfis-acesso/secretaria/permissoes"),
      ).toHaveLength(1),
    );
  });

  it("o perfil escolhido à mão não é trocado quando o cargo muda", async () => {
    const { user } = montar();
    await escolherPerfil(user, "custom");
    await escolherCargo(user, "medico");
    expect(screen.getByLabelText("Perfil de acesso")).toHaveValue("custom");
  });

  it("cargo sem perfil padrão, ou com Dono como padrão, deixa o perfil vazio", async () => {
    const { user } = montar();
    const perfis = screen.getByLabelText("Perfil de acesso");
    await escolherCargo(user, "medico");
    expect(perfis).toHaveValue("clinico");
    await escolherCargo(user, "outro");
    expect(perfis).toHaveValue("");
  });

  it("o resumo mostra a cobertura e a personalização vem antes dos módulos", async () => {
    const { user } = montar();
    await escolherPerfil(user, "clinico");
    const resumo = await screen.findByRole("region", {
      name: "Resumo do perfil de acesso",
    });
    expect(within(resumo).getByText("funções liberadas")).toBeInTheDocument();
    const botaoModelo = screen.queryByRole("button", {
      name: "Criar perfil com base neste modelo",
    });
    expect(botaoModelo).toBeNull();
    expect(
      screen.getByText("O que este perfil pode fazer"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Toque em um módulo para detalhar"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/8 de 53/)).not.toBeInTheDocument();
    const modulos = await aguardarModulos();
    const depois = (a, b) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(depois(resumo, modulos)).toBe(true);
    expect(depois(screen.getByLabelText("CPF"), modulos)).toBe(true);
    expect(within(resumo).getByText("8 / 53")).toBeInTheDocument();
  });

  it("mostra os nove módulos com a cobertura e detalha só o módulo aberto", async () => {
    const { p, user } = montar();
    await escolherPerfil(user, "clinico");
    await aguardarModulos();
    const esperados = [
      ...["Agenda 1/9", "Pacientes 6/12"].map(
        (cobertura) => `${cobertura} liberadas Parcial`,
      ),
      ...[
        "Atendimento 0/6",
        "Prontuário 0/5",
        "Documentos 0/4",
        "Catálogo 0/3",
        "Equipe 0/7",
        "Clínica 0/3",
        "Sistema 0/3",
      ].map((cobertura) => `${cobertura} liberadas Sem acesso`),
    ];
    for (const nome of esperados)
      expect(screen.getByRole("button", { name: nome })).toBeInTheDocument();
    expect(within(modulosDoPerfil()).getAllByRole("button")).toHaveLength(9);
    expect(regiaoAberta()).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: esperados[0] }));
    const agenda = regiaoDoModulo("Agenda");
    expect(agenda).toHaveAttribute("id", "module-detail");
    expect(within(agenda).getAllByRole("checkbox")).toHaveLength(9);
    expect(
      within(agenda).getByRole("checkbox", { name: "Visualizar Agenda" }),
    ).toBeChecked();
    expect(
      within(agenda).getByRole("checkbox", { name: "Criar Agendamento" }),
    ).not.toBeChecked();
    expect(
      within(agenda).queryByRole("checkbox", {
        name: "Aparecer na Agenda como Profissional",
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", {
        name: "Aparecer na Agenda como Profissional",
      }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: "Documentos 0/4 liberadas Sem acesso",
      }),
    );
    const abertaDocs = screen.getByRole("region", {
      name: "Funções de Documentos",
    });
    expect(abertaDocs).toBeInTheDocument();
    const abertaAgenda = screen.queryByRole("region", {
      name: "Funções de Agenda",
    });
    expect(abertaAgenda).toBeNull();
    await user.click(
      screen.getByRole("button", {
        name: "Documentos 0/4 liberadas Sem acesso",
      }),
    );
    expect(regiaoAberta()).not.toBeInTheDocument();
    expect(p.onSuccess).not.toHaveBeenCalled();
  });

  it.each([
    [
      "perfil da clínica",
      "custom",
      "Perfil da sua clínica. Personalize as permissões diretamente nos seletores acima.",
    ],
    [
      "modelo do sistema",
      "clinico",
      "Modelo protegido pelo sistema. Personalize as permissões diretamente nos seletores acima.",
    ],
  ])(
    "o aviso de proteção de %s não vem com botões de mexer no perfil",
    async (_nome, perfil, aviso) => {
      const { user } = montar();
      await escolherPerfil(user, perfil);
      expect(await screen.findByText(aviso)).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /Editar este perfil/ }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /Criar perfil|novo com base/ }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText(/alterações afetam os colaboradores/),
      ).not.toBeInTheDocument();
    },
  );

  it("o módulo aberto recolhe ao trocar ou limpar o perfil e ao fechar o convite", async () => {
    const { p, user } = montar();
    await escolherPerfil(user, "clinico");
    await user.click(await botaoDoModulo("Agenda"));
    expect(
      screen.getByRole("region", { name: "Funções de Agenda" }),
    ).toBeInTheDocument();

    await escolherPerfil(user, "custom");
    expect(await botaoDoModulo("Agenda")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(regiaoAberta()).not.toBeInTheDocument();

    await user.click(await botaoDoModulo("Agenda"));
    await escolherPerfil(user, "");
    expect(modulosDoPerfil()).not.toBeInTheDocument();

    await escolherPerfil(user, "clinico");
    await aguardarModulos();
    expect(regiaoAberta()).not.toBeInTheDocument();

    await user.click(await botaoDoModulo("Agenda"));
    await user.click(screen.getByRole("button", { name: "Fechar convite" }));
    expect(p.onClose).toHaveBeenCalledTimes(1);
    expect(regiaoAberta()).not.toBeInTheDocument();
  });

  it("o módulo aberto também recolhe quando o cargo sugere outro perfil", async () => {
    const { user } = montar({
      roles: [
        { id: "medico", nome: "MEDICO", perfilAcessoPadraoId: "clinico" },
        { id: "recepcao", nome: "SECRETARIA", perfilAcessoPadraoId: "custom" },
      ],
    });
    await escolherCargo(user, "medico");
    await user.click(await botaoDoModulo("Agenda"));
    expect(
      screen.getByRole("region", { name: "Funções de Agenda" }),
    ).toBeInTheDocument();
    await escolherCargo(user, "recepcao");
    expect(screen.getByLabelText("Perfil de acesso")).toHaveValue("custom");
    await aguardarModulos();
    expect(regiaoAberta()).not.toBeInTheDocument();
  });

  it("esconde os dados anteriores enquanto carrega ou falha e permite tentar de novo", async () => {
    const silencio = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { user } = montar();
      await escolherPerfil(user, "clinico");
      await user.click(await botaoDoModulo("Agenda"));

      let responder;
      fetchMock.mockImplementationOnce(
        () => new Promise((resolve) => (responder = resolve)),
      );
      await escolherPerfil(user, "custom");
      expect(await screen.findByRole("status")).toHaveTextContent(
        "Carregando funções",
      );
      expect(modulosDoPerfil()).not.toBeInTheDocument();
      expect(regiaoAberta()).not.toBeInTheDocument();

      await act(async () => responder(resposta({}, false, 500)));
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Não foi possível carregar",
      );
      expect(modulosDoPerfil()).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Criar acesso" }),
      ).toBeDisabled();
      await user.click(
        screen.getByRole("button", { name: "Tentar novamente" }),
      );
      expect(await botaoDoModulo("Agenda")).toBeInTheDocument();
      expect(regiaoAberta()).not.toBeInTheDocument();
    } finally {
      silencio.mockRestore();
    }
  });

  it("a resposta que chega atrasada de outro perfil não sobrescreve a matriz atual", async () => {
    const { user } = montar();
    let responderClinico;
    fetchMock.mockImplementationOnce(
      () => new Promise((resolve) => (responderClinico = resolve)),
    );
    await escolherPerfil(user, "clinico");
    fetchMock.mockImplementationOnce(async () => resposta([]));
    await escolherPerfil(user, "custom");
    await user.click(await botaoDoModulo("Agenda"));
    await act(async () => responderClinico(resposta(IDS_DO_CLINICO)));
    expect(
      screen.getByRole("button", { name: "Agenda 0/9 liberadas Sem acesso" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Não atende na agenda")).toBeInTheDocument();
    expect(
      within(regiaoDoModulo("Agenda")).queryByText("Liberada"),
    ).not.toBeInTheDocument();
  });

  it("bloqueia o envio com celular incompleto", async () => {
    const { user } = montar();
    await preencher(user, { telefone: "119" });
    await enviar(user);
    await esperarRecusa({
      campo: "Telefone Celular",
      mensagem: "Informe um número de telefone celular completo e válido.",
    });
  });
  it("mostra o erro do telefone ao sair do campo com número inválido", async () => {
    const { user } = montar();
    const campo = screen.getByLabelText("Telefone Celular");
    await user.type(campo, "1198");
    fireEvent.blur(campo);
    expect(campo).toHaveAttribute("data-invalido", "true");
    expect(
      screen.getByText(
        "Informe um número de telefone celular completo e válido.",
      ),
    ).toBeInTheDocument();
  });

  it("bloqueia o envio com CPF de dígitos inválidos", async () => {
    const { user } = montar();
    await preencher(user, { cpf: "11111111111" });
    await enviar(user);
    await esperarRecusa({
      campo: "CPF",
      mensagem: "CPF inválido. Verifique os números digitados.",
    });
  });

  it("bloqueia o envio quando o CPF já é de alguém da equipe", async () => {
    const { user } = montar({ equipeMembros: [{ cpf: "529.982.247-25" }] });
    await preencher(user);
    await enviar(user);
    await esperarRecusa({
      campo: "CPF",
      mensagem: "Já existe um usuário cadastrado com este CPF.",
    });
  });

  it("CPF de alguém da equipe não conta no contador de campos preenchidos", async () => {
    const { user } = montar({ equipeMembros: [{ cpf: "529.982.247-25" }] });
    expect(contador(0)).toBeInTheDocument();
    await user.type(screen.getByLabelText("CPF"), "52998224725");
    expect(contador(0)).toBeInTheDocument();
  });

  it("409 do servidor no CPF marca o campo, avisa e mantém o convite aberto", async () => {
    const mensagem = "Já existe um usuário cadastrado com este CPF.";
    fetchMock.mockImplementation(async (url) => {
      if (String(url).includes("/api/auth/completar-perfil"))
        return resposta({ message: mensagem }, false, 409);
      return resposta([]);
    });
    const { p, user } = montar();
    await preencher(user);
    await enviar(user);
    await waitFor(() =>
      expect(dobles.toast.error).toHaveBeenCalledWith(mensagem),
    );
    expect(screen.getByLabelText("CPF")).toHaveAttribute(
      "data-invalido",
      "true",
    );
    expect(p.onSuccess).not.toHaveBeenCalled();
    expect(p.onClose).not.toHaveBeenCalled();
    expect(
      screen.getByRole("dialog", { name: "Convidar pessoa" }),
    ).toBeInTheDocument();
  });

  it("bloqueia o envio com nascimento no futuro", async () => {
    const { user } = montar();
    await preencher(user, { nascimento: "2099-01-01" });
    await enviar(user);
    await esperarRecusa({
      campo: "Data de Nascimento",
      mensagem: "A data de nascimento não pode ser no futuro.",
    });
  });

  it("bloqueia o envio com e-mail sem domínio válido", async () => {
    const { user } = montar();
    await preencher(user, { email: "usuario@dominioincompleto" });
    await enviar(user);
    await esperarRecusa({
      campo: "E-mail",
      mensagem: "Informe um e-mail profissional válido.",
    });
  });

  it("o contador só avança com campo realmente válido", async () => {
    const { user } = montar();
    expect(contador(0)).toBeInTheDocument();
    const telefone = screen.getByLabelText("Telefone Celular");
    await user.type(telefone, "9");
    expect(contador(0)).toBeInTheDocument();
    await user.clear(telefone);
    await user.type(telefone, "11987654321");
    expect(contador(1)).toBeInTheDocument();
    const cpf = screen.getByLabelText("CPF");
    await user.type(cpf, "11111111111");
    expect(contador(1)).toBeInTheDocument();
    await user.clear(cpf);
    await user.type(cpf, "52998224725");
    expect(contador(2)).toBeInTheDocument();
  });

  it("escolher um perfil mostra o resumo com selo e contagem de funções", async () => {
    const { user } = montar();
    await escolherPerfil(user, "clinico");
    expect(
      await screen.findByRole("region", { name: "Resumo do perfil de acesso" }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/funções liberadas/)).toBeInTheDocument();
    const selo = screen.getByText("Modelo pronto · protegido");
    expect(selo).toBeInTheDocument();
  });

  it("mexer numa função marca o perfil como personalizado e mostra o aviso", async () => {
    const { user } = montar();
    await escolherPerfil(user, "clinico");
    await aguardarModulos();
    await user.click(await botaoDoModulo("Agenda"));
    await user.click(
      within(regiaoDoModulo("Agenda")).getByRole("checkbox", {
        name: "Visualizar Agenda",
      }),
    );

    expect(
      screen.getByText(
        "Você está personalizando as permissões deste colaborador",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("-1 desmarcadas")).toBeInTheDocument();
  });

  it("Restaurar volta ao modelo base e some com o aviso", async () => {
    const { user } = montar();
    await escolherPerfil(user, "clinico");
    await aguardarModulos();
    await user.click(await botaoDoModulo("Agenda"));
    await user.click(
      within(regiaoDoModulo("Agenda")).getByRole("checkbox", {
        name: "Visualizar Agenda",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Restaurar" }));

    expect(dobles.toast.success).toHaveBeenCalledWith(
      "Permissões restauradas para o modelo base.",
    );
    expect(
      screen.queryByText(
        "Você está personalizando as permissões deste colaborador",
      ),
    ).not.toBeInTheDocument();
  });

  it("os atalhos de nível do módulo aplicam o nível a todas as funções de uma vez", async () => {
    const { user } = montar();
    await escolherPerfil(user, "clinico");
    await aguardarModulos();
    await user.click(await botaoDoModulo("Agenda"));
    const agenda = regiaoDoModulo("Agenda");

    await user.click(
      within(agenda).getByRole("button", { name: "Sem acesso" }),
    );
    expect(
      screen.getByText(
        "Você está personalizando as permissões deste colaborador",
      ),
    ).toBeInTheDocument();
    within(agenda)
      .getAllByRole("checkbox")
      .forEach((c) => expect(c).not.toBeChecked());

    await user.click(within(agenda).getByRole("button", { name: "Tudo" }));
    within(agenda)
      .getAllByRole("checkbox")
      .forEach((c) => expect(c).toBeChecked());
  });

  it("criar acesso com perfil personalizado abre a janela de salvar o novo perfil", async () => {
    const { user } = montar();
    await preencher(user);
    await user.click(await botaoDoModulo("Agenda"));
    await user.click(
      within(regiaoDoModulo("Agenda")).getByRole("checkbox", {
        name: "Visualizar Agenda",
      }),
    );
    await enviar(user);

    const janela = await screen.findByRole("dialog", {
      name: "Salvar Novo Perfil de Acesso",
    });
    expect(within(janela).getByLabelText("Nome do Novo Perfil")).toHaveValue(
      "Dentista Personalizado",
    );
    expect(dobles.signUp).not.toHaveBeenCalled();
  });

  it("confirmar o novo perfil cria o perfil na API e vincula a pessoa a ele", async () => {
    fetchMock.mockImplementation(async (url, init) => {
      const metodo = init?.method ?? "GET";
      const rota = String(url);
      if (rota.includes("/permissoes") && metodo === "GET")
        return resposta(IDS_DO_CLINICO);
      if (rota.endsWith("/api/v1/perfis-acesso") && metodo === "POST")
        return resposta({ id: "cli-novo-uuid-123" });
      return resposta({});
    });
    const { p, user } = montar();
    await preencher(user);
    await user.click(await botaoDoModulo("Agenda"));
    await user.click(
      within(regiaoDoModulo("Agenda")).getByRole("checkbox", {
        name: "Visualizar Agenda",
      }),
    );
    await enviar(user);
    const janela = await screen.findByRole("dialog", {
      name: "Salvar Novo Perfil de Acesso",
    });
    await user.click(
      within(janela).getByRole("button", {
        name: "Salvar perfil e criar acesso",
      }),
    );

    await waitFor(() => expect(p.onSuccess).toHaveBeenCalledTimes(1));
    expect(dobles.toast.success).toHaveBeenCalledWith(
      "Acesso criado com sucesso!",
    );
    expect(chamadas("POST", "/api/v1/perfis-acesso")).toHaveLength(1);
    const gravacao = chamadas(
      "PUT",
      "/api/v1/perfis-acesso/cli-novo-uuid-123/permissoes",
    );
    expect(gravacao).toHaveLength(1);
    expect(JSON.parse(gravacao[0][1].body)).toEqual([
      10, 11, 12, 13, 14, 15, 16,
    ]);
    expect(chamadas("POST", "/api/auth/completar-perfil")).toHaveLength(1);
    expect(dobles.equipeCreate).toHaveBeenCalledWith({
      usuarioId: "u-1",
      roleId: "dentista",
      perfilAcessoId: "cli-novo-uuid-123",
    });
  });
});

// Os 24 nomes de ícone que as telas usam têm de desenhar exatamente o traço do ícone oficial do lucide.
const ICONES_OFICIAIS = [
  ["cal", CalendarDays],
  ["calok", CalendarCheck],
  ["caloff", CalendarOff],
  ["users", Users],
  ["ucog", UserCog],
  ["gear", Settings],
  ["steth", Stethoscope],
  ["file", FileText],
  ["fold", FileText],
  ["book", Sparkles],
  ["sparkles", Sparkles],
  ["bld", Building2],
  ["lock", Lock],
  ["copy", Copy],
  ["pen", PenLine],
  ["shield", Shield],
  ["shield-check", ShieldCheck],
  ["info", Info],
  ["check", Check],
  ["x", X],
  ["search", Search],
  ["cr", ChevronRight],
  ["cd", ChevronDown],
  ["cl", ChevronLeft],
];

const desenhoDe = (elemento) => render(elemento).container.querySelector("svg");

describe("contrato dos ícones do protótipo", () => {
  it.each(ICONES_OFICIAIS)(
    "o ícone %s desenha o mesmo traço do lucide",
    (nome, Oficial) => {
      const meu = desenhoDe(<PrototypeIcon name={nome} />);
      const oficial = desenhoDe(createElement(Oficial));
      expect(meu.innerHTML).toBe(oficial.innerHTML);
    },
  );

  it("respeita tamanho, classe, props repassadas e cai no escudo para nome desconhecido", () => {
    expect(
      desenhoDe(<PrototypeIcon name="check" size="s" className="custom" />),
    ).toHaveAttribute("width", "16");
    RTL.cleanup();
    const comClasse = desenhoDe(
      <PrototypeIcon name="check" size="s" className="custom" />,
    );
    expect(comClasse).toHaveClass("prototype-icon", "custom");
    RTL.cleanup();
    expect(desenhoDe(<PrototypeIcon name="check" size="l" />)).toHaveAttribute(
      "height",
      "22",
    );
    RTL.cleanup();
    expect(desenhoDe(<PrototypeIcon name="check" size={30} />)).toHaveAttribute(
      "width",
      "30",
    );
    RTL.cleanup();
    const desconhecido = desenhoDe(<PrototypeIcon name="nao-existe" />);
    expect(desconhecido).toHaveAttribute("width", "18");
    expect(desconhecido).toHaveAttribute("viewBox", "0 0 24 24");
    const escudo = desenhoDe(<PrototypeIcon name="shield" />);
    expect(desconhecido.innerHTML).toBe(escudo.innerHTML);
  });
});

describe("convite: ordem dos cargos e estado inicial (B2-convite)", () => {
  const ordemEsperada = [
    "Administrador",
    "Gerente",
    "Sócio",
    "Médico",
    "Dentista",
    "Biomédico",
    "Esteticista",
    "Enfermeiro",
    "Secretaria",
    "Apoio",
    "Outro",
  ];
  const embaralhados = [
    "APOIO",
    "OUTRO",
    "SECRETARIA",
    "ENFERMEIRO",
    "ESTETICISTA",
    "BIOMEDICO",
    "DENTISTA",
    "MEDICO",
    "SOCIO",
    "GERENTE",
    "ADMINISTRADOR",
  ];

  it("as opções do Cargo seguem a ordem do último commit, com o cargo fora da lista no fim", () => {
    montar({
      roles: embaralhados.map((n) => ({ id: n.toLowerCase(), nome: n })),
    });
    const opcoes = within(
      screen.getByLabelText("Cargo na Clínica"),
    ).getAllByRole("option");
    expect(opcoes.map((o) => o.textContent)).toEqual([
      "Selecione",
      ...ordemEsperada,
    ]);
  });

  it("abre com todos os campos vazios, sem especialidade marcada e sem cargo nem perfil escolhidos", () => {
    montar();
    for (const rotulo of [
      "Nome Completo",
      "E-mail",
      "CPF",
      "Senha inicial",
      "Data de Nascimento",
      "CEP",
    ]) {
      expect(screen.getByLabelText(rotulo)).toHaveValue("");
    }
    expect(screen.getByLabelText("Cargo na Clínica")).toHaveValue("");
    expect(screen.getByLabelText("Perfil de acesso")).toHaveValue("");
    expect(screen.getByLabelText("Estado Civil")).toHaveValue("");
    expect(
      screen.getByRole("checkbox", { name: /Odontologia/ }),
    ).not.toBeChecked();
  });

  it("abre sem a lista de funções (permissoes ausente) sem quebrar", () => {
    const { p } = montar({ permissoes: undefined });
    expect(
      screen.getByRole("dialog", { name: "Convidar pessoa" }),
    ).toBeInTheDocument();
    expect(p.onClose).not.toHaveBeenCalled();
  });
});
