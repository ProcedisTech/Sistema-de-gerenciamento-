// O convite montado dentro de React.StrictMode: cada chamada de rede da criação sai uma vez por envio.
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as RTL from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const { fireEvent, render, screen, waitFor, within } = RTL;

const dobles = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
  signUp: vi.fn(),
  equipeCreate: vi.fn(),
}));

vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => dobles.toast,
}));
vi.mock("../hooks/useAgoraDaClinica.js", () => {
  const relogio = { hojeIso: "2026-10-04" };
  return { useAgoraDaClinica: () => relogio };
});
vi.mock("../../hooks/useEstadosCivis.js", () => {
  const estados = [{ id: "civil", nome: "Solteiro(a)" }];
  const retorno = { loading: false, estadosCivis: estados };
  return { useEstadosCivis: () => retorno };
});
vi.mock("@supabase/supabase-js", () => {
  const auth = { signUp: (...args) => dobles.signUp(...args) };
  return { createClient: () => ({ auth }) };
});
vi.mock("../../services/api", () => {
  const getApiErrorToastMessage = (err, padrao) => err?.message || padrao;
  return {
    getApiErrorToastMessage,
    authHeadersForFetch: vi.fn(),
    equipeApi: { create: (...args) => dobles.equipeCreate(...args) },
  };
});

import { InviteModal } from "./InviteModal";

const FUNCOES_AGENDA = [
  ["AGENDA_VER", "Visualizar Agenda"],
  ["AGENDA_CRIAR", "Criar Agendamento"],
].map(([codigo, nome], posicao) => ({
  permissaoId: posicao + 1,
  codigo,
  nome,
  modulo: "Agenda",
}));

function criarProps() {
  return {
    onSuccess: vi.fn(),
    onClose: vi.fn(),
    fetchHeaders: async () => ({}),
    especialidadesList: [],
    permissoes: FUNCOES_AGENDA,
    roles: [{ id: "r1", nome: "DENTISTA" }],
    perfisAcesso: [
      { id: "clinico", codigo: "PROFISSIONAL_CLINICO", nome: "Clínico" },
    ],
  };
}

let rede;
const pedidos = (metodo, trecho) =>
  rede.mock.calls.filter(
    ([endereco, opcoes]) =>
      String(endereco).includes(trecho) && (opcoes?.method ?? "GET") === metodo,
  );
const LISTA_PERMISSOES = "/perfis-acesso/clinico/permissoes";
const COMPLETAR = "/api/auth/completar-perfil";
const PERFIS_API = "/api/v1/perfis-acesso";

const okJson = (dados) => ({ ok: true, status: 200, json: async () => dados });

beforeEach(() => {
  rede = vi.fn(async (endereco, opcoes) => {
    const metodo = opcoes?.method ?? "GET";
    const alvo = String(endereco);
    if (metodo === "GET" && alvo.includes("/permissoes")) return okJson([1, 2]);
    if (metodo === "POST" && alvo.endsWith(PERFIS_API))
      return okJson({ id: "novo-id" });
    return okJson({});
  });
  vi.stubGlobal("fetch", rede);
  dobles.signUp.mockResolvedValue({
    error: null,
    data: { session: { access_token: "tok" }, user: { id: "u-1" } },
  });
  dobles.equipeCreate.mockResolvedValue({});
});

