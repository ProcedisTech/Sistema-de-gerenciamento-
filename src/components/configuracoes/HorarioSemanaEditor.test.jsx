import React from "react";
import * as tela from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HorarioSemanaEditor } from "./HorarioSemanaEditor.jsx";

function semana() {
  return Array.from({ length: 7 }, () => ({
    ativo: false,
    turnos: [{ horaInicio: "08:00", horaFim: "18:00" }],
  }));
}

describe("editor de semana: expediente da clínica", () => {
  it("segunda mostra o expediente e o sábado ativo avisa que a clínica fechou", async () => {
    const dias = semana();
    dias[1] = {
      ativo: true,
      turnos: [{ horaInicio: "09:00", horaFim: "17:00" }],
    };
    dias[6] = {
      ativo: true,
      turnos: [{ horaInicio: "10:00", horaFim: "12:00" }],
    };
    tela.render(
      <React.StrictMode>
        <HorarioSemanaEditor
          diasConfig={dias}
          onChange={() => {}}
          gradeClinica={[
            {
              diaSemana: 1,
              horaInicio: "08:00",
              horaFim: "18:00",
              ativo: true,
            },
          ]}
        />
      </React.StrictMode>,
    );
    expect(
      await tela.screen.findByTestId("clinica-status-1"),
    ).toHaveTextContent("Expediente: 08:00 - 18:00");
    expect(tela.screen.getByTestId("clinica-status-6")).toHaveTextContent(
      "Clínica fechada",
    );
    expect(tela.screen.getByTestId("alerta-dia-fechado-6")).toHaveTextContent(
      "Horário de exceção (clínica fechada)",
    );
  });

  it("turno além do expediente marca alerta-turno-fora-1-0", () => {
    const dias = semana();
    dias[1] = {
      ativo: true,
      turnos: [{ horaInicio: "08:00", horaFim: "20:00" }],
    };
    tela.render(
      <HorarioSemanaEditor
        diasConfig={dias}
        onChange={() => {}}
        gradeClinica={[
          { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
        ]}
      />,
    );
    expect(tela.screen.getByTestId("alerta-turno-fora-1-0")).toHaveTextContent(
      "Fora do expediente da clínica (08:00 - 18:00)",
    );
  });
});
