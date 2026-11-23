import { describe, it, expect } from "vitest";
import * as U from "../equipePrototypeUtils";
import { PERMISSOES } from "../../../constants/permissoes";
import fixture from "./__fixtures__/regrasPerfil.json";

// Saídas do código ANTIGO (captura L0), guardadas no repositório.
// As entradas abaixo foram reconstruídas a partir da descrição da captura.
const f = fixture.funcoes;
const c = fixture.constantes;

const nomes = {
  AGENDA_VER: "Ver agenda",
  AGENDA_CRIAR: "Criar agendamentos",
  AGENDA_EXCLUIR: "Excluir agendamentos",
  AGENDA_APARECER: "Aparecer na agenda",
  PACIENTE_VER: "Ver pacientes",
  PACIENTE_EDITAR: "Editar pacientes",
  ATENDIMENTO_REALIZAR: "Realizar atendimento",
  AGENDA_MULTI_VER: "Ver agenda de todos",
};
const cat = Object.entries(nomes).map(([codigo, nome], i) => ({
  permissaoId: i + 1,
  codigo,
  nome,
  modulo: codigo.split("_")[0],
}));
const porCodigo = (codigo) => cat.find((p) => p.codigo === codigo);
const codigos = (lista) => lista.map((p) => p.codigo);

const perfis = [
  { id: 1, codigo: "DONO", nome: "Dono" },
  { id: 2, codigo: "SECRETARIA", nome: "Secretaria" },
  { id: 3, codigo: "APOIO", nome: "Apoio" },
  { id: 4, codigo: "ADMINISTRADOR", nome: "Administrador" },
  { id: 5, codigo: "X", nome: "X", organizacaoSaudeDonaId: 1 },
  { id: 6, codigo: "NIVEL_2", nome: "Nivel 2" },
];

const resumo = (ids) =>
  U.summarizeModules(cat, ids).map((m) => ({
    key: m.key,
    k: m.k,
    t: m.t,
    has: m.has,
    tot: m.tot,
  }));

