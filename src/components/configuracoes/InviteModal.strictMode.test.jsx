// O convite montado dentro de React.StrictMode: cada chamada de rede da criação sai uma vez por envio.
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
  signUp: vi.fn(),
  equipeCreate: vi.fn(),
}));

vi.mock("../../contexts/useToast.js", () => ({ useToast: () => mocks.toast }));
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
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { signUp: mocks.signUp } }),
}));
vi.mock("../../services/api", () => ({
  equipeApi: { create: mocks.equipeCreate },
  getApiErrorToastMessage: (err, padrao) => err?.message || padrao,
  authHeadersForFetch: vi.fn(),
}));

import { InviteModal } from "./InviteModal";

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
];
const props = () => ({
  roles: [{ id: "r1", nome: "DENTISTA" }],
  perfisAcesso: [
    { id: "clinico", nome: "Clínico", codigo: "PROFISSIONAL_CLINICO" },
  ],
  permissoes: catalogo,
  especialidadesList: [],
  fetchHeaders: async () => ({}),
  onClose: vi.fn(),
  onSuccess: vi.fn(),
});

let fetchMock;
const chamadas = (metodo, trecho) =>
  fetchMock.mock.calls.filter(
    ([url, init]) =>
      (init?.method ?? "GET") === metodo && String(url).includes(trecho),
  );

