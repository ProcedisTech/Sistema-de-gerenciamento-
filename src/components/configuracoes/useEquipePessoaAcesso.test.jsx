// Hook useEquipePessoaAcesso: rascunho de cargo/perfil/funções, sujeira (isAccessDirty), troca de
// perfil, salvar cargo, salvar acesso e a decisão "perfil existente" x "perfil novo".
import { StrictMode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  atualizar: vi.fn(),
  criar: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  authHeadersForFetch: async () => ({ "X-Org-Id": "1" }),
}));
vi.mock("./gestaoUsuariosUtils", () => ({
  atualizarPermissoesDoPerfil: mocks.atualizar,
  criarPerfilComPermissoes: mocks.criar,
}));

import { useEquipePessoaAcesso } from "./useEquipePessoaAcesso";

const PERMISSOES = [
  { permissaoId: 1, codigo: "PACIENTE_VER", nome: "Ver pacientes" },
  { permissaoId: 2, codigo: "PACIENTE_EDITAR", nome: "Editar pacientes" },
  { permissaoId: 3, codigo: "AGENDA_VER", nome: "Ver agenda" },
];
const PERFIL_A = {
  id: "pa",
  codigo: "A",
  nome: "Perfil A",
  organizacaoSaudeId: 1,
};
const PERFIL_B = {
  id: "pb",
  codigo: "B",
  nome: "Perfil B",
  organizacaoSaudeId: 1,
};
const MODELO = { id: "pm", codigo: "M", nome: "Modelo M" };
const PESSOA = {
  id: "ru-2",
  roleId: "r1",
  perfilAcessoId: "pa",
  usuarioNome: "Ana",
};

let corpos;
let chamadas;
let falhas;
let esperas;

function instalarFetch() {
  chamadas = [];
  globalThis.fetch = vi.fn(async (url, opcoes) => {
    chamadas.push({ url, opcoes });
    const id = /perfis-acesso\/(.+)\/permissoes$/.exec(url)?.[1];
    if (esperas[id]) await esperas[id];
    return { ok: !falhas.has(id), json: async () => corpos[id] };
  });
}

const montar = (extra = {}, envolver) => {
  const props = {
    pessoa: PESSOA,
    pessoas: [PESSOA],
    escopo: "esc-1",
    owner: false,
    canManageUsers: true,
    canEditPerfis: true,
    perfil: PERFIL_A,
    perfisAcesso: [PERFIL_A, PERFIL_B, MODELO],
    permissoes: PERMISSOES,
    permissoesPerfil: [1, 3],
    effectiveIds: [],
    fetchHeaders: undefined,
    onSalvarAcesso: vi.fn().mockResolvedValue(undefined),
    onPerfilCriado: vi.fn(),
    ...extra,
  };
  const r = renderHook(() => useEquipePessoaAcesso(props), {
    wrapper: envolver,
  });
  return { ...r, props };
};
const h = (r) => r.result.current;

beforeEach(() => {
  corpos = { pa: [1, 3], pb: [2], pm: [1, 2, 3] };
  falhas = new Set();
  esperas = {};
  instalarFetch();
  mocks.atualizar.mockReset().mockResolvedValue(undefined);
  mocks.criar.mockReset().mockResolvedValue({ id: "novo" });
});
afterEach(() => vi.useRealTimers());

describe("isAccessDirty e rascunho", () => {
  it("começa limpo, com o rascunho igual à pessoa", () => {
    const r = montar();
    expect(h(r).isAccessDirty).toBe(false);
    expect(h(r).isCargoDirty).toBe(false);
    expect(h(r).draftRole).toBe("r1");
    expect(h(r).draftPerfil).toBe("pa");
    expect(h(r).permissoesDoNivel).toEqual([1, 3]);
    expect(h(r).diffCalculado.total).toBe(0);
  });

  it("trocar o cargo suja o acesso e o cargo", () => {
    const r = montar();
    act(() => h(r).setDraftRole("r2"));
    expect(h(r).isCargoDirty).toBe(true);
    expect(h(r).isAccessDirty).toBe(true);
  });

  it("marcar uma função suja o acesso e conta a diferença; restaurar limpa", () => {
    const r = montar();
    act(() => h(r).togglePermissao(2, "outros"));
    expect(h(r).isPerfilCustomizado).toBe(true);
    expect(h(r).isAccessDirty).toBe(true);
    expect(h(r).diffCalculado).toMatchObject({
      total: 1,
      adicionadas: 1,
      desmarcadas: 0,
    });
    act(() => h(r).restaurarPerfilBase());
    expect(h(r).isAccessDirty).toBe(false);
  });

  it("desmarcar uma função do perfil conta como desmarcada", () => {
    const r = montar();
    act(() => h(r).togglePermissao(3, "outros"));
    expect(h(r).diffCalculado).toMatchObject({
      total: 1,
      adicionadas: 0,
      desmarcadas: 1,
    });
  });

  it("descartarAcesso volta cargo, perfil e funções", () => {
    const r = montar();
    act(() => {
      h(r).setDraftRole("r2");
      h(r).togglePermissao(2, "outros");
    });
    act(() => h(r).descartarAcesso());
    expect(h(r).isAccessDirty).toBe(false);
    expect(h(r).permissoesDoNivel).toEqual([1, 3]);
  });
});

