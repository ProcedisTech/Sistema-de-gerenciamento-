import { describe, it, expect } from "vitest";
import { PERMISSOES } from "../../constants/permissoes";
import { PROTOTYPE_MODULES } from "./equipePrototypeUtils";
import { MODULE_PRIMARY_ROOTS } from "./equipePrototypeUtils";
import { SPECIFIC_PREREQUISITES } from "./equipePrototypeUtils";
import { profileType } from "./equipePrototypeUtils";
import { effectiveProfilePermissions } from "./equipePrototypeUtils";
import { generateUniqueProfileName } from "./equipePrototypeUtils";
import { isProfileNameDuplicate } from "./equipePrototypeUtils";
import { getActiveDependentPermissions } from "./equipePrototypeUtils";
import { getPermissionHierarchyRank } from "./equipePrototypeUtils";
import {
  sortPermissionsByHierarchy,
  permissionLevel,
  summarizeModules,
  sortPrototypeProfiles,
} from "./equipePrototypeUtils";
import {
  getPrerequisitesForPermission,
  catalogFunctionTotal,
  profileFunctionCount,
} from "./equipePrototypeUtils";
import {
  sortProfilesByHierarchy,
  compareMembersByHierarchy,
  prunePinnedProfileIds,
  contarPrecisamDeVoce,
} from "./equipePrototypeUtils";
import { FUNCOES_PEDEM_SENHA } from "./equipePrototypeUtils";
// Catálogo mínimo para os testes: o permissaoId é a posição (1, 2, 3...).
const mk = (itens) =>
  itens.map(([codigo, nome, moduloCodigo], pos) => ({
    codigo,
    nome,
    moduloCodigo,
    permissaoId: pos + 1,
  }));
const porModulo = (moduloCodigo, linhas) =>
  mk(
    linhas.map((linha) => {
      const [codigo, nome] = linha.split(" = ");
      return [codigo, nome, moduloCodigo];
    }),
  );
const idDe = (cat, codigo) =>
  cat.find((item) => item.codigo === codigo).permissaoId;
const idsDe = (cat, codigos) => codigos.map((c) => idDe(cat, c));
const codigosDe = (lista) => lista.map((item) => item.codigo);
const modulo = (cat, ids, chave) =>
  summarizeModules(cat, ids).find((m) => m.key === chave);

const catPacientes = porModulo("Pacientes", [
  "PACIENTE_VER = Ver pacientes",
  "PACIENTE_CRIAR = Criar pacientes",
  "PACIENTE_EDITAR = Editar pacientes",
  "PACIENTE_INATIVAR = Inativar pacientes",
]);

const catAgenda = porModulo("Agenda", [
  "AGENDA_VER = Ver agenda",
  "AGENDA_MULTI_VER = Ver agenda de todos",
  "AGENDA_CRIAR = Criar agendamentos",
  "AGENDA_EDITAR = Editar agendamentos",
  "AGENDA_EXCLUIR = Excluir agendamentos",
  "AGENDA_FORA_DISP_ENCAIXAR = Encaixar fora da disponibilidade",
]);

