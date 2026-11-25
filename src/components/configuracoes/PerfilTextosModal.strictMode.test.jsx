import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PerfilProfissionalPanel } from "./PerfilProfissionalPanel";
import UsuarioCadastroModal from "./UsuarioCadastroModal";

// Textos ao usuário e botão X do cabeçalho, dentro de React.StrictMode (o efeito de carga roda duas vezes).
const api = vi.hoisted(() => ({
  carregarPerfil: vi.fn(),
  carregarAssinatura: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  perfilApi: {
    buscar: (...a) => api.carregarPerfil(...a),
    buscarAssinatura: (...a) => api.carregarAssinatura(...a),
  },
  getApiErrorToastMessage: (err, padrao) => err?.message || padrao,
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () =>
    Object.fromEntries(
      ["success", "error", "warning", "info"].map((tipo) => [tipo, vi.fn()]),
    ),
}));
vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ pronto: true, fuso: "America/Sao_Paulo" }),
}));
vi.mock("../../hooks/useEstadosCivis.js", () => ({
  useEstadosCivis: () => ({
    estadosCivis: [{ id: "1", nome: "Solteiro(a)" }],
    loading: false,
    error: null,
    reload: vi.fn(),
  }),
}));
vi.mock("../journey/Step4LGPD.jsx", () => ({
  SignatureFullscreenModal: () => null,
}));

const cadastroCompleto = {
  nomeCompleto: "Maria Souza",
  apelido: "Mari",
  cpf: "52998224725",
  dataNascimento: "1990-05-17",
  estadoCivilId: "1",
  cep: "01310100",
  logradouro: "Avenida Paulista",
  cidade: "São Paulo",
  uf: "SP",
};

const strict = (ui) => render(<React.StrictMode>{ui}</React.StrictMode>);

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
  api.carregarPerfil.mockReset().mockResolvedValue(cadastroCompleto);
  api.carregarAssinatura
    .mockReset()
    .mockResolvedValue({ assinaturaPadrao: null });
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const abrirPainel = () => strict(<PerfilProfissionalPanel modal />);
const aguardarFormulario = () => screen.findByLabelText(/^Nome completo/);
const textoNaTela = (texto) => expect(screen.getByText(texto)).toBeVisible();

describe("Perfil: textos e cabeçalho em StrictMode", () => {
  it("sem corpo na resposta, aparece 'Resposta inválida do servidor.'", async () => {
    api.carregarPerfil.mockResolvedValue(null);
    abrirPainel();
    await screen.findByText("Resposta inválida do servidor.");
  });

  it("rejeição sem mensagem cai em 'Falha de rede ao carregar o perfil.'", async () => {
    api.carregarPerfil.mockRejectedValue({});
    abrirPainel();
    await screen.findByText("Falha de rede ao carregar o perfil.");
  });

  it("o cartão Endereço traz o título e a dica do CEP", async () => {
    abrirPainel();
    await aguardarFormulario();
    textoNaTela("Endereço");
    textoNaTela("Opcional — informe o CEP para preencher automaticamente");
  });

  it("modal do próprio: subtítulo de leitura, subtítulo de edição e o X fecha", async () => {
    const aoFechar = vi.fn();
    strict(
      <UsuarioCadastroModal
        onClose={aoFechar}
        onSaved={vi.fn()}
        onMediaAtualizada={vi.fn()}
      />,
    );
    await aguardarFormulario();
    textoNaTela("Cadastro do Usuário");
    textoNaTela("Visualização dos dados cadastrais");

    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    textoNaTela("Editar Cadastro");
    textoNaTela("Atualize seus dados pessoais e de contato");

    const botaoX = screen.getByRole("button", {
      name: "Fechar cadastro do usuário",
    });
    fireEvent.click(botaoX);
    expect(aoFechar).toHaveBeenCalled();
  });
});