describe("captura do código antigo: funções", () => {
  it("moduleKey e profileType", () => {
    expect({
      Prontuario_acento: U.moduleKey("Prontuário"),
      Catalogo_acento: U.moduleKey("Catálogo"),
      AGENDA: U.moduleKey("AGENDA"),
      null: U.moduleKey(null),
    }).toEqual(f.moduleKey);
    expect({
      dono: U.profileType({ codigo: "DONO" }),
      null: U.profileType(null),
      cli: U.profileType({ organizacaoSaudeDonaId: 1 }),
      tpl: U.profileType({}),
    }).toEqual(f.profileType);
  });

  it("effectiveProfilePermissions", () => {
    expect({
      naoDono: U.effectiveProfilePermissions({ codigo: "X" }, [1, 2], cat),
      donoIds1: U.effectiveProfilePermissions({ codigo: "DONO" }, [1], cat),
      donoIds4_8: U.effectiveProfilePermissions(
        { codigo: "DONO" },
        [4, 8],
        cat,
      ),
    }).toEqual(f.effectiveProfilePermissions);
  });

  it("dependentes e pré-requisitos", () => {
    const agenda = U.summarizeModules(cat, [1, 2, 3])[0];
    const pacientes = U.summarizeModules(cat, [])[1];
    expect({
      raizAGENDA_VER_sel_1_2_3: codigos(
        U.getActiveDependentPermissions(
          porCodigo("AGENDA_VER"),
          agenda,
          [1, 2, 3],
        ),
      ),
      naoRaizAGENDA_CRIAR: U.getActiveDependentPermissions(
        porCodigo("AGENDA_CRIAR"),
        agenda,
        [1, 2, 3],
      ),
      nulo: U.getActiveDependentPermissions(null, agenda, []),
    }).toEqual(f.getActiveDependentPermissions);
    expect({
      AGENDA_EXCLUIR: U.getPrerequisitesForPermission(
        porCodigo("AGENDA_EXCLUIR"),
        agenda,
        cat,
      ),
      PACIENTE_EDITAR: U.getPrerequisitesForPermission(
        porCodigo("PACIENTE_EDITAR"),
        pacientes,
        cat,
      ),
      nulo: U.getPrerequisitesForPermission(null, agenda, cat),
    }).toEqual(f.getPrerequisitesForPermission);
  });

  it("ranking, ordenação e nível", () => {
    const rc = f.getPermissionHierarchyRank_codigo;
    expect(
      Object.fromEntries(
        Object.keys(rc).map((k) => [
          k,
          U.getPermissionHierarchyRank({ codigo: k }),
        ]),
      ),
    ).toEqual(rc);
    expect({
      "Visualizar x": U.getPermissionHierarchyRank({ nome: "Visualizar x" }),
      "Cancelar y": U.getPermissionHierarchyRank({ nome: "Cancelar y" }),
      undefined: U.getPermissionHierarchyRank({}),
    }).toEqual(f.getPermissionHierarchyRank_nome);
    expect({
      cat: codigos(U.sortPermissionsByHierarchy(cat)),
      naoArray: U.sortPermissionsByHierarchy(null),
    }).toEqual(f.sortPermissionsByHierarchy);
    const pl = f.permissionLevel;
    expect(
      Object.fromEntries(
        Object.keys(pl).map((k) => [k, U.permissionLevel({ codigo: k })]),
      ),
    ).toEqual(pl);
    expect({
      ATENDIMENTO_REALIZAR: U.getVisualModuleKey({
        codigo: "ATENDIMENTO_REALIZAR",
      }),
      PACIENTE_VER: U.getVisualModuleKey({ codigo: "PACIENTE_VER" }),
      PDF_EXPORTAR: U.getVisualModuleKey({ codigo: "PDF_EXPORTAR" }),
      AGENDA_VER: U.getVisualModuleKey({ codigo: "AGENDA_VER" }),
      null: U.getVisualModuleKey(null),
    }).toEqual(f.getVisualModuleKey);
  });

  it("summarizeModules (chave, estado, contagens)", () => {
    expect(resumo([])).toEqual(f.summarizeModules_ids_vazio);
    expect(resumo([1, 5])).toEqual(f.summarizeModules_ids_1_5);
    expect(resumo([1, 2, 3, 4, 5, 6, 7, 8])).toEqual(
      f.summarizeModules_ids_todos,
    );
  });

  it("perfis e nomes", () => {
    expect(
      U.sortPrototypeProfiles([
        perfis[5],
        perfis[3],
        perfis[1],
        perfis[4],
        perfis[2],
        perfis[0],
      ]).map((p) => p.codigo),
    ).toEqual(f.sortPrototypeProfiles);
    expect({
      vazio: U.generateUniqueProfileName("Secretaria", []),
      colide1: U.generateUniqueProfileName("Secretaria", [
        { nome: "Secretaria (Personalizado)" },
      ]),
      colide2: U.generateUniqueProfileName("Secretaria", [
        { nome: "Secretaria (Personalizado)" },
        { nome: "Secretaria (Personalizado 2)" },
      ]),
      nulo: U.generateUniqueProfileName(null, []),
      suffixCustom: U.generateUniqueProfileName("A", [], " (Copia)"),
    }).toEqual(f.generateUniqueProfileName);
    expect({
      igual: U.isProfileNameDuplicate("Abc", [{ id: 1, nome: "abc" }]),
      ignoraId: U.isProfileNameDuplicate("Abc", [{ id: 1, nome: "abc" }], 1),
      vazio: U.isProfileNameDuplicate("", [{ id: 1, nome: "" }]),
    }).toEqual(f.isProfileNameDuplicate);
  });

  it("funções da Onda 1 que ficam no arquivo de fachada", () => {
    expect(U.catalogFunctionTotal(cat)).toBe(f.catalogFunctionTotal.cat);
    expect(U.catalogFunctionTotal(null)).toBe(f.catalogFunctionTotal.nulo);
    expect(U.profileFunctionCount([1, 2, 4, 99], cat)).toBe(
      f.profileFunctionCount.ids_1_2_4_99,
    );
    expect(U.profileFunctionCount([], cat, true)).toBe(
      f.profileFunctionCount.dono,
    );
    expect(U.profileFunctionCount(null, null)).toBe(
      f.profileFunctionCount.nulo,
    );
    expect(
      U.prunePinnedProfileIds([1, "2", 3], [{ id: 1 }, { id: 2 }]),
    ).toEqual(f.prunePinnedProfileIds.filtra);
    expect(U.prunePinnedProfileIds([1, 9], [])).toEqual(
      f.prunePinnedProfileIds.semPerfis,
    );
    expect(U.prunePinnedProfileIds(null, [{ id: 1 }])).toBe(
      f.prunePinnedProfileIds.naoArray,
    );
    expect(
      U.contarPrecisamDeVoce([
        { ativo: true },
        { ativo: true, perfilAcessoId: 1 },
        {},
        { ativo: false },
        { ativo: true, perfilAcessoId: null },
      ]),
    ).toBe(f.contarPrecisamDeVoce.mix);
    expect([...U.FUNCOES_PEDEM_SENHA].sort()).toEqual(
      [...c.FUNCOES_PEDEM_SENHA].sort(),
    );
  });
});

