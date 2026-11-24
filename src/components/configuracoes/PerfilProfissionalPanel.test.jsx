import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PerfilProfissionalPanel } from "./PerfilProfissionalPanel";

const mocks = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  buscar: vi.fn(),
  atualizar: vi.fn(),
  uploadFoto: vi.fn(),
  buscarAssinatura: vi.fn(),
  salvarAssinatura: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  perfilApi: {
    buscar: (...args) => mocks.buscar(...args),
    atualizar: (...args) => mocks.atualizar(...args),
    uploadFoto: (...args) => mocks.uploadFoto(...args),
    buscarAssinatura: (...args) => mocks.buscarAssinatura(...args),
    salvarAssinatura: (...args) => mocks.salvarAssinatura(...args),
  },
  getApiErrorToastMessage: (erro, padrao) => erro?.message || padrao,
}));

vi.mock("../../contexts/useToast.js", () => ({ useToast: () => mocks.toast }));

vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo", pronto: true }),
}));

vi.mock("../../hooks/useEstadosCivis.js", () => ({
  useEstadosCivis: () => ({
    estadosCivis: [{ id: "civil", nome: "Solteiro(a)" }],
    loading: false,
    error: null,
    reload: vi.fn(),
  }),
}));

vi.mock("../journey/Step4LGPD.jsx", () => ({
  SignatureFullscreenModal: () => null,
}));

const PERFIL = {
  id: "user-id",
  nomeCompleto: "Maria Souza",
  apelido: "Maria",
  telefone: "11988887777",
  fotoUrl: null,
  statusPresenca: "online",
  cpf: "529.982.247-25",
  dataNascimento: "1990-05-15",
  estadoCivilId: "civil",
  cep: "01310000",
  logradouro: "Avenida Paulista",
  numero: "1000",
  complemento: "",
  bairro: "Bela Vista",
  cidade: "São Paulo",
  uf: "SP",
};

const campo = (nome) => screen.getByLabelText(new RegExp(`^${nome}`));
const esperarCampo = (nome) => screen.findByLabelText(new RegExp(`^${nome}`));

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
  mocks.buscar.mockReset().mockResolvedValue(PERFIL);
  mocks.atualizar.mockReset().mockImplementation(async (corpo) => ({ ...corpo, id: "user-id" }));
  mocks.buscarAssinatura.mockReset().mockResolvedValue({ assinaturaPadrao: null });
  mocks.salvarAssinatura.mockReset().mockResolvedValue({});
  mocks.uploadFoto.mockReset();
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("PerfilProfissionalPanel", () => {
  it("carrega o perfil próprio e preenche o formulário", async () => {
    render(<PerfilProfissionalPanel modal />);

    expect(await esperarCampo("Nome completo")).toHaveValue("Maria Souza");
    expect(campo("Telefone / WhatsApp")).toHaveValue("(11) 98888-7777");
    expect(campo("CPF")).toHaveValue("529.982.247-25");
    expect(campo("Data de nascimento")).toHaveValue("15/05/1990");
    expect(screen.getByText(/^\d+ anos$/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Online" })).toHaveAttribute("aria-pressed", "true");
    expect(mocks.buscar).toHaveBeenCalledTimes(1);
    expect(mocks.buscarAssinatura).toHaveBeenCalledTimes(1);
  });

  it("barra o salvamento sem os obrigatórios e mostra um aviso por campo", async () => {
    render(<PerfilProfissionalPanel modal />);
    fireEvent.change(await esperarCampo("Nome completo"), { target: { value: "  " } });
    fireEvent.change(campo("Telefone / WhatsApp"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(await screen.findByText("Nome é obrigatório.")).toBeInTheDocument();
    expect(screen.getByText("Telefone é obrigatório.")).toBeInTheDocument();
    expect(campo("Nome completo")).toHaveAttribute("aria-invalid", "true");
    expect(mocks.atualizar).not.toHaveBeenCalled();
  });

  it("salva com os textos aparados, só dígitos e avisa o pai com a resposta do servidor", async () => {
    const onPerfilAtualizado = vi.fn();
    render(<PerfilProfissionalPanel modal onPerfilAtualizado={onPerfilAtualizado} />);
    fireEvent.change(await esperarCampo("Nome completo"), { target: { value: "  Maria Silva  " } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(mocks.atualizar).toHaveBeenCalledTimes(1));
    expect(mocks.atualizar.mock.calls[0][0]).toMatchObject({
      nomeCompleto: "Maria Silva",
      telefone: "11988887777",
      cpf: "52998224725",
      dataNascimento: "1990-05-15",
      estadoCivilId: "civil",
      cep: "01310000",
      statusPresenca: "online",
    });
    await waitFor(() => expect(onPerfilAtualizado).toHaveBeenCalledTimes(1));
    expect(onPerfilAtualizado.mock.calls[0][0]).toMatchObject({ id: "user-id", nomeCompleto: "Maria Silva" });
    expect(mocks.toast.success).toHaveBeenCalledWith("Perfil salvo com sucesso.");
    expect(mocks.buscar).toHaveBeenCalledTimes(1);
  });

  it("fora do modo janela, recarrega o perfil em silêncio depois de salvar", async () => {
    render(<PerfilProfissionalPanel />);
    await esperarCampo("Nome completo");
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(mocks.atualizar).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mocks.buscar).toHaveBeenCalledTimes(2));
  });

  it("409 vira aviso de CPF repetido e destaca o campo", async () => {
    mocks.atualizar.mockRejectedValue(Object.assign(new Error("qualquer"), { status: 409 }));
    render(<PerfilProfissionalPanel modal />);
    await esperarCampo("Nome completo");
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(await screen.findByText("Já existe um usuário cadastrado com este CPF.")).toBeInTheDocument();
    expect(mocks.toast.error).toHaveBeenCalledWith("Já existe um usuário cadastrado com este CPF.");
    expect(campo("CPF")).toBeEnabled();
    expect(campo("CPF")).toHaveAttribute("aria-invalid", "true");
  });

  it("status de presença desconhecido vira offline", async () => {
    mocks.buscar.mockResolvedValue({ ...PERFIL, statusPresenca: "ausente" });
    render(<PerfilProfissionalPanel modal />);
    await esperarCampo("Nome completo");

    expect(screen.getByRole("button", { name: "Offline" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Online" })).toHaveAttribute("aria-pressed", "false");
  });

  it("para outra pessoa mostra os dados recebidos sem consultar o servidor", async () => {
    render(
      <PerfilProfissionalPanel
        modal
        readOnly
        isSelf={false}
        colaborador={{ id: "r1", nomeCompleto: "Dra. Camila", roleName: "médica", perfilAcessoNome: "Clínico" }}
      />,
    );

    expect(await esperarCampo("Nome completo")).toHaveValue("Dra. Camila");
    expect(screen.getByText("Médica")).toBeInTheDocument();
    expect(mocks.buscar).not.toHaveBeenCalled();
    expect(mocks.buscarAssinatura).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Salvar alterações" })).not.toBeInTheDocument();
  });

  it("monta dentro de React.StrictMode e carrega uma vez por montagem efetiva", async () => {
    render(
      <React.StrictMode>
        <PerfilProfissionalPanel modal />
      </React.StrictMode>,
    );

    expect(await esperarCampo("Nome completo")).toHaveValue("Maria Souza");
    expect(mocks.buscar).toHaveBeenCalledTimes(1);
    expect(mocks.buscarAssinatura).toHaveBeenCalledTimes(1);
  });
});
