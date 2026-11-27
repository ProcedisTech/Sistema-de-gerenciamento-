import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PatientsView } from "./PatientsView.jsx";

vi.mock("./PatientProfileView.jsx", () => ({
  PatientProfileView: (props) =>
    React.createElement(
      "p",
      null,
      props.isRecepcionista === true ? "recepcao-sim" : "recepcao-nao",
    ),
}));

vi.mock("./PatientsListView.jsx", () => ({
  PatientsListView: () => React.createElement("p", null, "lista"),
  PatientPreviewPanel: () => null,
}));

vi.mock("./PatientCreateView.jsx", () => ({
  PatientCreateView: () => null,
}));

const paciente = { id: "p1", cpf: "1", nome: "Ana" };

describe("vista de pacientes", () => {
  it("no perfil repassa isRecepcionista", () => {
    const tela = render(
      <React.StrictMode>
        <PatientsView
          patients={[paciente]}
          patientView="profile"
          selectedPatientCpf="1"
          rota={{}}
          irPara={() => {}}
          isRecepcionista
          pacienteNaoEncontrado={false}
        />
      </React.StrictMode>,
    );
    expect(tela.container.textContent).toContain("recepcao-sim");
  });
});