describe("handleSelectDraftPerfil", () => {
  it("perfil novo: busca as funções, mostra carregando e assume como base", async () => {
    let solta;
    esperas.pb = new Promise((res) => (solta = res));
    const r = montar();
    let p;
    act(() => {
      p = h(r).handleSelectDraftPerfil("pb");
    });
    await waitFor(() => expect(h(r).loadingTemplate).toBe(true));
    expect(
      chamadas[0].url.endsWith("/api/v1/perfis-acesso/pb/permissoes"),
    ).toBe(true);
    expect(chamadas[0].opcoes.credentials).toBe("include");
    expect(chamadas[0].opcoes.headers).toEqual({ "X-Org-Id": "1" });
    solta();
    await act(async () => {
      await p;
    });
    expect(h(r).loadingTemplate).toBe(false);
    expect(h(r).draftPerfil).toBe("pb");
    expect(h(r).permissoesDoNivel).toEqual([2]);
    expect(h(r).originalPermissoesRef.current).toEqual([2]);
    expect(h(r).diffCalculado.total).toBe(0);
    expect(h(r).isAccessDirty).toBe(true);
  });

  it("usa o fetchHeaders recebido, se houver", async () => {
    const fetchHeaders = vi.fn().mockResolvedValue({ Custom: "1" });
    const r = montar({ fetchHeaders });
    await act(async () => {
      await h(r).handleSelectDraftPerfil("pb");
    });
    expect(chamadas[0].opcoes.headers).toEqual({ Custom: "1" });
  });

  it("falha do servidor: permissionError ligado e funções não mudam", async () => {
    falhas.add("pb");
    const r = montar();
    await act(async () => {
      await h(r).handleSelectDraftPerfil("pb");
    });
    expect(h(r).permissionError).toBe(true);
    expect(h(r).loadingTemplate).toBe(false);
    expect(h(r).permissoesDoNivel).toEqual([1, 3]);
  });

  it("resposta que não é lista também é erro", async () => {
    corpos.pb = { content: [2] };
    const r = montar();
    await act(async () => {
      await h(r).handleSelectDraftPerfil("pb");
    });
    expect(h(r).permissionError).toBe(true);
  });

  it("nova escolha limpa o erro da escolha anterior", async () => {
    falhas.add("pb");
    const r = montar();
    await act(async () => {
      await h(r).handleSelectDraftPerfil("pb");
    });
    expect(h(r).permissionError).toBe(true);
    await act(async () => {
      await h(r).handleSelectDraftPerfil("pm");
    });
    expect(h(r).permissionError).toBe(false);
    expect(h(r).permissoesDoNivel).toEqual([1, 2, 3]);
  });

  it("escolher nenhum perfil: zera as funções E a base (a diferença volta a zero)", async () => {
    const r = montar();
    await act(async () => {
      await h(r).handleSelectDraftPerfil("");
    });
    expect(h(r).draftPerfil).toBe("");
    expect(h(r).permissoesDoNivel).toEqual([]);
    expect(h(r).originalPermissoesRef.current).toEqual([]);
    expect(h(r).diffCalculado.total).toBe(0);
    expect(h(r).isPerfilCustomizado).toBe(false);
    expect(chamadas).toHaveLength(0);
  });

  it("escolher nenhum perfil limpa o erro de funções", async () => {
    falhas.add("pb");
    const r = montar();
    await act(async () => {
      await h(r).handleSelectDraftPerfil("pb");
    });
    await act(async () => {
      await h(r).handleSelectDraftPerfil("");
    });
    expect(h(r).permissionError).toBe(false);
  });

  it("voltar ao perfil atual da pessoa usa as funções dela, sem ir à API, e limpa o erro", async () => {
    falhas.add("pb");
    const r = montar();
    await act(async () => {
      await h(r).handleSelectDraftPerfil("pb");
    });
    act(() => h(r).togglePermissao(1, "outros"));
    chamadas.length = 0;
    await act(async () => {
      await h(r).handleSelectDraftPerfil("pa");
    });
    expect(chamadas).toHaveLength(0);
    expect(h(r).permissoesDoNivel).toEqual([1, 3]);
    expect(h(r).originalPermissoesRef.current).toEqual([1, 3]);
    expect(h(r).permissionError).toBe(false);
    expect(h(r).isAccessDirty).toBe(false);
  });

  it("voltar ao perfil atual quando a pessoa tem perfil sem funções: busca na API", async () => {
    corpos.pa = [3];
    const r = montar({ permissoesPerfil: [] });
    await act(async () => {
      await h(r).handleSelectDraftPerfil("pa");
    });
    expect(chamadas).toHaveLength(1);
    expect(h(r).permissoesDoNivel).toEqual([3]);
  });

  it("resposta de uma escolha antiga é descartada", async () => {
    let solta;
    esperas.pb = new Promise((res) => (solta = res));
    const r = montar();
    let lenta;
    act(() => {
      lenta = h(r).handleSelectDraftPerfil("pb");
    });
    await act(async () => {
      await h(r).handleSelectDraftPerfil("pm");
    });
    solta();
    await act(async () => {
      await lenta;
    });
    expect(h(r).draftPerfil).toBe("pm");
    expect(h(r).permissoesDoNivel).toEqual([1, 2, 3]);
    expect(h(r).loadingTemplate).toBe(false);
  });
});

