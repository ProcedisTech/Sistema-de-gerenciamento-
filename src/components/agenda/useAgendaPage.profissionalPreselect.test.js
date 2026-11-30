import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAgendaPage } from "./useAgendaPage";

const ambiente = vi.hoisted(() => ({
  org: null,
  papel: null,
}));

vi.mock("../../contexts/OrgContext", () => ({ useOrg: () => ambiente.org }));
vi.mock("../../contexts/useDisponibilidadeRevision.js", () => {
  const revisao = { bumpRevision: () => {} };
  return { useDisponibilidadeRevision: () => revisao };
});
vi.mock("../../contexts/useToast.js", () => {
  const avisos = { success: () => {}, error: () => {} };
  return { useToast: () => avisos };
});
vi.mock("../../hooks/usePapel", () => ({ usePapel: () => ambiente.papel }));
vi.mock("../../hooks/useProcedimentosOptions", () => {
  const vazio = { options: [], loading: false, refetch: () => {} };
  return { useProcedimentosOptions: () => vazio };
});
vi.mock("../../services/api", () => ({}));
vi.mock("./ConfirmacaoForaDispModal", () => {
  const confirmacao = { modal: null, abrirConfirmacao: async () => true };
  return { useConfirmacaoForaDisp: () => confirmacao };
});

const PAPEL_BASE = Object.fromEntries([
  ...["canSeeAgendaMulti", "canSeeAgendaPropria", "canAparecerNaAgenda"].map(
    (k) => [k, true],
  ),
  ...["isNivel1", "canEncaixarForaDisp", "canDeleteAgenda"].map((k) => [
    k,
    false,
  ]),
]);

const PROF_SESSAO = "sessao-prof-1";
const PROF_ESCOLHIDO = "escolhido-prof-9";

function montar() {
  return renderHook(() => useAgendaPage({ patients: [], authEnabled: false }));
}

describe("useAgendaPage: profissional ao abrir o modal de novo agendamento", () => {
  beforeEach(() => {
    ambiente.org = {
      orgId: "org-teste-1",
      roleUserId: PROF_SESSAO,
      roleNome: "Dentista",
      apareceNaAgenda: true,
      fusoHorario: "America/Sao_Paulo",
    };
    ambiente.papel = { ...PAPEL_BASE };
  });

  it("data em texto mais opcoes: a opcao de profissional vence a sessao", () => {
    const { result } = montar();
    expect(result.current.roleUserIdAgenda).toBe(PROF_SESSAO);

    act(() =>
      result.current.openCreateModal("2031-03-14", {
        profissionalRoleUserId: PROF_ESCOLHIDO,
      }),
    );

    expect(result.current.modalMode).toBe("create");
    expect(result.current.selectedDay).toBe("2031-03-14");
    expect(result.current.roleUserIdAgenda).toBe(PROF_ESCOLHIDO);
  });

  it("so o objeto de opcoes: o dia selecionado continua e o profissional muda", () => {
    const { result } = montar();
    const diaAntes = result.current.selectedDay;
    expect(diaAntes).toBeTruthy();

    act(() =>
      result.current.openCreateModal({
        profissionalRoleUserId: PROF_ESCOLHIDO,
      }),
    );

    expect(result.current.selectedDay).toBe(diaAntes);
    expect(result.current.roleUserIdAgenda).toBe(PROF_ESCOLHIDO);
  });

  it("por profissional: usa roleUserId da pessoa", () => {
    const { result } = montar();

    act(() =>
      result.current.openCreateModalForProfissional({
        roleUserId: PROF_ESCOLHIDO,
        id: "outro-id",
      }),
    );

    expect(result.current.modalMode).toBe("create");
    expect(result.current.roleUserIdAgenda).toBe(PROF_ESCOLHIDO);
  });

  it("por profissional: sem roleUserId cai no id da pessoa", () => {
    const { result } = montar();

    act(() =>
      result.current.openCreateModalForProfissional({
        id: ` ${PROF_ESCOLHIDO} `,
      }),
    );

    expect(result.current.roleUserIdAgenda).toBe(PROF_ESCOLHIDO);
  });

  it("sem escolha explicita fica o profissional da sessao", () => {
    const { result } = montar();

    act(() => result.current.openCreateModal("2031-03-14"));

    expect(result.current.modalMode).toBe("create");
    expect(result.current.roleUserIdAgenda).toBe(PROF_SESSAO);
  });

  it("perfil sem agenda multipla volta ao profissional da sessao ao abrir", () => {
    ambiente.papel.canSeeAgendaMulti = false;
    const { result } = montar();

    act(() => result.current.setRoleUserIdAgenda("qualquer-outro"));
    expect(result.current.roleUserIdAgenda).toBe("qualquer-outro");

    act(() => result.current.openCreateModal("2031-03-14"));

    expect(result.current.roleUserIdAgenda).toBe(PROF_SESSAO);
  });

  it("nivel 1 nao abre o modal", () => {
    ambiente.papel.isNivel1 = true;
    const { result } = montar();

    act(() =>
      result.current.openCreateModal("2031-03-14", {
        profissionalRoleUserId: PROF_ESCOLHIDO,
      }),
    );

    expect(result.current.modalMode).toBeNull();
    expect(result.current.roleUserIdAgenda).toBe(PROF_SESSAO);
  });
});