beforeEach(() => {
  fetchMock = vi.fn(async (url, init) => {
    const metodo = init?.method ?? "GET";
    const corpo = (dados) => ({
      ok: true,
      status: 200,
      json: async () => dados,
    });
    if (String(url).includes("/permissoes") && metodo === "GET")
      return corpo([1, 2]);
    if (String(url).endsWith("/api/v1/perfis-acesso") && metodo === "POST")
      return corpo({ id: "novo-id" });
    return corpo({});
  });
  vi.stubGlobal("fetch", fetchMock);
  mocks.signUp.mockResolvedValue({
    data: { user: { id: "u-1" }, session: { access_token: "tok" } },
    error: null,
  });
  mocks.equipeCreate.mockResolvedValue({});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function preencherMinimo(user) {
  // Campos de texto entram de uma vez; a digitação tecla a tecla é testada em InviteModal.test.jsx.
  const digitar = (rotulo, valor) =>
    fireEvent.change(screen.getByLabelText(rotulo), {
      target: { value: valor },
    });
  digitar("Nome Completo", "Dra. Ana Silva");
  digitar("E-mail", "ana.silva@clinica.com");
  digitar("CPF", "52998224725");
  digitar("Senha inicial", "senhaSegura123");
  digitar("Data de Nascimento", "1990-05-15");
  await user.selectOptions(screen.getByLabelText("Estado Civil"), "civil");
  digitar("Telefone Celular", "11987654321");
  await user.selectOptions(screen.getByLabelText("Cargo na Clínica"), "r1");
  await user.selectOptions(
    screen.getByLabelText("Perfil de acesso"),
    "clinico",
  );
  await screen.findByRole("group", { name: "Módulos do perfil" });
}

describe("convite sob React.StrictMode", () => {
  it("perfil pronto: signUp, completar-perfil e equipe saem uma vez e o estado final está certo", async () => {
    const p = props();
    const user = userEvent.setup();
    render(
      <StrictMode>
        <InviteModal {...p} />
      </StrictMode>,
    );
    expect(
      screen.getByRole("dialog", { name: "Convidar pessoa" }),
    ).toHaveFocus();
    expect(
      screen.getByText("0 de 9 campos obrigatórios preenchidos"),
    ).toBeInTheDocument();

    await preencherMinimo(user);
    expect(
      screen.getByText("9 de 9 campos obrigatórios preenchidos"),
    ).toBeInTheDocument();
    expect(chamadas("GET", "/perfis-acesso/clinico/permissoes")).toHaveLength(
      1,
    );

    await user.click(screen.getByRole("button", { name: "Criar acesso" }));

    await waitFor(() => expect(p.onSuccess).toHaveBeenCalledTimes(1));
    expect(mocks.signUp).toHaveBeenCalledTimes(1);
    expect(chamadas("POST", "/api/auth/completar-perfil")).toHaveLength(1);
    expect(mocks.equipeCreate).toHaveBeenCalledTimes(1);
    expect(mocks.equipeCreate).toHaveBeenCalledWith({
      usuarioId: "u-1",
      roleId: "r1",
      perfilAcessoId: "clinico",
    });
    const corpo = JSON.parse(
      chamadas("POST", "/api/auth/completar-perfil")[0][1].body,
    );
    expect(corpo).toMatchObject({
      nomeCompleto: "Dra. Ana Silva",
      telefone: "+5511987654321",
      cep: null,
    });
    expect(chamadas("POST", "/api/v1/perfis-acesso")).toHaveLength(0);
    expect(mocks.toast.success).toHaveBeenCalledTimes(1);
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "Acesso criado com sucesso!",
    );
    expect(mocks.toast.error).not.toHaveBeenCalled();
    expect(p.onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Criar acesso" })).toBeEnabled();
  });

  it("perfil personalizado: o perfil novo é criado uma vez e depois o acesso", async () => {
    const p = props();
    const user = userEvent.setup();
    render(
      <StrictMode>
        <InviteModal {...p} />
      </StrictMode>,
    );
    await preencherMinimo(user);

    await user.click(screen.getByRole("button", { name: /^Agenda/ }));
    const regiao = screen.getByRole("region", { name: "Funções de Agenda" });
    await user.click(
      within(regiao).getByRole("checkbox", { name: "Criar Agendamento" }),
    );
    expect(
      screen.getByText(
        "Você está personalizando as permissões deste colaborador",
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Criar acesso" }));
    const janela = await screen.findByRole("dialog", {
      name: "Salvar Novo Perfil de Acesso",
    });
    expect(within(janela).getByLabelText("Nome do Novo Perfil")).toHaveValue(
      "Dentista Personalizado",
    );
    expect(mocks.signUp).not.toHaveBeenCalled();
    expect(chamadas("POST", "/api/v1/perfis-acesso")).toHaveLength(0);

    await user.click(
      within(janela).getByRole("button", {
        name: "Salvar perfil e criar acesso",
      }),
    );

    await waitFor(() => expect(p.onSuccess).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Salvar Novo Perfil de Acesso" }),
      ).not.toBeInTheDocument(),
    );
    expect(chamadas("POST", "/api/v1/perfis-acesso")).toHaveLength(1);
    const gravacao = chamadas(
      "PUT",
      "/api/v1/perfis-acesso/novo-id/permissoes",
    );
    expect(gravacao).toHaveLength(1);
    expect(JSON.parse(gravacao[0][1].body)).toEqual([1]);
    expect(mocks.signUp).toHaveBeenCalledTimes(1);
    expect(chamadas("POST", "/api/auth/completar-perfil")).toHaveLength(1);
    expect(mocks.equipeCreate).toHaveBeenCalledTimes(1);
    expect(mocks.equipeCreate).toHaveBeenCalledWith({
      usuarioId: "u-1",
      roleId: "r1",
      perfilAcessoId: "novo-id",
    });
    expect(mocks.toast.success).toHaveBeenCalledTimes(1);
    expect(mocks.toast.error).not.toHaveBeenCalled();
  });

  it("CPF já cadastrado: nada é vinculado e o campo fica marcado", async () => {
    fetchMock.mockImplementation(async (url, init) => {
      const metodo = init?.method ?? "GET";
      if (String(url).includes("/permissoes") && metodo === "GET")
        return { ok: true, status: 200, json: async () => [1, 2] };
      return {
        ok: false,
        status: 409,
        json: async () => ({ message: "CPF já existe no servidor." }),
      };
    });
    const p = props();
    const user = userEvent.setup();
    render(
      <StrictMode>
        <InviteModal {...p} />
      </StrictMode>,
    );
    await preencherMinimo(user);

    await user.click(screen.getByRole("button", { name: "Criar acesso" }));

    await waitFor(() =>
      expect(mocks.toast.error).toHaveBeenCalledWith(
        "CPF já existe no servidor.",
      ),
    );
    expect(mocks.signUp).toHaveBeenCalledTimes(1);
    expect(mocks.equipeCreate).not.toHaveBeenCalled();
    expect(p.onSuccess).not.toHaveBeenCalled();
    expect(screen.getByLabelText("CPF")).toHaveClass("has-error");
    expect(
      screen.getByText("8 de 9 campos obrigatórios preenchidos"),
    ).toBeInTheDocument();
  });
});
