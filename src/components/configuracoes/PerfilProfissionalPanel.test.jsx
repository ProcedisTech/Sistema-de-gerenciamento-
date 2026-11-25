import React from "react";
import { render, screen } from "@testing-library/react";
import { cleanup, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PerfilProfissionalPanel } from "./PerfilProfissionalPanel";

const api = vi.hoisted(() => ({
  aviso: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  ler: vi.fn(),
  gravar: vi.fn(),
  enviarFoto: vi.fn(),
  lerAssinatura: vi.fn(),
  gravarAssinatura: vi.fn(),
}));

vi.mock("../../services/api", () => {
  const ponte =
    (nome) =>
    (...argumentos) =>
      api[nome](...argumentos);
  return {
    perfilApi: {
      buscar: ponte("ler"),
      atualizar: ponte("gravar"),
      uploadFoto: ponte("enviarFoto"),
      buscarAssinatura: ponte("lerAssinatura"),
      salvarAssinatura: ponte("gravarAssinatura"),
    },
    getApiErrorToastMessage: (falha, reserva) => falha?.message || reserva,
  };
});

vi.mock("../../contexts/useToast.js", () => ({ useToast: () => api.aviso }));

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

const porRotulo = (texto) => new RegExp(`^${texto}`);
const campo = (texto) => screen.getByLabelText(porRotulo(texto));
const aguardarCampo = (texto) => screen.findByLabelText(porRotulo(texto));
const clicarSalvar = () =>
  fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
const pressionado = (nome) =>
  screen.getByRole("button", { name: nome }).getAttribute("aria-pressed");

const midiaFalsa = (media) => ({
  media,
  matches: !1,
  addEventListener() {},
  removeEventListener() {},
});

