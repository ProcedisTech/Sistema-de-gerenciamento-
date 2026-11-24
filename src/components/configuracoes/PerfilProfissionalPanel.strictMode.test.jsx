import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PerfilProfissionalPanel } from "./PerfilProfissionalPanel";

// Garante que a trava de carga de loadPerfil não deixa o "carregando" preso em React.StrictMode
// (o efeito roda duas vezes ao montar).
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

const esqueleto = () => document.querySelector(".animate-pulse");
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

describe("PerfilProfissionalPanel em StrictMode: o carregando desliga", () => {
  it("carga lenta: mostra o esqueleto, depois os dados, sem esqueleto e com uma só consulta", async () => {
    let resolver;
    mocks.buscar.mockReturnValue(
      new Promise((resolve) => {
        resolver = resolve;
      }),
    );
    strict(<PerfilProfissionalPanel modal />);

    expect(esqueleto()).not.toBeNull();
    expect(screen.queryByLabelText(/^Nome completo/)).not.toBeInTheDocument();
    resolver(PERFIL);

    expect(await screen.findByLabelText(/^Nome completo/)).toHaveValue(
      "Maria Souza",
    );
    expect(esqueleto()).toBeNull();
    expect(mocks.buscar).toHaveBeenCalledTimes(1);
  });

  it("falha na carga e Tentar novamente carrega os dados (a trava não bloqueia a nova tentativa)", async () => {
    mocks.buscar
      .mockRejectedValueOnce(new Error("Servidor fora do ar"))
      .mockResolvedValue(PERFIL);
    strict(<PerfilProfissionalPanel modal />);

    expect(await screen.findByText("Servidor fora do ar")).toBeInTheDocument();
    expect(esqueleto()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(await screen.findByLabelText(/^Nome completo/)).toHaveValue(
      "Maria Souza",
    );
    expect(esqueleto()).toBeNull();
    expect(mocks.buscar).toHaveBeenCalledTimes(2);
  });

  it("colaborador sem rede: mostra os dados na hora e não consulta o servidor", async () => {
    strict(
      <PerfilProfissionalPanel
        modal
        readOnly
        isSelf={false}
        colaborador={{
          id: "r1",
          nomeCompleto: "Dra. Camila",
          roleName: "médica",
          perfilAcessoNome: "Clínico",
        }}
      />,
    );

    expect(await screen.findByLabelText(/^Nome completo/)).toHaveValue(
      "Dra. Camila",
    );
    await waitFor(() => expect(esqueleto()).toBeNull());
    expect(mocks.buscar).not.toHaveBeenCalled();
  });
});
