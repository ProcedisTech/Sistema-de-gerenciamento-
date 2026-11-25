// Contrato do criar acesso contra a captura do Lote 0: ordem das chamadas, corpo e mensagem em cada falha.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dobles = vi.hoisted(() => ({
  ordem: [],
  signUp: vi.fn(),
  equipeCreate: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => {
  const auth = { signUp: (...args) => dobles.signUp(...args) };
  return { createClient: () => ({ auth }) };
});
vi.mock("../../services/api", async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, equipeApi: { create: dobles.equipeCreate } };
});

import { criarAcessoConvite } from "./criarAcessoConvite";

const dados = {
  nome: "Dra. Ana Silva",
  email: "ana.silva@clinica.com",
  senha: "senhaSegura123",
  telefone: "+5511987654321",
  cpf: "529.982.247-25",
  roleId: "r1",
  uf: "",
  cep: "",
  ...Object.fromEntries(
    ["logradouro", "numero", "complemento", "bairro", "cidade"].map((campo) => [
      campo,
      "",
    ]),
  ),
  dataNascimento: "1990-05-15",
  estadoCivilId: "civil",
  especialidades: [],
};
const toast = { success: vi.fn(), error: vi.fn() };
let rede;
const respostaSemCorpo = async () => {
  throw new Error("sem corpo");
};
const resposta = (status, corpo) => ({
  status,
  ok: status >= 200 && status < 300,
  json: corpo === undefined ? respostaSemCorpo : async () => corpo,
});
const rodar = () =>
  criarAcessoConvite({ toast, dados, perfilAcessoId: "clinico" });
const registrar = (passo, retorno) => async () => {
  dobles.ordem.push(passo);
  return retorno;
};

beforeEach(() => {
  dobles.ordem.length = 0;
  dobles.signUp.mockImplementation(
    registrar("signUp", {
      error: null,
      data: { session: { access_token: "tok" }, user: { id: "u-1" } },
    }),
  );
  dobles.equipeCreate.mockImplementation(registrar("equipe", {}));
  rede = vi.fn(registrar("completar", resposta(200, {})));
  // A rota do desfazer (D6) responde 204 aqui; os passos antigos continuam em `rede`.
  const desfazer = /desfazer-conta-convite$/;
  vi.stubGlobal("fetch", (url, init) =>
    desfazer.test(String(url))
      ? Promise.resolve(resposta(204))
      : rede(url, init),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("criarAcessoConvite contra a captura", () => {
  it("sucesso: signUp, completar-perfil e equipe, nesta ordem, com o corpo e o token da captura", async () => {
    await expect(rodar()).resolves.toEqual({});
    expect(dobles.ordem).toEqual(["signUp", "completar", "equipe"]);
    expect(dobles.signUp).toHaveBeenCalledWith({
      email: "ana.silva@clinica.com",
      password: "senhaSegura123",
      options: { data: { nome_completo: "Dra. Ana Silva" } },
    });
    const [url, init] = rede.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/auth\/completar-perfil$/);
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer tok");
    expect(JSON.parse(init.body)).toEqual({
      nomeCompleto: "Dra. Ana Silva",
      email: "ana.silva@clinica.com",
      telefone: "+5511987654321",
      cpf: "529.982.247-25",
      dataNascimento: "1990-05-15",
      estadoCivilId: "civil",
      cep: null,
      logradouro: null,
      numero: null,
      complemento: null,
      bairro: null,
      cidade: null,
      uf: null,
      especialidades: [],
    });
    expect(dobles.equipeCreate).toHaveBeenCalledWith({
      usuarioId: "u-1",
      roleId: "r1",
      perfilAcessoId: "clinico",
    });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("sem sessão no signUp: completar-perfil segue sem Authorization e o fluxo continua", async () => {
    dobles.signUp.mockResolvedValue({
      data: { user: { id: "u-1" }, session: null },
      error: null,
    });
    await expect(rodar()).resolves.toEqual({});
    expect(rede.mock.calls[0][1].headers.Authorization).toBeUndefined();
    expect(dobles.equipeCreate).toHaveBeenCalledTimes(1);
  });

  it("409 do CPF: devolve a mensagem do servidor, sem toast e sem passo 3", async () => {
    rede.mockResolvedValue(
      resposta(409, { message: "CPF já existe no servidor." }),
    );
    await expect(rodar()).resolves.toEqual({
      cpfRepetido: "CPF já existe no servidor.",
    });
    expect(dobles.equipeCreate).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("409 sem mensagem usa a frase padrão do CPF", async () => {
    rede.mockResolvedValue(resposta(409, {}));
    await expect(rodar()).resolves.toEqual({
      cpfRepetido: "Já existe um usuário cadastrado com este CPF.",
    });
  });

  it("falha do passo 1: toast com o texto do Supabase, nada ao servidor", async () => {
    dobles.signUp.mockResolvedValue({
      data: {},
      error: new Error("User already registered"),
    });
    await expect(rodar()).rejects.toThrow("User already registered");
    expect(toast.error).toHaveBeenCalledWith("User already registered");
    expect(rede).not.toHaveBeenCalled();
  });

  it("passo 1 sem id de usuário: toast da captura", async () => {
    dobles.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: null,
    });
    await expect(rodar()).rejects.toThrow();
    expect(toast.error).toHaveBeenCalledWith(
      "Falha ao obter ID do novo usuário no Supabase.",
    );
    expect(rede).not.toHaveBeenCalled();
  });

  it("falha 500 no passo 2 com mensagem: toast com a mensagem, sem passo 3, erro relançado", async () => {
    rede.mockResolvedValue(
      resposta(500, { message: "Erro interno ao completar perfil" }),
    );
    await expect(rodar()).rejects.toThrow("Erro interno ao completar perfil");
    expect(toast.error).toHaveBeenCalledWith(
      "Erro interno ao completar perfil",
    );
    expect(dobles.equipeCreate).not.toHaveBeenCalled();
  });

  it("falha 500 no passo 2 sem corpo: frase que admite a conta criada", async () => {
    rede.mockResolvedValue(resposta(500));
    await expect(rodar()).rejects.toThrow();
    expect(toast.error).toHaveBeenCalledWith(
      "Usuário criado no Supabase, mas erro ao completar perfil no backend.",
    );
  });

  it("falha no passo 3: toast com a mensagem do erro, erro relançado", async () => {
    dobles.equipeCreate.mockRejectedValue(
      new Error("Falha ao vincular a pessoa à equipe"),
    );
    await expect(rodar()).rejects.toThrow(
      "Falha ao vincular a pessoa à equipe",
    );
    expect(toast.error).toHaveBeenCalledWith(
      "Falha ao vincular a pessoa à equipe",
    );
    expect(dobles.ordem).toEqual(["signUp", "completar"]);
  });

  it("passo 3 com o perfil desativado: mostra a mensagem do servidor", async () => {
    dobles.equipeCreate.mockRejectedValue(
      new Error("Perfil de acesso inativo"),
    );
    await expect(rodar()).rejects.toThrow("Perfil de acesso inativo");
    expect(toast.error).toHaveBeenCalledWith("Perfil de acesso inativo");
  });

  it("passo 3 sem mensagem: o toast é o texto de carga da captura (herdado)", async () => {
    dobles.equipeCreate.mockRejectedValue(new Error(""));
    await expect(rodar()).rejects.toThrow();
    expect(toast.error).toHaveBeenCalledWith(
      "Não foi possível carregar. Tente recarregar a página.",
    );
  });
});
