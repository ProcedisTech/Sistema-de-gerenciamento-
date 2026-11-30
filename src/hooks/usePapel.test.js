import { describe, it, expect } from "vitest";
import { papelDe } from "./usePapel";
// O resto do contrato de usePapel (capacidades por perfil, D8, D9) é provado por
// papel/papelCaptura.test.js. Aqui ficam só os casos que a captura não cobre.
const com = (permissoes, papel = "DONO") => papelDe({ papel, permissoes });
// [permissões além das básicas, atende na agenda, vê a agenda de todos]
const COMBINACOES_AGENDA = [
  [[], false, false],
  [["AGENDA_APARECER"], true, false],
  [["AGENDA_MULTI_VER"], false, true],
  [["AGENDA_APARECER", "AGENDA_MULTI_VER"], true, true],
];

describe("usePapel: decisões independentes e consultas de lista", () => {
  it.each(COMBINACOES_AGENDA)(
    "Dono com %j: atender na agenda=%s, ver todas=%s, cada um segue sua permissão",
    (permissoes, atende, veTodas) => {
      const p = com([
        ...permissoes,
        "AGENDA_VER",
        "AGENDA_CRIAR",
        "AGENDA_PROPRIA_VER",
      ]);
      expect(p.canAparecerNaAgenda).toBe(atende);
      expect(p.canSeeAgendaMulti).toBe(veTodas);
      expect(p.canCreateAgenda).toBe(true);
      expect(p.canSeeAgendaPropria).toBe(true);
    },
  );

  it("hasAllPerms exige todas; hasAnyPerm basta uma; lista vazia: all verdadeiro, any falso", () => {
    const p = com(["AGENDA_VER", "PACIENTE_VER"], "SECRETARIA");
    expect(p.hasAllPerms(["AGENDA_VER", "PACIENTE_VER"])).toBe(true);
    expect(p.hasAllPerms(["AGENDA_VER", "USUARIO_VER"])).toBe(false);
    expect(p.hasAnyPerm(["GALERIA", "PACIENTE_VER"])).toBe(true);
    expect(p.hasAnyPerm(["PRONTUARIO_VER", "AUDITORIA_VER"])).toBe(false);
    expect(p.hasAllPerms([])).toBe(true);
    expect(p.hasAnyPerm([])).toBe(false);
  });

  it("permissoes que não é lista: hasPerm falso, sem lançar", () => {
    const p = papelDe({ papel: "SECRETARIA", permissoes: null });
    expect(p.hasPerm("AGENDA_VER")).toBe(false);
    expect(p.hasAnyPerm(["AGENDA_VER"])).toBe(false);
  });
});

describe("usePapel: Inativar depende só de PACIENTE_INATIVAR (item 10)", () => {
  it.each(["SECRETARIA", "PROFISSIONAL_CLINICO", "CST_X", "DONO"])(
    "papel %s: com PACIENTE_INATIVAR inativa e reativa; sem ela, nenhum dos dois",
    (papel) => {
      const com1 = com(["PACIENTE_VER", "PACIENTE_INATIVAR"], papel);
      expect(com1.canInativarPacientes).toBe(true);
      expect(com1.canReativarPacientes).toBe(true);
      const sem = com(["PACIENTE_VER", "PACIENTE_EDITAR"], papel);
      expect(sem.canInativarPacientes).toBe(false);
      expect(sem.canReativarPacientes).toBe(false);
    },
  );

  it("o papel sozinho não dá Inativar, nem para o Dono com lista vazia", () => {
    expect(com([], "DONO").canInativarPacientes).toBe(false);
    expect(com([], "SECRETARIA").canInativarPacientes).toBe(false);
    expect(com([], "PROFISSIONAL_CLINICO").canReativarPacientes).toBe(false);
  });
});