describe("perfis: tipo e ordem dos modelos", () => {
  it("preserva o tipo: dono, perfil da clínica e modelo do sistema", () => {
    expect(profileType({ codigo: "DONO" })).toBe("dono");
    expect(profileType({ codigo: "X", organizacaoSaudeDonaId: 7 })).toBe("cli");
    expect(profileType({ codigo: "ADMINISTRADOR" })).toBe("tpl");
    expect(profileType(null)).toBe("none");
  });
  it("ordena os modelos independentemente do retorno da API", () => {
    const api = [
      { id: 5, codigo: "APOIO", nome: "Apoio" },
      { id: 4, codigo: "SECRETARIA", nome: "Secretária" },
      { id: 3, codigo: "PROFISSIONAL_CLINICO", nome: "Profissional" },
      { id: 2, codigo: "SOCIO", nome: "Sócio" },
      { id: 1, codigo: "ADMINISTRADOR", nome: "Administrador" },
      { id: 6, codigo: "MINHA", nome: "Minha", organizacaoSaudeDonaId: 9 },
      { id: 0, codigo: "DONO", nome: "Dono" },
    ];
    const ordem = [0, 6, 1, 2, 3, 4, 5];
    expect(sortPrototypeProfiles(api).map((p) => p.id)).toEqual(ordem);
    expect(sortPrototypeProfiles([...api].reverse()).map((p) => p.id)).toEqual(
      ordem,
    );
  });
});
describe("perfis: Dono e agenda configurável", () => {
  const cat = mk([
    ["AGENDA_VER", "Ver agenda", "Agenda"],
    ["AGENDA_CRIAR", "Criar agendamentos", "Agenda"],
    ["AGENDA_EDITAR", "Editar agendamentos", "Agenda"],
    ["AGENDA_EXCLUIR", "Excluir agendamentos", "Agenda"],
    ["AGENDA_APARECER", "Aparecer na agenda", "Agenda"],
    ["AGENDA_MULTI_VER", "Ver agenda de todos", "Agenda"],
  ]);
  const dono = { codigo: "DONO" };

  it("não concede ao Dono as funções configuráveis da agenda", () => {
    expect(effectiveProfilePermissions(dono, [], cat)).toEqual(
      idsDe(cat, [
        "AGENDA_VER",
        "AGENDA_CRIAR",
        "AGENDA_EDITAR",
        "AGENDA_EXCLUIR",
      ]),
    );
  });
  it("só entram se já estiverem marcadas; outro perfil devolve os ids como vieram", () => {
    const multi = idDe(cat, "AGENDA_MULTI_VER");
    expect(effectiveProfilePermissions(dono, [multi], cat)).toContain(multi);
    const ids = [1];
    expect(effectiveProfilePermissions({ codigo: "X" }, ids, cat)).toBe(ids);
  });
});
describe("perfis: nível do módulo (permissionLevel e summarizeModules)", () => {
  it("distingue sem acesso, só ver, ver e editar, tudo e personalizado", () => {
    const c = catPacientes;
    const chave = (codigos) => modulo(c, idsDe(c, codigos), "pacientes").k;
    expect(chave([])).toBe("0");
    expect(chave(["PACIENTE_VER"])).toBe("1");
    expect(chave(["PACIENTE_VER", "PACIENTE_CRIAR", "PACIENTE_EDITAR"])).toBe(
      "2",
    );
    expect(chave(codigosDe(c))).toBe("3");
    expect(chave(["PACIENTE_INATIVAR"])).toBe("c");
    expect(chave(["PACIENTE_VER", "PACIENTE_INATIVAR"])).toBe("c");
  });
  it("agenda: confirmações operacionais ficam em Ver e editar", () => {
    const c = mk([
      ["AGENDA_VER", "Ver agenda", "Agenda"],
      ["AGENDA_EDITAR", "Editar agendamentos", "Agenda"],
      ["AGENDA_EXCLUIR", "Excluir agendamentos", "Agenda"],
    ]);
    const m = modulo(c, idsDe(c, ["AGENDA_VER", "AGENDA_EDITAR"]), "agenda");
    expect([m.k, m.t]).toEqual(["2", "Ver e editar"]);
    expect(permissionLevel({ codigo: "CONFIRMACAO_GERENCIAR" })).toBe(2);
  });
  it("agenda: níveis sem exigir o encaixe fora da disponibilidade para Ver e editar", () => {
    const c = catAgenda;
    const rotulo = (codigos) => {
      const m = modulo(c, idsDe(c, codigos), "agenda");
      return [m.k, m.t];
    };
    expect(
      rotulo([
        "AGENDA_VER",
        "AGENDA_MULTI_VER",
        "AGENDA_CRIAR",
        "AGENDA_EDITAR",
      ]),
    ).toEqual(["2", "Ver e editar"]);
    expect(rotulo(codigosDe(c))).toEqual(["3", "Tudo"]);
    expect(rotulo(["AGENDA_VER", "AGENDA_MULTI_VER"])).toEqual(["1", "Só ver"]);
    expect(
      rotulo([
        "AGENDA_VER",
        "AGENDA_MULTI_VER",
        "AGENDA_CRIAR",
        "AGENDA_EDITAR",
        "AGENDA_EXCLUIR",
      ]),
    ).toEqual(["c", "Personalizado"]);
  });
  it.each([
    ["AGENDA_FORA_DISP_ENCAIXAR", 3],
    ["CLINICA_CATALOGO_EDITAR", 2],
    ["ACESSO_COLABORADORES_CRIAR", 2],
    ["AGENDA_MULTI_VER", 1],
    ["AGENDA_CRIAR", 2],
    ["AGENDA_EDITAR", 2],
    ["CLINICA_CATALOGO_EXCLUIR", 3],
    ["ACESSO_COLABORADORES_INATIVAR", 3],
    ["PACIENTE_INATIVAR", 3],
    // Apelido legado é traduzido antes de consultar: mesmo nível do canônico.
    ["CATALOGO_EDITAR", 2],
    ["USUARIO_CRIAR", 2],
    ["CONFIRMACAO_GERENCIAR", 2],
    ["USUARIO_EXCLUIR", 3],
  ])("classifica %s no nível %i", (codigo, nivel) => {
    expect(permissionLevel({ codigo })).toBe(nivel);
  });
});
describe("módulos do editor de perfis", () => {
  it("mantém exatamente os 9 módulos canônicos, na ordem", () => {
    expect(PROTOTYPE_MODULES.map((m) => m.key)).toEqual([
      "agenda",
      "pacientes",
      "atendimento",
      "prontuario",
      "documentos",
      "catalogo",
      "equipe",
      "clinica",
      "sistema",
    ]);
    expect(Object.keys(MODULE_PRIMARY_ROOTS).sort()).toEqual(
      PROTOTYPE_MODULES.map((m) => m.key).sort(),
    );
  });
  it("agrupa Acesso, Termos, Notificações e Auditoria nos módulos canônicos", () => {
    const c = mk([
      ["ACESSO_CONFIGURACOES_VER", "Ver configurações de acesso", "Acesso"],
      ["DOC_MODELO_VER", "Ver modelos de termo", "Termos"],
      ["ANAMNESE_MODELO_VER", "Ver modelos de anamnese", "Anamnese"],
      ["NOTIFICACAO_VER", "Ver notificações", "Notificacao"],
      ["AUDITORIA_VER", "Ver auditoria", "Sistema"],
      ["CLINICA_DADOS_VER", "Ver dados da clínica", "Clinica"],
    ]);
    const onde = (codigo) =>
      summarizeModules(c, [])
        .filter((m) => codigosDe(m.permissions).includes(codigo))
        .map((m) => m.key);
    expect(onde("ACESSO_CONFIGURACOES_VER")).toEqual(["equipe"]);
    expect(onde("DOC_MODELO_VER")).toEqual(["documentos"]);
    expect(onde("ANAMNESE_MODELO_VER")).toEqual(["documentos"]);
    expect(onde("NOTIFICACAO_VER")).toEqual(["sistema"]);
    expect(onde("AUDITORIA_VER")).toEqual(["sistema"]);
    expect(onde("CLINICA_DADOS_VER")).toEqual(["clinica"]);
  });
  it("mantém o agrupamento visual de Atendimento e Pacientes mesmo com módulo de domínio", () => {
    const c = mk([
      ["ATENDIMENTO_REALIZAR", "Realizar atendimento", "Atendimento"],
      ["ATENDIMENTO_ANAMNESE_VER", "Ver anamnese do atendimento", "Anamnese"],
      ["ATENDIMENTO_TERMOS_VER", "Ver termos do atendimento", "Termos"],
      ["PACIENTE_ANAMNESE_VER", "Ver respostas de anamnese", "Anamnese"],
      ["ANAMNESE_MODELO_VER", "Ver modelos de anamnese", "Anamnese"],
      ["AUDITORIA_VER", "Ver auditoria", "Auditoria"],
    ]);
    const m = (chave) => codigosDe(modulo(c, [], chave).permissions).sort();
    expect(m("atendimento")).toEqual([
      "ATENDIMENTO_ANAMNESE_VER",
      "ATENDIMENTO_REALIZAR",
      "ATENDIMENTO_TERMOS_VER",
    ]);
    expect(m("pacientes")).toEqual(["PACIENTE_ANAMNESE_VER"]);
    expect(m("documentos")).toEqual(["ANAMNESE_MODELO_VER"]);
    expect(m("sistema")).toEqual(["AUDITORIA_VER"]);
  });
});