describe("salvar cargo", () => {
  it("grava só o cargo, mostra salvandoCargo e o aviso de sucesso que some em 3 s", async () => {
    vi.useFakeTimers();
    let termina;
    const onSalvarAcesso = vi.fn(() => new Promise((res) => (termina = res)));
    const r = montar({ onSalvarAcesso });
    act(() => h(r).setDraftRole("r2"));
    let p;
    act(() => {
      p = h(r).handleSalvarCargo();
    });
    expect(h(r).salvandoCargo).toBe(true);
    expect(h(r).saving).toBe(false);
    expect(onSalvarAcesso).toHaveBeenCalledWith(PESSOA, {
      roleId: "r2",
      perfilAcessoId: "pa",
    });
    await act(async () => {
      termina();
      await p;
    });
    expect(h(r).salvandoCargo).toBe(false);
    expect(h(r).cargoSalvoSucesso).toBe(true);
    act(() => vi.advanceTimersByTime(3000));
    expect(h(r).cargoSalvoSucesso).toBe(false);
  });

  it("erro: mostra a mensagem, ou o texto padrão", async () => {
    const onSalvarAcesso = vi
      .fn()
      .mockRejectedValueOnce(new Error(""))
      .mockRejectedValue(new Error("x"));
    const r = montar({ onSalvarAcesso });
    act(() => h(r).setDraftRole("r2"));
    await act(async () => {
      await h(r).handleSalvarCargo();
    });
    expect(h(r).saveError).toBe("Não foi possível salvar o cargo.");
    expect(h(r).salvandoCargo).toBe(false);
    expect(h(r).cargoSalvoSucesso).toBe(false);
    await act(async () => {
      await h(r).handleSalvarCargo();
    });
    expect(h(r).saveError).toBe("x");
  });

  it.each([
    ["cargo não mudou", {}, false],
    ["é o Dono", { owner: true }, true],
    ["sem permissão de gerir", { canManageUsers: false }, true],
    ["sem função para salvar", { onSalvarAcesso: undefined }, true],
  ])("não grava quando %s", async (_n, extra, mudaCargo) => {
    const onSalvarAcesso = vi.fn().mockResolvedValue(undefined);
    const r = montar({ onSalvarAcesso, ...extra });
    if (mudaCargo) act(() => h(r).setDraftRole("r2"));
    await act(async () => {
      await h(r).handleSalvarCargo();
    });
    expect(onSalvarAcesso).not.toHaveBeenCalled();
    expect(h(r).salvandoCargo).toBe(false);
    expect(h(r).cargoSalvoSucesso).toBe(false);
  });
});

