// Desfazer da conta criada no convite (D6): quando a rota é chamada, com qual token e o que a tela mostra.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ signUp: vi.fn(), equipeCreate: vi.fn() }));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { signUp: mocks.signUp } }),
}));
vi.mock("../../services/api", async (importOriginal) => ({
  ...(await importOriginal()),
  equipeApi: { create: mocks.equipeCreate },
}));

import { criarAcessoConvite } from "./criarAcessoConvite";

const TEXTO_APROVADO =
  "Não foi possível concluir o convite, e este e-mail ficou reservado. Peça ao suporte do Procedi para liberá-lo antes de tentar de novo.";
const dados = {
  nome: "Dra. Ana Silva",
  email: "ana.silva@clinica.com",
  senha: "senhaSegura123",
  telefone: "",
  cpf: "529.982.247-25",
  dataNascimento: "1990-05-15",
  estadoCivilId: "civil",
  especialidades: [],
  roleId: "r1",
};
const toast = { success: vi.fn(), error: vi.fn() };
let fetchMock;
let respostaDesfazer;
const rodar = () =>
  criarAcessoConvite({ dados, perfilAcessoId: "clinico", toast });
const chamadasDesfazer = () =>
  fetchMock.mock.calls.filter(([url]) =>
    /desfazer-conta-convite$/.test(String(url)),
  );

beforeEach(() => {
  respostaDesfazer = async () => ({ ok: true, status: 204 });
  mocks.signUp.mockResolvedValue({
    data: { user: { id: "u-1" }, session: { access_token: "tok-novo" } },
    error: null,
  });
  mocks.equipeCreate.mockResolvedValue({});
  fetchMock = vi.fn(async (url) =>
    /desfazer-conta-convite$/.test(String(url))
      ? respostaDesfazer()
      : { ok: true, status: 200, json: async () => ({}) },
  );
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("criarAcessoConvite: desfazer da conta criada", () => {
  it("1. tudo certo: a rota do desfazer não é chamada", async () => {
    await expect(rodar()).resolves.toEqual({});
    expect(chamadasDesfazer()).toHaveLength(0);
  });

  it("2. passo 3 falha, desfazer 204: Bearer da conta nova, mensagem da falha, erro relançado", async () => {
    mocks.equipeCreate.mockRejectedValue(
      new Error("Falha ao vincular a pessoa à equipe"),
    );
    await expect(rodar()).rejects.toThrow(
      "Falha ao vincular a pessoa à equipe",
    );
    const chamadas = chamadasDesfazer();
    expect(chamadas).toHaveLength(1);
    const [, init] = chamadas[0];
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer tok-novo");
    expect(init.body).toBeUndefined();
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith(
      "Falha ao vincular a pessoa à equipe",
    );
  });

  it("3. passo 3 falha, desfazer 502: toast com o texto aprovado, erro relançado", async () => {
    mocks.equipeCreate.mockRejectedValue(
      new Error("Falha ao vincular a pessoa à equipe"),
    );
    respostaDesfazer = async () => ({ ok: false, status: 502 });
    await expect(rodar()).rejects.toThrow(
      "Falha ao vincular a pessoa à equipe",
    );
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith(TEXTO_APROVADO);
  });

  it("4. sem token e passo 2 falha: rota não chamada, toast com o texto aprovado", async () => {
    mocks.signUp.mockResolvedValue({
      data: { user: { id: "u-1" }, session: null },
      error: null,
    });
    fetchMock.mockImplementation(async () => ({
      ok: false,
      status: 500,
      json: async () => ({ message: "Erro interno" }),
    }));
    await expect(rodar()).rejects.toThrow("Erro interno");
    expect(chamadasDesfazer()).toHaveLength(0);
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith(TEXTO_APROVADO);
  });

  it("5. passo 1 falha: nada a desfazer, mensagem de hoje", async () => {
    mocks.signUp.mockResolvedValue({
      data: {},
      error: new Error("User already registered"),
    });
    await expect(rodar()).rejects.toThrow("User already registered");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith("User already registered");
  });

  it("6. 409 de CPF com desfazer 204: devolve cpfRepetido, sem toast", async () => {
    fetchMock.mockImplementation(async (url) =>
      /desfazer-conta-convite$/.test(String(url))
        ? { ok: true, status: 204 }
        : {
            ok: false,
            status: 409,
            json: async () => ({ message: "CPF já existe no servidor." }),
          },
    );
    await expect(rodar()).resolves.toEqual({
      cpfRepetido: "CPF já existe no servidor.",
    });
    expect(chamadasDesfazer()).toHaveLength(1);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("7. 409 de CPF com desfazer falhando na rede: devolve cpfRepetido e toast com o texto aprovado", async () => {
    fetchMock.mockImplementation(async (url) => {
      if (/desfazer-conta-convite$/.test(String(url)))
        throw new TypeError("Failed to fetch");
      return {
        ok: false,
        status: 409,
        json: async () => ({ message: "CPF já existe no servidor." }),
      };
    });
    await expect(rodar()).resolves.toEqual({
      cpfRepetido: "CPF já existe no servidor.",
    });
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith(TEXTO_APROVADO);
  });
});