describe("hierarquia de permissões (1 Ver, 2 Criar, 3 Editar/Operar, 4 Excluir/Inativar)", () => {
  const separar = (texto) => texto.split(" ");
  const tiers = {
    1: separar(
      "AGENDA_VER AGENDA_MULTI_VER PACIENTE_VER ATENDIMENTO_ANAMNESE_VER ACESSO_CONFIGURACOES_VER AUDITORIA_VER",
    ),
    2: separar(
      "AGENDA_CRIAR PACIENTE_CRIAR ACESSO_COLABORADORES_CRIAR ANAMNESE_MODELO_CRIAR CLINICA_CATALOGO_CRIAR",
    ),
    3: separar(
      "AGENDA_EDITAR PACIENTE_EDITAR ATENDIMENTO_PROCEDIMENTO_EXECUTAR ATENDIMENTO_ANAMNESE_PREENCHER AGENDA_BLOQUEIO_GERENCIAR ACESSO_PERMISSOES_ATRIBUIR ATENDIMENTO_REALIZAR",
    ),
    4: separar(
      "AGENDA_EXCLUIR PACIENTE_INATIVAR ACESSO_COLABORADORES_INATIVAR ACESSO_PERFIL_EXCLUIR CLINICA_CATALOGO_EXCLUIR TERMO_MODELO_EXCLUIR",
    ),
  };
  it.each(
    Object.entries(tiers).flatMap(([n, lista]) =>
      lista.map((c) => [c, Number(n)]),
    ),
  )("%s é do tier %i", (codigo, tier) => {
    expect(getPermissionHierarchyRank({ codigo })).toBe(tier);
  });
  it("sem código, decide pelo começo do nome; sem nada, é 3", () => {
    expect(getPermissionHierarchyRank({ nome: "Visualizar x" })).toBe(1);
    expect(getPermissionHierarchyRank({ nome: "Cancelar y" })).toBe(4);
    expect(getPermissionHierarchyRank({})).toBe(3);
  });
  it("ordena de forma determinística: Ver no topo, Criar, Editar no meio e Excluir no rodapé", () => {
    const c = porModulo("Agenda", [
      "AGENDA_EXCLUIR = Excluir agendamentos",
      "AGENDA_BLOQUEIO_GERENCIAR = Gerenciar bloqueios",
      "AGENDA_CRIAR = Criar agendamentos",
      "AGENDA_MULTI_VER = Ver agenda de todos",
      "AGENDA_EDITAR = Editar agendamentos",
      "AGENDA_VER = Ver agenda",
    ]);
    const esperado = separar(
      "AGENDA_VER AGENDA_MULTI_VER AGENDA_CRIAR AGENDA_EDITAR AGENDA_BLOQUEIO_GERENCIAR AGENDA_EXCLUIR",
    );
    expect(codigosDe(sortPermissionsByHierarchy(c))).toEqual(esperado);
    expect(codigosDe(sortPermissionsByHierarchy([...c].reverse()))).toEqual(
      esperado,
    );
    expect(sortPermissionsByHierarchy(null)).toEqual([]);
  });

  it("Equipe: Excluir e Inativar ficam estritamente no rodapé, depois de Atribuir", () => {
    const c = porModulo("Acesso", [
      "ACESSO_PERFIL_EXCLUIR = Excluir perfis",
      "ACESSO_COLABORADORES_INATIVAR = Inativar colaboradores",
      "ACESSO_PERMISSOES_ATRIBUIR = Atribuir permissões",
      "ACESSO_PERFIL_EDITAR = Editar perfis",
      "ACESSO_COLABORADORES_EDITAR = Editar colaboradores",
      "ACESSO_PERFIL_CRIAR = Criar perfis",
      "ACESSO_COLABORADORES_CRIAR = Convidar colaboradores",
      "ACESSO_CONFIGURACOES_VER = Ver configurações de acesso",
    ]);
    const ordem = codigosDe(modulo(c, [], "equipe").permissions);
    expect(ordem[0]).toBe("ACESSO_CONFIGURACOES_VER");
    expect(ordem.slice(-2).sort()).toEqual([
      "ACESSO_COLABORADORES_INATIVAR",
      "ACESSO_PERFIL_EXCLUIR",
    ]);
    expect(ordem.indexOf("ACESSO_PERMISSOES_ATRIBUIR")).toBeLessThan(
      ordem.length - 2,
    );
    const ranks = ordem.map((codigo) => getPermissionHierarchyRank({ codigo }));
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  });
  it("Atendimento: a raiz (Realizar) no topo, depois os Ver, por último as etapas", () => {
    const c = mk([
      ["ATENDIMENTO_RETORNO_GERENCIAR", "Gerenciar retorno", "Atendimento"],
      [
        "ATENDIMENTO_PROCEDIMENTO_EXECUTAR",
        "Executar procedimento",
        "Atendimento",
      ],
      ["ATENDIMENTO_TERMOS_VER", "Ver termos", "Atendimento"],
      ["ATENDIMENTO_REALIZAR", "Realizar atendimento", "Atendimento"],
      ["ATENDIMENTO_ANAMNESE_PREENCHER", "Preencher anamnese", "Atendimento"],
      ["ATENDIMENTO_ANAMNESE_VER", "Ver anamnese", "Atendimento"],
      ["ATENDIMENTO_AVALIACAO_VER", "Ver avaliação", "Atendimento"],
      ["ATENDIMENTO_AVALIACAO_GERENCIAR", "Gerenciar avaliação", "Atendimento"],
    ]);
    const ordem = codigosDe(modulo(c, [], "atendimento").permissions);
    const quantosVer = c.filter((p) => p.codigo.endsWith("_VER")).length;
    expect(ordem[0]).toBe("ATENDIMENTO_REALIZAR");
    expect(
      ordem.slice(1, 1 + quantosVer).every((x) => x.endsWith("_VER")),
    ).toBe(true);
    expect(ordem.slice(1 + quantosVer).some((x) => x.endsWith("_VER"))).toBe(
      false,
    );
    expect(ordem).toHaveLength(c.length);
  });
});

