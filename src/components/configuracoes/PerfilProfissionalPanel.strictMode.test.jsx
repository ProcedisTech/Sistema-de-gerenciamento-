import React from "react";
import { render, screen } from "@testing-library/react";
import { cleanup, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PerfilProfissionalPanel } from "./PerfilProfissionalPanel";

// A trava de carga de loadPerfil não pode deixar o "carregando" preso em StrictMode,
// onde o efeito de montagem roda duas vezes.
const dado = vi.hoisted(() => ({
  ler: vi.fn(),
  lerAssinatura: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  perfilApi: {
    ...Object.fromEntries(
      ["uploadFoto", "atualizar", "salvarAssinatura"].map((n) => [n, vi.fn()]),
    ),
    buscar: (...argumentos) => dado.ler(...argumentos),
    buscarAssinatura: (...argumentos) => dado.lerAssinatura(...argumentos),
  },
  getApiErrorToastMessage: (falha, reserva) => falha?.message || reserva,
}));

vi.mock("../../contexts/useToast.js", () => {
  const aviso = { success: vi.fn(), error: vi.fn() };
  aviso.warning = vi.fn();
  aviso.info = vi.fn();
  return { useToast: () => aviso };
});
vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ pronto: true, fuso: "America/Sao_Paulo" }),
}));
vi.mock("../../hooks/useEstadosCivis.js", () => ({
  useEstadosCivis: () => ({
    reload: vi.fn(),
    error: undefined,
    loading: false,
    estadosCivis: [{ nome: "Solteiro(a)", id: "civil" }],
  }),
}));
vi.mock("../journey/Step4LGPD.jsx", () => ({
  SignatureFullscreenModal: () => null,
}));

const PERFIL = Object.fromEntries([
  ["id", "user-id"],
  ["nomeCompleto", "Maria Souza"],
  ["apelido", "Maria"],
  ["telefone", "11988887777"],
  ["fotoUrl", null],
  ["statusPresenca", "online"],
  ["cpf", "529.982.247-25"],
  ["dataNascimento", "1990-05-15"],
  ["estadoCivilId", "civil"],
  ["cep", "01310000"],
  ["logradouro", "Avenida Paulista"],
  ["numero", "1000"],
  ["complemento", ""],
  ["bairro", "Bela Vista"],
  ["cidade", "São Paulo"],
  ["uf", "SP"],
]);

const carregando = () => document.querySelector(".animate-pulse");
const emStrictMode = (arvore) =>
  render(<React.StrictMode>{arvore}</React.StrictMode>);
const campoNome = () => screen.findByLabelText(/^Nome completo/);

const midiaFalsa = (media) => ({
  media,
  matches: !1,
  addEventListener() {},
  removeEventListener() {},
});

beforeEach(() => {
  window.matchMedia = vi.fn(midiaFalsa);
  dado.ler.mockReset().mockResolvedValue(PERFIL);
  dado.lerAssinatura.mockReset().mockResolvedValue({ assinaturaPadrao: null });
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(cleanup);
afterEach(vi.unstubAllGlobals);

describe("PerfilProfissionalPanel em StrictMode: o carregando desliga", () => {
  it("carga lenta: mostra o esqueleto, depois os dados, sem esqueleto e com uma só consulta", async () => {
    let entregar;
    dado.ler.mockReturnValue(new Promise((ok) => (entregar = ok)));
    emStrictMode(<PerfilProfissionalPanel modal />);

    expect(carregando()).not.toBeNull();
    expect(screen.queryByLabelText(/^Nome completo/)).toBeNull();
    entregar(PERFIL);

    expect(await campoNome()).toHaveValue("Maria Souza");
    expect(carregando()).toBeNull();
    expect(dado.ler).toHaveBeenCalledTimes(1);
  });

  it("falha na carga e Tentar novamente carrega os dados (a trava não bloqueia a nova tentativa)", async () => {
    dado.ler
      .mockRejectedValueOnce(new Error("Servidor fora do ar"))
      .mockResolvedValue(PERFIL);
    emStrictMode(<PerfilProfissionalPanel modal />);

    expect(await screen.findByText("Servidor fora do ar")).toBeVisible();
    expect(carregando()).toBeNull();
    const repetir = screen.getByRole("button", { name: "Tentar novamente" });
    fireEvent.click(repetir);

    expect(await campoNome()).toHaveValue("Maria Souza");
    expect(carregando()).toBeNull();
    expect(dado.ler).toHaveBeenCalledTimes(2);
  });

  it("colaborador sem rede: mostra os dados na hora e não consulta o servidor", async () => {
    const alvo = {
      id: "r1",
      nomeCompleto: "Dra. Camila",
      roleName: "médica",
      perfilAcessoNome: "Clínico",
    };
    const somenteLeitura = { readOnly: true, isSelf: false };
    emStrictMode(
      <PerfilProfissionalPanel {...somenteLeitura} colaborador={alvo} modal />,
    );

    expect(await campoNome()).toHaveValue("Dra. Camila");
    await waitFor(() => expect(carregando()).toBeNull());
    expect(dado.ler).not.toHaveBeenCalled();
  });
});