beforeEach(() => {
  window.matchMedia = vi.fn(midiaFalsa);
  api.ler.mockReset().mockResolvedValue(PERFIL);
  api.gravar
    .mockReset()
    .mockImplementation(async (enviado) => ({ id: "user-id", ...enviado }));
  api.lerAssinatura.mockReset().mockResolvedValue({ assinaturaPadrao: null });
  api.gravarAssinatura.mockReset().mockResolvedValue({});
  api.enviarFoto.mockReset();
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(cleanup);
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("PerfilProfissionalPanel", () => {
  it("carrega o perfil próprio e preenche o formulário", async () => {
    render(<PerfilProfissionalPanel modal />);

    expect(await aguardarCampo("Nome completo")).toHaveValue("Maria Souza");
    expect(campo("Telefone / WhatsApp")).toHaveValue("(11) 98888-7777");
    expect(campo("CPF")).toHaveValue("529.982.247-25");
    expect(campo("Data de nascimento")).toHaveValue("15/05/1990");
    expect(screen.getByText(/^\d+ anos$/)).toBeInTheDocument();
    expect(pressionado("Online")).toBe("true");
    expect(api.ler).toHaveBeenCalledTimes(1);
    expect(api.lerAssinatura).toHaveBeenCalledTimes(1);
  });

  it("barra o salvamento sem os obrigatórios e mostra um aviso por campo", async () => {
    render(<PerfilProfissionalPanel modal />);
    const nome = await aguardarCampo("Nome completo");
    fireEvent.change(nome, { target: { value: "  " } });
    fireEvent.change(campo("Telefone / WhatsApp"), { target: { value: "" } });
    clicarSalvar();

    expect(await screen.findByText("Nome é obrigatório.")).toBeVisible();
    expect(screen.getByText("Telefone é obrigatório.")).toBeVisible();
    expect(nome).toHaveAttribute("aria-invalid", "true");
    expect(api.gravar).not.toHaveBeenCalled();
  });

  it("salva com os textos aparados, só dígitos e avisa o pai com a resposta do servidor", async () => {
    const avisarPai = vi.fn();
    render(<PerfilProfissionalPanel onPerfilAtualizado={avisarPai} modal />);
    fireEvent.change(await aguardarCampo("Nome completo"), {
      target: { value: "  Maria Silva  " },
    });
    clicarSalvar();

    await waitFor(() => expect(api.gravar).toHaveBeenCalledTimes(1));
    expect(api.gravar.mock.calls[0][0]).toMatchObject({
      statusPresenca: "online",
      cep: "01310000",
      nomeCompleto: "Maria Silva",
      estadoCivilId: "civil",
      telefone: "11988887777",
      dataNascimento: "1990-05-15",
      cpf: "52998224725",
    });
    await waitFor(() => expect(avisarPai).toHaveBeenCalledTimes(1));
    expect(avisarPai.mock.calls[0][0]).toMatchObject({
      nomeCompleto: "Maria Silva",
      id: "user-id",
    });
    expect(api.aviso.success).toHaveBeenCalledWith("Perfil salvo com sucesso.");
    expect(api.ler).toHaveBeenCalledTimes(1);
  });

  it("salva o endereço com cada campo aparado e o CEP só com dígitos (corpo exato)", async () => {
    api.ler.mockResolvedValue({ ...PERFIL, cep: "01310-000" });
    render(<PerfilProfissionalPanel modal />);
    await aguardarCampo("Nome completo");
    expect(campo("Estado civil")).toHaveValue("civil");
    const preencher = (parte, value) =>
      fireEvent.change(document.getElementById(`patient-endereco-${parte}`), {
        target: { value },
      });
    const sujos = {
      logradouro: "  Avenida Paulista ",
      numero: " 1000 ",
      complemento: "  Sala 2 ",
      bairro: " Bela Vista  ",
      cidade: " São Paulo ",
      uf: "SP",
    };
    Object.entries(sujos).forEach(([parte, valor]) => preencher(parte, valor));
    clicarSalvar();

    await waitFor(() => expect(api.gravar).toHaveBeenCalledTimes(1));
    expect(api.gravar.mock.calls[0][0]).toEqual({
      uf: "SP",
      cidade: "São Paulo",
      bairro: "Bela Vista",
      complemento: "Sala 2",
      numero: "1000",
      logradouro: "Avenida Paulista",
      cep: "01310000",
      cpf: "52998224725",
      fotoUrl: "",
      apelido: "Maria",
      telefone: "11988887777",
      nomeCompleto: "Maria Souza",
      dataNascimento: "1990-05-15",
      estadoCivilId: "civil",
      statusPresenca: "online",
    });
  });

  it("sem estado civil, o rótulo aponta para o seletor e o erro some ao escolher", async () => {
    api.ler.mockResolvedValue({ ...PERFIL, estadoCivilId: "" });
    render(<PerfilProfissionalPanel modal />);
    await aguardarCampo("Nome completo");
    clicarSalvar();
    expect(
      await screen.findByText("Estado civil é obrigatório."),
    ).toBeVisible();
    expect(api.gravar).not.toHaveBeenCalled();
    fireEvent.change(campo("Estado civil"), { target: { value: "civil" } });
    expect(screen.queryByText("Estado civil é obrigatório.")).toBeNull();
  });

  it("fora do modo janela, recarrega o perfil em silêncio depois de salvar", async () => {
    render(<PerfilProfissionalPanel />);
    await aguardarCampo("Nome completo");
    clicarSalvar();

    await waitFor(() => expect(api.gravar).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(api.ler).toHaveBeenCalledTimes(2));
  });

  it("409 vira aviso de CPF repetido e destaca o campo", async () => {
    const duplicado = new Error("qualquer");
    duplicado.status = 409;
    api.gravar.mockRejectedValue(duplicado);
    render(<PerfilProfissionalPanel modal />);
    await aguardarCampo("Nome completo");
    clicarSalvar();

    expect(
      await screen.findByText("Já existe um usuário cadastrado com este CPF."),
    ).toBeInTheDocument();
    expect(api.aviso.error).toHaveBeenCalledWith(
      "Já existe um usuário cadastrado com este CPF.",
    );
    expect(campo("CPF")).toBeEnabled();
    expect(campo("CPF")).toHaveAttribute("aria-invalid", "true");
  });

  it("status de presença desconhecido vira offline", async () => {
    api.ler.mockResolvedValue({ ...PERFIL, statusPresenca: "ausente" });
    render(<PerfilProfissionalPanel modal />);
    await aguardarCampo("Nome completo");

    expect(pressionado("Offline")).toBe("true");
    expect(pressionado("Online")).toBe("false");
  });

  it("para outra pessoa mostra os dados recebidos sem consultar o servidor", async () => {
    const pessoa = {
      perfilAcessoNome: "Clínico",
      roleName: "médica",
      nomeCompleto: "Dra. Camila",
      id: "r1",
    };
    render(
      <PerfilProfissionalPanel
        modal
        {...{ readOnly: true, isSelf: false }}
        colaborador={pessoa}
      />,
    );

    expect(await aguardarCampo("Nome completo")).toHaveValue("Dra. Camila");
    expect(screen.getByText("Médica")).toBeInTheDocument();
    expect(api.ler).not.toHaveBeenCalled();
    expect(api.lerAssinatura).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("button", { name: "Salvar alterações" }),
    ).toBeNull();
  });

  it("monta dentro de React.StrictMode e carrega uma vez por montagem efetiva", async () => {
    render(
      <React.StrictMode>
        <PerfilProfissionalPanel modal />
      </React.StrictMode>,
    );

    expect(await aguardarCampo("Nome completo")).toHaveValue("Maria Souza");
    expect(api.ler).toHaveBeenCalledTimes(1);
    expect(api.lerAssinatura).toHaveBeenCalledTimes(1);
  });
});
