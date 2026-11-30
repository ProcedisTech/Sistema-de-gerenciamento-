import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { papelDe, PERMISSOES, PERFIS_ACESSO, PESOS_PERFIL } from "./usePapel";

// Rede de caixa-preta: grava o retorno completo de papelDe por papel e permissao.
const ETAPAS = [
  "anamnese",
  "avaliacao",
  "planejamento",
  "termos",
  "procedimento",
  "retorno",
  "retorno-avulso",
  "inexistente",
  "",
];
const TODAS = Object.values(PERMISSOES);
const PAPEIS = [
  ...new Set([
    ...Object.values(PERFIS_ACESSO),
    ...Object.keys(PESOS_PERFIL),
    "CST_X",
    "DESCONHECIDO",
    "",
    undefined,
  ]),
];
const NIVEIS = [...Object.values(PERFIS_ACESSO), "CST_X", undefined];

function normaliza(r) {
  const o = {};
  for (const k of Object.keys(r).sort()) {
    const v = r[k];
    if (typeof v !== "function") o[k] = v;
  }
  o.isAtLeast = NIVEIS.map((n) => r.isAtLeast(n));
  o.hasPerm = [...TODAS, "NAO_EXISTE", undefined].map((p) => r.hasPerm(p));
  o.hasAny = [[], ["NAO_EXISTE"], TODAS, TODAS.slice(0, 1)].map((l) =>
    r.hasAnyPerm(l),
  );
  o.hasAll = [[], ["NAO_EXISTE"], TODAS, TODAS.slice(0, 1)].map((l) =>
    r.hasAllPerms(l),
  );
  o.etapas = ETAPAS.map((e) => r.getEstadoEtapaAtendimento(e));
  return o;
}

const sha = (x) =>
  createHash("sha1").update(JSON.stringify(x)).digest("hex").slice(0, 12);

function resumo(papel, permissoes, roleUserId) {
  const r = papelDe({ papel, permissoes, roleUserId });
  const n = normaliza(r);
  return { hash: sha(n) };
}

function unitarias(papel) {
  return sha(TODAS.map((p) => normaliza(papelDe({ papel, permissoes: [p] }))));
}

describe("papelDe: rede do retorno completo", () => {
  it("forma do retorno", () => {
    const r = papelDe({ papel: "DONO", permissoes: ["AGENDA_VER"] });
    expect(Object.keys(r).length).toBe(95);
    expect(r.PERMISSOES).toBe(PERMISSOES);
    expect(r.PERFIS_ACESSO).toBe(PERFIS_ACESSO);
    expect(papelDe()).toMatchObject({
      papel: undefined,
      roleUserId: "",
      permissoes: [],
    });
  });

  it("tabela por papel: vazio, todas, unitarias", () => {
    const tabela = {};
    for (const papel of PAPEIS) {
      tabela[String(papel)] = [
        resumo(papel, [], "").hash,
        resumo(papel, TODAS, "ru").hash,
        unitarias(papel),
      ];
    }
    expect(tabela).toEqual({
      DONO: ["f62bf73f0dab", "0a90173bdfe2", "844bddf2e310"],
      ADMINISTRADOR: ["ce173b3baab1", "5e2e1b751a27", "ca5500756528"],
      SOCIO: ["9d8f6ee783b4", "54df323531d6", "7065d6cee4c3"],
      PROFISSIONAL_CLINICO: ["43a2534eca7a", "e5d9d6da4c6f", "f29c2e4060ea"],
      MEDICO: ["9faae84e12aa", "189c96ac0152", "80f3a59940b3"],
      ENFERMEIRO: ["221a1b1ffb52", "2308f936eb1f", "355c5ab5ef9f"],
      BIOMEDICO: ["561c2f6aeca6", "af7fa747f215", "5525716224bc"],
      SECRETARIA: ["1a093f580a8a", "975cc2a26ab4", "75b70b8c85b6"],
      APOIO: ["2eb43b9777fe", "269ed409d02e", "6d4d40afc004"],
      NIVEL_5: ["28092b96ac54", "110c695542d0", "4368ca4b8fff"],
      NIVEL_4: ["20b5dc558ab5", "549680086035", "bd645c096260"],
      NIVEL_3: ["3205b131114e", "91fa3e0b671e", "8038291ee5ca"],
      NIVEL_2: ["e3c8d8aafb41", "fa4f4acc18db", "db71492039b8"],
      NIVEL_1: ["3c4300ee1257", "365bee16d1c9", "cbb06d07180c"],
      ADMIN: ["3fa0f9b4ee27", "044f4f99e3a3", "cc9676a980ed"],
      PROFISSIONAL: ["bb57664c0fdf", "18aff36d9ab6", "e6dd262a2e59"],
      CST_X: ["b1f1b4a048c9", "e2f7fb5550ef", "c76c422381bc"],
      DESCONHECIDO: ["f6daa8641e33", "455108fcd9b7", "8d34a8dc477c"],
      "": ["573152253791", "2aa8964d26b1", "ea49ed29bf37"],
      undefined: ["39db7f555f47", "9e1464ef7378", "350956e4e158"],
    });
  });
});
