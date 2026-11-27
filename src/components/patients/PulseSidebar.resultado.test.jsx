import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { KpiCards } from "./KpiCards.jsx";
import { PulseSidebar } from "./PulseSidebar.jsx";

vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({
    isNivel1: false,
    canStartAnamnese: false,
    canDeleteAgenda: false,
    roleUserId: "ru-1",
  }),
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: () => {}, error: () => {} }),
}));
vi.mock("../../hooks/usePatientProfilePhotoSrc.js", () => ({
  usePatientProfilePhotoSrc: () => ({ src: null, loading: false }),
}));

describe("pulso e indicadores", () => {
  it("o card âmbar diz Sem agenda", () => {
    const tela = render(
      <React.StrictMode>
        <KpiCards
          kpi={{ totalEmRisco: 3 }}
          loading={false}
          activeCard={null}
          onActivateFilter={() => {}}
        />
      </React.StrictMode>,
    );
    expect(tela.container.textContent).toContain("Sem agenda");
    expect(tela.container.textContent).toContain("sem agendamento futuro");
    expect(tela.container.innerHTML).toContain("amber-50");
  });

  it("sem plano vazio mostra a frase e o resumo conta o segmento", () => {
    const vazio = render(
      <React.StrictMode>
        <PulseSidebar
          kpi={{
            entradasHoje: [],
            semPlanoList: [],
            totalSemPlano: 0,
            aniversariantesList: [],
          }}
          loading={false}
          nomeUsuario="Bia"
          getPatientInitials={() => "B"}
        />
      </React.StrictMode>,
    );
    expect(vazio.container.textContent).toContain("Nenhum paciente sem plano");
    vazio.unmount();

    const com = render(
      <React.StrictMode>
        <PulseSidebar
          kpi={{
            entradasHoje: [],
            semPlanoList: [{ id: "p1", nome: "Ana" }],
            totalSemPlano: 1,
            aniversariantesList: [],
          }}
          loading={false}
          nomeUsuario="Bia"
          getPatientInitials={() => "A"}
        />
      </React.StrictMode>,
    );
    expect(com.container.textContent).toContain("paciente sem plano");
  });
});