describe("pré-requisitos e dependências hierárquicas", () => {
  const catA = mk([
    ["AGENDA_VER", "Ver agenda", "Agenda"],
    ["AGENDA_MULTI_VER", "Ver agenda de todos", "Agenda"],
    ["AGENDA_CRIAR", "Criar agendamentos", "Agenda"],
  ]);
  const raiz = catA[0];

  it("subfunções de agenda dependem da raiz AGENDA_VER ao tentar desmarcá-la", () => {
    const ids = idsDe(catA, ["AGENDA_VER", "AGENDA_MULTI_VER", "AGENDA_CRIAR"]);
    const m = modulo(catA, ids, "agenda");
    expect(codigosDe(getActiveDependentPermissions(raiz, m, ids))).toEqual([
      "AGENDA_MULTI_VER",
      "AGENDA_CRIAR",
    ]);
    expect(getActiveDependentPermissions(catA[2], m, ids)).toEqual([]);
  });

  it("sem subfunção ativa, desmarcar a raiz não derruba nada", () => {
    const ids = [raiz.permissaoId];
    expect(
      getActiveDependentPermissions(raiz, modulo(catA, ids, "agenda"), ids),
    ).toEqual([]);
  });

  it("marcar uma subfunção operacional exige a raiz do módulo", () => {
    const m = modulo(catA, [], "agenda");
    expect(getPrerequisitesForPermission(catA[2], m, catA)).toEqual([
      raiz.permissaoId,
    ]);
  });

  it("pré-requisitos em cadeia: PRONTUARIO_EDITAR exige PRONTUARIO_VER e PACIENTE_VER", () => {
    const c = mk([
      ["PACIENTE_VER", "Ver pacientes", "Pacientes"],
      ["PRONTUARIO_VER", "Ver prontuário", "Prontuario"],
      ["PRONTUARIO_EDITAR", "Editar prontuário", "Prontuario"],
    ]);
    const m = modulo(c, [], "prontuario");
    expect(getPrerequisitesForPermission(c[2], m, c).sort()).toEqual([1, 2]);
    expect(getPrerequisitesForPermission(null, m, c)).toEqual([]);
  });

  it("os pré-requisitos declarados só citam códigos canônicos", () => {
    const validos = new Set(Object.values(PERMISSOES));
    for (const [codigo, exigidos] of Object.entries(SPECIFIC_PREREQUISITES)) {
      expect(validos.has(codigo), codigo).toBe(true);
      for (const e of exigidos)
        expect(validos.has(e), `${codigo} -> ${e}`).toBe(true);
    }
  });
});

