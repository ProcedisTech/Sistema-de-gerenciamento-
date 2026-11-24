import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PerfilProfissionalPanel } from "./PerfilProfissionalPanel";
import UsuarioCadastroModal from "./UsuarioCadastroModal";

// Textos ao usuário e botão X do cabeçalho, dentro de React.StrictMode (o efeito de carga roda duas vezes).
const mocks = vi.hoisted(() => ({
  buscar: vi.fn(),
  buscarAssinatura: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  perfilApi: {
    buscar: (...args) => mocks.buscar(...args),
    atualizar: vi.fn(),
    uploadFoto: vi.fn(),
    buscarAssinatura: (...args) => mocks.buscarAssinatura(...args),
    salvarAssinatura: vi.fn(),
  },
  getApiErrorToastMessage: (erro, padrao) => erro?.message || padrao,
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  }),
}));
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

const strict = (ui) => render(<React.StrictMode>{ui}</React.StrictMode>);

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi
      .fn()
      .mockImplementation((query) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
  });
  mocks.buscar.mockReset().mockResolvedValue(PERFIL);
  mocks.buscarAssinatura
    .mockReset()
    .mockResolvedValue({ assinaturaPadrao: null });
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Perfil: textos e cabeçalho em StrictMode", () => {
  it("resposta vazia do servidor mostra 'Resposta inválida do servidor.'", async () => {
    mocks.buscar.mockResolvedValue(null);
    strict(<PerfilProfissionalPanel modal />);
    expect(
      await screen.findByText("Resposta inválida do servidor."),
    ).toBeInTheDocument();
  });

  it("erro sem mensagem mostra 'Falha de rede ao carregar o perfil.'", async () => {
    mocks.buscar.mockRejectedValue({});
    strict(<PerfilProfissionalPanel modal />);
    expect(
      await screen.findByText("Falha de rede ao carregar o perfil."),
    ).toBeInTheDocument();
  });

  it("o cartão Endereço mostra título e dica do CEP", async () => {
    strict(<PerfilProfissionalPanel modal />);
    await screen.findByLabelText(/^Nome completo/);
    expect(screen.getByText("Endereço")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Opcional — informe o CEP para preencher automaticamente",
      ),
    ).toBeInTheDocument();
  });

  it("modal do próprio: subtítulos de leitura e de edição, e o X fecha", async () => {
    const onClose = vi.fn();
    strict(
      <UsuarioCadastroModal
        onClose={onClose}
        onSaved={vi.fn()}
        onMediaAtualizada={vi.fn()}
      />,
    );
    await screen.findByLabelText(/^Nome completo/);
    expect(screen.getByText("Cadastro do Usuário")).toBeInTheDocument();
    expect(
      screen.getByText("Visualização dos dados cadastrais"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    expect(screen.getByText("Editar Cadastro")).toBeInTheDocument();
    expect(
      screen.getByText("Atualize seus dados pessoais e de contato"),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Fechar cadastro do usuário" }),
    );
    expect(onClose).toHaveBeenCalled();
  });
});