describe("salvar acesso", () => {
  it("direto: mostra saving durante a gravação e solta ao fim", async () => {
    let termina;
    const onSalvarAcesso = vi.fn(() => new Promise((res) => (termina = res)));
    const r = montar({ onSalvarAcesso });
    let p;
    act(() => {
      p = h(r).executarSalvarAcessoDireto("pb", "r2");
    });
    expect(h(r).saving).toBe(true);
    expect(h(r).salvandoCargo).toBe(false);
    expect(onSalvarAcesso).toHaveBeenCalledWith(PESSOA, {
      roleId: "r2",
      perfilAcessoId: "pb",
    });
    await act(async () => {
      termina();
      await p;
    });
    expect(h(r).saving).toBe(false);
    expect(h(r).saveError).toBe("");
  });

  it("direto com erro: guarda a mensagem (ou o texto padrão)", async () => {
    const onSalvarAcesso = vi.fn().mockRejectedValue(new Error(""));
    const r = montar({ onSalvarAcesso });
    await act(async () => {
      await h(r).executarSalvarAcessoDireto("pb", "r1");
    });
    expect(h(r).saveError).toBe("Não foi possível salvar o acesso.");
    expect(h(r).saving).toBe(false);
  });

  it("clicar em salvar sem mudança customizada grava direto com o rascunho", async () => {
    const r = montar();
    await act(async () => {
      await h(r).handleSelectDraftPerfil("pb");
    });
    act(() => h(r).setDraftRole("r2"));
    await act(async () => {
      h(r).handleSalvarAcessoClick();
    });
    expect(r.props.onSalvarAcesso).toHaveBeenCalledWith(PESSOA, {
      roleId: "r2",
      perfilAcessoId: "pb",
    });
    expect(h(r).showDecisao).toBe(false);
  });

  it.each([
    ["limpo", {}, null],
    ["é o Dono", { owner: true }, "mexe"],
    ["sem permissão de gerir", { canManageUsers: false }, "mexe"],
  ])("clicar em salvar não faz nada quando %s", async (_n, extra, mexe) => {
    const r = montar(extra);
    if (mexe) act(() => h(r).setDraftRole("r2"));
    await act(async () => {
      h(r).handleSalvarAcessoClick();
    });
    expect(r.props.onSalvarAcesso).not.toHaveBeenCalled();
    expect(h(r).showDecisao).toBe(false);
  });

  it("função personalizada sem permissão de editar perfis: não grava nem abre a decisão", async () => {
    const r = montar({ canEditPerfis: false });
    act(() => h(r).togglePermissao(2, "outros"));
    await act(async () => {
      h(r).handleSalvarAcessoClick();
    });
    expect(r.props.onSalvarAcesso).not.toHaveBeenCalled();
    expect(h(r).showDecisao).toBe(false);
  });
});

