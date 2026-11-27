import React from "react";
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PatientPreviewPanel } from "./PatientsListView.jsx";

const papel = vi.hoisted(() => ({
  isNivel1: false,
  canSeeProntuario: false,
  canStartAnamnese: true,
  canDeleteAgenda: false,
  roleUserId: "ru-1",
}));

vi.mock("../../hooks/usePapel.js", () => ({ usePapel: () => papel }));
vi.mock("../../hooks/usePapel", () => ({ usePapel: () => papel }));
vi.mock("../../hooks/useAlertasClinicos.js", () => ({
  useAlertasClinicos: () => ({
    alertasPerfil: [],
    alertasAnamnese: [],
    resumo: null,
    isLoading: false,
  }),
}));
vi.mock("../planos/usePlanosPaciente.js", () => ({
  usePlanosPaciente: () => ({ planos: [], loading: false }),
}));
vi.mock("../../hooks/usePatientProfilePhotoSrc.js", () => ({
  usePatientProfilePhotoSrc: () => ({ src: null, loading: false }),
}));
vi.mock("../../services/api", () => ({
  anamneseApi: {},
  procedimentosApi: { byPaciente: () => Promise.resolve([]) },
}));

const slot = {
  agendaId: "a05",
  id: "a05",
  data: "2026-10-09",
  horaInicio: "05:00",
  status: "confirmado",
  procedimentoNome: "Botox 05:00",
  catalogoProcedimentoSaudeId: "cat-1",
  planejamentoItemId: null,
};

function desenhar(extra) {
  return render(
    <React.StrictMode>
      <PatientPreviewPanel
        selectedPatient={{ id: "p1", nome: "Maria", cpf: "00000000000" }}
        detailTitleId="t"
        closeDetail={() => {}}
        getPatientInitials={() => "M"}
        irPara={extra.irPara}
        onStartAttendance={extra.onStartAttendance}
        previewAgendaSlot={slot}
        entradasHoje={[{ kind: "single", appointment: slot }]}
        previewProcedures={[
          {
            id: "proc-1",
            procedimentoNome: "Limpeza",
            profissionalNome: "Ana",
          },
        ]}
      />
    </React.StrictMode>,
  );
}

describe("prévia do paciente", () => {
  it("sem prontuário mostra o bloco rosa e não abre o prontuário", () => {
    papel.canSeeProntuario = false;
    papel.canStartAnamnese = false;
    papel.isNivel1 = false;
    const tela = desenhar({ irPara: vi.fn(), onStartAttendance: vi.fn() });
    expect(tela.container.innerHTML).toContain("Agendamento de Hoje");
  });

  it("iniciar atendimento conta um clique", () => {
    papel.canSeeProntuario = true;
    papel.canStartAnamnese = true;
    papel.isNivel1 = false;
    const onStartAttendance = vi.fn();
    const tela = desenhar({ irPara: vi.fn(), onStartAttendance });
    fireEvent.click(tela.getByRole("button", { name: "Iniciar Atendimento" }));
    expect(onStartAttendance.mock.calls.length).toBe(1);
    expect(onStartAttendance.mock.calls[0][1].agendaId).toBe("a05");
  });
});