describe("nomes únicos e duplicidade de perfis", () => {
  const perfis = [
    { id: 1, nome: "deewfw" },
    { id: 2, nome: "Outro" },
  ];

  it("sugere o sufixo (Personalizado) quando o nome ainda não existe", () => {
    expect(generateUniqueProfileName("Profissional Clínico", perfis)).toBe(
      "Profissional Clínico (Personalizado)",
    );
  });

  it("numera o sufixo como (Personalizado 2) quando o nome já tem a versão (Personalizado)", () => {
    const comSufixo = [...perfis, { id: 3, nome: "deewfw (Personalizado)" }];
    expect(generateUniqueProfileName("deewfw", comSufixo)).toBe(
      "deewfw (Personalizado 2)",
    );
  });
  it("detecta duplicidade ignorando maiúsculas e espaços nas pontas", () => {
    expect(isProfileNameDuplicate("  DEEWFW ", perfis)).toBe(true);
    expect(isProfileNameDuplicate("novo", perfis)).toBe(false);
  });
  it("ignora o próprio perfil ao validar na edição", () => {
    expect(isProfileNameDuplicate("deewfw", perfis, 1)).toBe(false);
    expect(isProfileNameDuplicate("deewfw", perfis, 2)).toBe(true);
  });

  it("nome vazio ou em branco não é duplicado", () => {
    expect(isProfileNameDuplicate("", [{ id: 1, nome: "" }])).toBe(false);
    expect(isProfileNameDuplicate("   ", [{ id: 1, nome: " " }])).toBe(false);
  });
});
describe("Onda 1: funcoes, hierarquia e pendencias", () => {
  const cat = [
    {
      permissaoId: "p1",
      codigo: "AGENDA_VER",
      nome: "Ver",
      moduloCodigo: "AGENDA",
    },
    {
      permissaoId: "p2",
      codigo: "AGENDA_CRIAR",
      nome: "Criar",
      moduloCodigo: "AGENDA",
    },
    {
      permissaoId: "p3",
      codigo: "AGENDA_APARECER",
      nome: "Aparecer",
      moduloCodigo: "AGENDA",
    },
  ];
  it("total ignora AGENDA_APARECER", () => {
    expect(catalogFunctionTotal(cat)).toBe(2);
  });
  it("contagem do perfil ignora APARECER e id inexistente; Dono mostra o total", () => {
    expect(profileFunctionCount(["p1", "p3", "id-inexistente"], cat)).toBe(1);
    expect(profileFunctionCount([], cat, true)).toBe(2);
  });
  const mk = (n) =>
    Array.from({ length: n }, (_, i) => ({
      permissaoId: `x${i}`,
      codigo: `C_${i}`,
    }));
  it("perfis: Dono, mais funcoes, empate por nome, sem entrada por ultimo", () => {
    const big = mk(10);
    const perfis = [
      { id: "w", nome: "W", codigo: "W" },
      { id: "x", nome: "X", codigo: "X" },
      { id: "z", nome: "Z", codigo: "Z" },
      { id: "d", nome: "Dono", codigo: "DONO" },
      { id: "a", nome: "Alfa", codigo: "A" },
    ];
    const ids = {
      d: [],
      x: big.slice(0, 5).map((p) => p.permissaoId),
      a: big.slice(0, 5).map((p) => p.permissaoId),
      z: big.map((p) => p.permissaoId),
    };
    const out = sortProfilesByHierarchy(perfis, ids, big);
    expect(out.map((p) => p.nome)).toEqual(["Dono", "Z", "Alfa", "X", "W"]);
    expect(perfis[0].nome).toBe("W");
  });
  it("dois Donos empatam na hierarquia e caem no nome", () => {
    const perfis = [
      { id: "c", nome: "Comum", codigo: "C" },
      { id: "b", nome: "Dono B", codigo: "DONO" },
      { id: "a", nome: "Dono A", codigo: "DONO" },
    ];
    const out = sortProfilesByHierarchy(perfis, { c: ["x0"] }, [
      { permissaoId: "x0", codigo: "C_0" },
    ]);
    expect(out.map((p) => p.nome)).toEqual(["Dono A", "Dono B", "Comum"]);
  });
  it("pessoas: sem perfil por ultimo, empate pelo nome", () => {
    const ordered = [{ id: "d" }, { id: "z" }];
    const cmp = compareMembersByHierarchy(ordered, (m) => m.nome);
    const pessoas = [
      { nome: "Ana", perfilAcessoId: null },
      { nome: "Zeca", perfilAcessoId: "d" },
      { nome: "Bia", perfilAcessoId: "z" },
      { nome: "Caio", perfilAcessoId: "d" },
      { nome: "Fantasma", perfilAcessoId: "nao-existe" },
    ];
    expect([...pessoas].sort(cmp).map((p) => p.nome)).toEqual([
      "Caio",
      "Zeca",
      "Bia",
      "Ana",
      "Fantasma",
    ]);
  });
  it("prune dos fixados", () => {
    expect(prunePinnedProfileIds(["a", "zz"], [{ id: "a" }])).toEqual(["a"]);
    expect(prunePinnedProfileIds(["a"], [])).toEqual(["a"]);
    expect(prunePinnedProfileIds(null, [{ id: "a" }])).toBeNull();
  });
  it("prune dos fixados: valor que nao e lista volta como veio, sem lancar", () => {
    const perfis = [{ id: "a" }];
    expect(prunePinnedProfileIds(["a"], perfis)).toEqual(["a"]);
    expect(() => prunePinnedProfileIds(5, perfis)).not.toThrow();
    expect(prunePinnedProfileIds(5, perfis)).toBe(5);
    expect(() => prunePinnedProfileIds({}, perfis)).not.toThrow();
    expect(prunePinnedProfileIds({}, perfis)).toEqual({});
  });
  it("contarPrecisamDeVoce: so ativa sem perfil", () => {
    expect(
      contarPrecisamDeVoce([
        { ativo: true, perfilAcessoId: null },
        { ativo: false, perfilAcessoId: null },
        { ativo: true, perfilAcessoId: "p" },
      ]),
    ).toBe(1);
  });
  it("FUNCOES_PEDEM_SENHA tem exatamente as 2", () => {
    expect([...FUNCOES_PEDEM_SENHA].sort()).toEqual([
      "ACESSO_COLABORADORES_INATIVAR",
      "PACIENTE_INATIVAR",
    ]);
  });
});

