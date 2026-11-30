import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OrgProvider, useOrg } from "../../contexts/OrgContext";
import { useContextoOrgMe } from "./useContextoOrgMe";

const ORG = "330e8b5c-8687-48dd-a534-d12aea1d5cd7";
const OUTRA = "d0000000-0000-0000-0000-0000000000aa";

vi.mock("../../services/api.js", () => ({
  setOrgId: vi.fn(),
  getOrgId: () => "",
  authHeadersForFetch: vi.fn(async () => ({
    Authorization: "Bearer t",
    "X-Org-Id": "org",
  })),
}));

const visto = { org: null };
function Painel() {
  useContextoOrgMe({ authReady: true, isLoggedIn: true });
  // eslint-disable-next-line react-hooks/immutability -- o teste guarda o valor do contexto num objeto para conferir depois
  visto.org = useOrg();
  return null;
}
const flush = () =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
const resp = (body) => ({ ok: true, status: 200, json: async () => body });
const tira = (o) => ({
  contextStatus: o.contextStatus,
  roleUserId: o.roleUserId,
  roleNome: o.roleNome,
  perfilNome: o.perfilNome,
  papel: o.papel,
  permissoes: o.permissoes,
  apareceNaAgenda: o.apareceNaAgenda,
  fusoHorario: o.fusoHorario,
});

async function montar(fetchImpl) {
  localStorage.setItem("procedi_org_id", ORG);
  vi.stubGlobal("fetch", vi.fn(fetchImpl));
  render(
    <OrgProvider>
      <Painel />
    </OrgProvider>,
  );
  await flush();
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("useContextoOrgMe (rede, original)", () => {
  it("grava no contexto o que o /me devolve", async () => {
    await montar(async () =>
      resp({
        organizacaoId: ORG,
        fusoHorario: "America/Sao_Paulo",
        roleUserId: "v",
        roleNome: "Dono",
        perfilAcessoNome: "Dono da Clinica",
        perfilAcessoCodigo: "DONO",
        permissoes: ["A"],
        apareceNaAgenda: true,
      }),
    );
    expect(tira(visto.org)).toEqual({
      contextStatus: "ready",
      roleUserId: "v",
      roleNome: "",
      perfilNome: "Dono da Clinica",
      papel: "DONO",
      permissoes: ["A"],
      apareceNaAgenda: true,
      fusoHorario: "America/Sao_Paulo",
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe("/api/auth/me");
    expect(fetch.mock.calls[0][1].credentials).toBe("include");
    expect(fetch.mock.calls[0][1].headers).toEqual({
      Authorization: "Bearer t",
      "X-Org-Id": "org",
    });
  });

  it("sem os campos opcionais usa os vazios e o role como nome e papel", async () => {
    await montar(async () =>
      resp({
        organizacaoId: ORG,
        fusoHorario: "America/Sao_Paulo",
        role: "RECEPCAO",
      }),
    );
    expect(tira(visto.org)).toMatchObject({
      contextStatus: "ready",
      roleUserId: "",
      roleNome: "RECEPCAO",
      perfilNome: "",
      papel: "RECEPCAO",
      permissoes: [],
      fusoHorario: "America/Sao_Paulo",
    });
  });

  it("sem fuso usa o padrao e registra o erro", async () => {
    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    await montar(async () =>
      resp({
        organizacaoId: ORG,
        perfilAcessoNome: "x",
        roleNome: "y",
        role: "ADMIN",
      }),
    );
    expect(tira(visto.org)).toMatchObject({
      contextStatus: "ready",
      roleNome: "ADMIN",
      perfilNome: "x",
      papel: "NIVEL_5",
      fusoHorario: "America/Sao_Paulo",
    });
    expect(erro).toHaveBeenCalledTimes(1);
    expect(erro.mock.calls[0][0]).toBe(
      "[useContextoOrgMe] /me sem fusoHorario; usando o fuso padrão",
    );
  });

  it.each([
    [
      "resposta com erro",
      async () => ({ ok: false, status: 500, json: async () => ({}) }),
    ],
    ["clinica diferente da ativa", async () => resp({ organizacaoId: OUTRA })],
  ])("%s: limpa tudo e fica em erro", async (_nome, impl) => {
    await montar(impl);
    expect(tira(visto.org)).toEqual({
      contextStatus: "error",
      roleUserId: "",
      roleNome: "",
      perfilNome: "",
      papel: null,
      permissoes: [],
      apareceNaAgenda: null,
      fusoHorario: null,
    });
  });

  it("troca de clinica com erro limpa o que a anterior tinha gravado", async () => {
    await montar(async () =>
      resp({
        organizacaoId: ORG,
        fusoHorario: "America/Sao_Paulo",
        roleUserId: "v",
        role: "ADMIN",
        perfilAcessoNome: "Perfil",
        permissoes: ["A"],
        apareceNaAgenda: true,
      }),
    );
    expect(visto.org.perfilNome).toBe("Perfil");
    fetch.mockImplementation(async () => ({
      ok: false,
      status: 500,
      json: async () => ({}),
    }));
    act(() => visto.org.setOrgId(OUTRA));
    await flush();
    expect(tira(visto.org)).toEqual({
      contextStatus: "error",
      roleUserId: "",
      roleNome: "",
      perfilNome: "",
      papel: null,
      permissoes: [],
      apareceNaAgenda: null,
      fusoHorario: null,
    });
  });

  it("recarga silenciosa da mesma clinica com erro mantem o que ja estava", async () => {
    await montar(async () =>
      resp({
        organizacaoId: ORG,
        fusoHorario: "America/Sao_Paulo",
        role: "ADMIN",
        perfilAcessoNome: "Perfil",
        permissoes: ["A"],
      }),
    );
    fetch.mockImplementation(async () => ({
      ok: false,
      status: 500,
      json: async () => ({}),
    }));
    act(() => visto.org.recarregarContextoOrg());
    await flush();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(tira(visto.org)).toMatchObject({
      contextStatus: "ready",
      roleNome: "ADMIN",
      perfilNome: "Perfil",
      permissoes: ["A"],
    });
  });
});