// D9: as listas podem encolher por duplicata de apelido. Regra estrita: a lista
// nova é igual à antiga SEM as entradas que são apelido (código legado).
const ehApelido = (v) => Object.hasOwn(PERMISSOES, v) && PERMISSOES[v] !== v;
const semApelido = (a) => a.filter((v) => !ehApelido(v));

describe("captura do código antigo: constantes (D9: só por apelido)", () => {
  it("PROTOTYPE_OPERATIONAL_CODES: antigo menos 14 apelidos", () => {
    const antigo = c.PROTOTYPE_OPERATIONAL_CODES;
    expect(antigo).toHaveLength(39);
    expect(antigo.length - semApelido(antigo).length).toBe(14);
    expect([...U.PROTOTYPE_OPERATIONAL_CODES].sort()).toEqual(
      semApelido(antigo).sort(),
    );
  });

  it("PROTOTYPE_ROOT_CODES: antigo menos 2 apelidos", () => {
    const antigo = c.PROTOTYPE_ROOT_CODES;
    expect(antigo.length - semApelido(antigo).length).toBe(2);
    expect([...U.PROTOTYPE_ROOT_CODES].sort()).toEqual(
      semApelido(antigo).sort(),
    );
  });

  it("MODULE_PRIMARY_ROOTS: mesmas chaves e ordem, sem os apelidos", () => {
    expect(Object.keys(U.MODULE_PRIMARY_ROOTS)).toEqual(
      Object.keys(c.MODULE_PRIMARY_ROOTS),
    );
    for (const [k, v] of Object.entries(c.MODULE_PRIMARY_ROOTS)) {
      expect(U.MODULE_PRIMARY_ROOTS[k]).toEqual(semApelido(v));
    }
  });

  it("SPECIFIC_PREREQUISITES: idêntico (51 entradas, nenhum apelido)", () => {
    expect(Object.keys(c.SPECIFIC_PREREQUISITES)).toHaveLength(51);
    expect(U.SPECIFIC_PREREQUISITES).toEqual(c.SPECIFIC_PREREQUISITES);
  });

  it("PROTOTYPE_MODULES: idêntico (ordem, nomes, ícones, agrupamentos)", () => {
    expect(U.PROTOTYPE_MODULES).toEqual(c.PROTOTYPE_MODULES);
  });

  it("PRESETS_PERFIS: idêntico", () => {
    expect(U.PRESETS_PERFIS).toEqual(c.PRESETS_PERFIS);
  });
});