afterEach(() => {
  RTL.cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function abrirConvite() {
  const props = criarProps();
  const user = userEvent.setup();
  render(
    <StrictMode>
      <InviteModal {...props} />
    </StrictMode>,
  );
  return { props, user };
}

const trocar = (rotulo, valor) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
const botaoCriar = () => screen.getByRole("button", { name: "Criar acesso" });
const contagem = (n) => `${n} de 9 campos obrigatórios preenchidos`;
const aguardarGrupo = () =>
  screen.findByRole("group", { name: "Módulos do perfil" });

async function preencherTudo(user) {
  // Campos de texto entram de uma vez; a digitação tecla a tecla é testada em InviteModal.test.jsx.
  trocar("Nome Completo", "Dra. Ana Silva");
  trocar("E-mail", "ana.silva@clinica.com");
  trocar("CPF", "52998224725");
  trocar("Senha inicial", "senhaSegura123");
  trocar("Data de Nascimento", "1990-05-15");
  await user.selectOptions(screen.getByLabelText("Estado Civil"), "civil");
  trocar("Telefone Celular", "11987654321");
  await user.selectOptions(screen.getByLabelText("Cargo na Clínica"), "r1");
  await user.selectOptions(
    screen.getByLabelText("Perfil de acesso"),
    "clinico",
  );
  await aguardarGrupo();
}

describe("convite sob React.StrictMode", () => {
  it("perfil pronto: signUp, completar-perfil e equipe saem uma vez e o estado final está certo", async () => {
    const { props, user } = abrirConvite();
    const dialogo = screen.getByRole("dialog", { name: "Convidar pessoa" });
    expect(dialogo).toHaveFocus();
    expect(screen.getByText(contagem(0))).toBeInTheDocument();

    await preencherTudo(user);
    expect(screen.getByText(contagem(9))).toBeInTheDocument();
    expect(pedidos("GET", LISTA_PERMISSOES)).toHaveLength(1);

    await user.click(botaoCriar());

    await waitFor(() => expect(props.onSuccess).toHaveBeenCalledTimes(1));
    expect(dobles.signUp).toHaveBeenCalledTimes(1);
    expect(pedidos("POST", COMPLETAR)).toHaveLength(1);
    expect(dobles.equipeCreate).toHaveBeenCalledTimes(1);
    expect(dobles.equipeCreate).toHaveBeenCalledWith({
      usuarioId: "u-1",
      roleId: "r1",
      perfilAcessoId: "clinico",
    });
    const enviado = JSON.parse(pedidos("POST", COMPLETAR)[0][1].body);
    expect(enviado).toMatchObject({
      nomeCompleto: "Dra. Ana Silva",
      telefone: "+5511987654321",
      cep: null,
    });
    expect(pedidos("POST", PERFIS_API)).toHaveLength(0);
    expect(dobles.toast.success).toHaveBeenCalledTimes(1);
    expect(dobles.toast.success).toHaveBeenCalledWith(
      "Acesso criado com sucesso!",
    );
    expect(dobles.toast.error).not.toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();
    expect(botaoCriar()).toBeEnabled();
  });

  it("perfil personalizado: o perfil novo é criado uma vez e depois o acesso", async () => {
    const { props, user } = abrirConvite();
    await preencherTudo(user);

    await user.click(screen.getByRole("button", { name: /^Agenda/ }));
    const funcoesAgenda = screen.getByRole("region", {
      name: "Funções de Agenda",
    });
    await user.click(
      within(funcoesAgenda).getByRole("checkbox", {
        name: "Criar Agendamento",
      }),
    );
    expect(
      screen.getByText(
        "Você está personalizando as permissões deste colaborador",
      ),
    ).toBeInTheDocument();

    await user.click(botaoCriar());
    const salvar = await screen.findByRole("dialog", {
      name: "Salvar Novo Perfil de Acesso",
    });
    expect(within(salvar).getByLabelText("Nome do Novo Perfil")).toHaveValue(
      "Dentista Personalizado",
    );
    expect(dobles.signUp).not.toHaveBeenCalled();
    expect(pedidos("POST", PERFIS_API)).toHaveLength(0);

    await user.click(
      within(salvar).getByRole("button", {
        name: "Salvar perfil e criar acesso",
      }),
    );

    await waitFor(() => expect(props.onSuccess).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Salvar Novo Perfil de Acesso" }),
      ).not.toBeInTheDocument(),
    );
    expect(pedidos("POST", PERFIS_API)).toHaveLength(1);
    const regravacao = pedidos("PUT", `${PERFIS_API}/novo-id/permissoes`);
    expect(regravacao).toHaveLength(1);
    expect(JSON.parse(regravacao[0][1].body)).toEqual([1]);
    expect(dobles.signUp).toHaveBeenCalledTimes(1);
    expect(pedidos("POST", COMPLETAR)).toHaveLength(1);
    expect(dobles.equipeCreate).toHaveBeenCalledTimes(1);
    expect(dobles.equipeCreate).toHaveBeenCalledWith({
      usuarioId: "u-1",
      roleId: "r1",
      perfilAcessoId: "novo-id",
    });
    expect(dobles.toast.success).toHaveBeenCalledTimes(1);
    expect(dobles.toast.error).not.toHaveBeenCalled();
  });

  it("CPF já cadastrado: nada é vinculado e o campo fica marcado", async () => {
    rede.mockImplementation(async (endereco, opcoes) => {
      const leitura = (opcoes?.method ?? "GET") === "GET";
      if (leitura && String(endereco).includes("/permissoes"))
        return okJson([1, 2]);
      const conflito = { message: "CPF já existe no servidor." };
      return { ok: false, status: 409, json: async () => conflito };
    });
    const { props, user } = abrirConvite();
    await preencherTudo(user);

    await user.click(botaoCriar());

    await waitFor(() =>
      expect(dobles.toast.error).toHaveBeenCalledWith(
        "CPF já existe no servidor.",
      ),
    );
    expect(dobles.signUp).toHaveBeenCalledTimes(1);
    expect(dobles.equipeCreate).not.toHaveBeenCalled();
    expect(props.onSuccess).not.toHaveBeenCalled();
    expect(screen.getByLabelText("CPF")).toHaveAttribute(
      "data-invalido",
      "true",
    );
    expect(screen.getByText(contagem(8))).toBeInTheDocument();
  });

  it("escolher o perfil: depois do waitFor, as funções são pedidas uma vez e o select fica sem marca de erro", async () => {
    const { user } = abrirConvite();
    const campoPerfil = screen.getByTestId("invite-perfil-select");
    expect(campoPerfil).not.toHaveAttribute("data-invalido");
    await user.selectOptions(campoPerfil, "clinico");
    await waitFor(() =>
      expect(pedidos("GET", LISTA_PERMISSOES)).toHaveLength(1),
    );
    await aguardarGrupo();
    expect(pedidos("GET", LISTA_PERMISSOES)).toHaveLength(1);
    expect(campoPerfil).toHaveValue("clinico");
  });
});