describe("decisão: perfil existente x perfil novo", () => {
  it("função personalizada em perfil da clínica abre a decisão em 'existente' com nome livre sugerido", () => {
    const r = montar();
    act(() => h(r).togglePermissao(2, "outros"));
    act(() => h(r).handleSalvarAcessoClick());
    expect(h(r).showDecisao).toBe(true);
    expect(h(r).decisaoTipo).toBe("existente");
    expect(h(r).decisaoNome).toBeTruthy();
    expect(h(r).decisaoErro).toBe("");
    expect(h(r).draftProfileType).toBe("cli");
  });

  it("em modelo do sistema a decisão abre em 'novo'", async () => {
    const r = montar();
    await act(async () => {
      await h(r).handleSelectDraftPerfil("pm");
    });
    act(() => h(r).togglePermissao(2, "outros"));
    act(() => h(r).handleSalvarAcessoClick());
    expect(h(r).decisaoTipo).toBe("novo");
    expect(h(r).draftProfileType).toBe("tpl");
  });

  it("existente: grava as funções no perfil da clínica e depois o acesso", async () => {
    const r = montar();
    act(() => h(r).togglePermissao(2, "outros"));
    act(() => h(r).handleSalvarAcessoClick());
    await act(async () => {
      await h(r).handleExecutarDecisaoSalvar();
    });
    expect(mocks.atualizar).toHaveBeenCalledTimes(1);
    const arg = mocks.atualizar.mock.calls[0][0];
    expect(arg.perfilId).toBe("pa");
    expect(arg.permissoes).toEqual([1, 3, 2]);
    expect(await arg.fetchHeaders()).toEqual({ "X-Org-Id": "1" });
    expect(mocks.criar).not.toHaveBeenCalled();
    expect(r.props.onSalvarAcesso).toHaveBeenCalledWith(PESSOA, {
      roleId: "r1",
      perfilAcessoId: "pa",
    });
    expect(h(r).showDecisao).toBe(false);
    expect(h(r).salvandoDecisao).toBe(false);
    expect(h(r).originalPermissoesRef.current).toEqual([1, 3, 2]);
    expect(h(r).diffCalculado.total).toBe(0);
  });

  it("existente em modelo do sistema: erro de tela e nada é gravado", async () => {
    const r = montar();
    await act(async () => {
      await h(r).handleSelectDraftPerfil("pm");
    });
    act(() => h(r).togglePermissao(2, "outros"));
    act(() => h(r).handleSalvarAcessoClick());
    act(() => h(r).setDecisaoTipo("existente"));
    await act(async () => {
      await h(r).handleExecutarDecisaoSalvar();
    });
    expect(h(r).decisaoErro).toBe(
      "Modelos prontos do sistema não podem ser alterados diretamente. Escolha a opção de criar um novo perfil.",
    );
    expect(mocks.atualizar).not.toHaveBeenCalled();
    expect(r.props.onSalvarAcesso).not.toHaveBeenCalled();
    expect(h(r).showDecisao).toBe(true);
    expect(h(r).salvandoDecisao).toBe(false);
  });

  it("novo: cria o perfil com o nome e a descrição, avisa o pai e grava o acesso com o perfil novo", async () => {
    const r = montar();
    act(() => h(r).togglePermissao(2, "outros"));
    act(() => h(r).handleSalvarAcessoClick());
    act(() => {
      h(r).setDecisaoTipo("novo");
      h(r).setDecisaoNome("  Meu perfil  ");
      h(r).setDecisaoDescricao("  desc  ");
    });
    await act(async () => {
      await h(r).handleExecutarDecisaoSalvar();
    });
    const arg = mocks.criar.mock.calls[0][0];
    expect(arg).toMatchObject({
      nome: "Meu perfil",
      descricao: "desc",
      permissoes: [1, 3, 2],
    });
    expect(await arg.fetchHeaders()).toEqual({ "X-Org-Id": "1" });
    expect(r.props.onPerfilCriado).toHaveBeenCalledWith({ id: "novo" });
    expect(h(r).draftPerfil).toBe("novo");
    expect(r.props.onSalvarAcesso).toHaveBeenCalledWith(PESSOA, {
      roleId: "r1",
      perfilAcessoId: "novo",
    });
    expect(h(r).showDecisao).toBe(false);
  });

  it("novo com nome vazio ou repetido: erro de tela, sem criar", async () => {
    const r = montar();
    act(() => h(r).togglePermissao(2, "outros"));
    act(() => h(r).handleSalvarAcessoClick());
    act(() => {
      h(r).setDecisaoTipo("novo");
      h(r).setDecisaoNome("   ");
    });
    await act(async () => {
      await h(r).handleExecutarDecisaoSalvar();
    });
    expect(h(r).decisaoErro).toBe("Informe o nome do novo perfil de acesso.");
    act(() => h(r).setDecisaoNome("Perfil A"));
    expect(h(r).isNomeDuplicado).toBe(true);
    await act(async () => {
      await h(r).handleExecutarDecisaoSalvar();
    });
    expect(h(r).decisaoErro).toBe(
      "Já existe um perfil com este nome nesta clínica.",
    );
    expect(mocks.criar).not.toHaveBeenCalled();
  });

  it("erro ao gravar o acesso: a decisão fica aberta com a mensagem", async () => {
    const onSalvarAcesso = vi.fn().mockRejectedValue(new Error(""));
    const r = montar({ onSalvarAcesso });
    act(() => h(r).togglePermissao(2, "outros"));
    act(() => h(r).handleSalvarAcessoClick());
    await act(async () => {
      await h(r).handleExecutarDecisaoSalvar();
    });
    expect(h(r).decisaoErro).toBe("Erro ao salvar alterações de acesso.");
    expect(h(r).showDecisao).toBe(true);
    expect(h(r).salvandoDecisao).toBe(false);
  });
});

describe("StrictMode", () => {
  it("troca de perfil dentro de StrictMode busca as funções uma vez", async () => {
    const r = montar({}, StrictMode);
    await act(async () => {
      await h(r).handleSelectDraftPerfil("pb");
    });
    await waitFor(() => expect(h(r).permissoesDoNivel).toEqual([2]));
    expect(chamadas).toHaveLength(1);
  });
});