describe("fachada e bordas (B2-utils)", () => {
  it("exporta exatamente os mesmos nomes do último commit", async () => {
    const fachada = await import("./equipePrototypeUtils");
    expect(Object.keys(fachada).sort()).toEqual(
      [
        "PROTOTYPE_OPERATIONAL_CODES",
        "PROTOTYPE_MODULES",
        "PRESETS_PERFIS",
        "PROTOTYPE_ROOT_CODES",
        "MODULE_PRIMARY_ROOTS",
        "SPECIFIC_PREREQUISITES",
        "moduleKey",
        "profileType",
        "effectiveProfilePermissions",
        "getActiveDependentPermissions",
        "getPrerequisitesForPermission",
        "getPermissionHierarchyRank",
        "sortPermissionsByHierarchy",
        "permissionLevel",
        "getVisualModuleKey",
        "summarizeModules",
        "sortPrototypeProfiles",
        "generateUniqueProfileName",
        "isProfileNameDuplicate",
        "FUNCOES_PEDEM_SENHA",
        "catalogFunctionTotal",
        "profileFunctionCount",
        "sortProfilesByHierarchy",
        "compareMembersByHierarchy",
        "prunePinnedProfileIds",
        "contarPrecisamDeVoce",
      ].sort(),
    );
  });

  it("entradas nulas: contagens zeram e a lista vazia de equipe não pende", () => {
    expect(catalogFunctionTotal(null)).toBe(0);
    expect(catalogFunctionTotal(undefined)).toBe(0);
    expect(profileFunctionCount(null, null)).toBe(0);
    expect(
      profileFunctionCount(undefined, [{ permissaoId: "p1", codigo: "X" }]),
    ).toBe(0);
    expect(
      profileFunctionCount(null, [{ permissaoId: "p1", codigo: "X" }], true),
    ).toBe(1);
    expect(contarPrecisamDeVoce(null)).toBe(0);
    expect(contarPrecisamDeVoce(undefined)).toBe(0);
  });

  it("id repetido no perfil conta duas vezes, como antes", () => {
    expect(
      profileFunctionCount(["p1", "p1"], [{ permissaoId: "p1", codigo: "X" }]),
    ).toBe(2);
  });

  it("prune: lista de fixados vazia ou sem perfis volta como veio", () => {
    expect(prunePinnedProfileIds(["a"], [])).toEqual(["a"]);
    expect(prunePinnedProfileIds(["a"], null)).toEqual(["a"]);
    expect(prunePinnedProfileIds([1, "2"], [{ id: "1" }])).toEqual([1]);
  });
});
