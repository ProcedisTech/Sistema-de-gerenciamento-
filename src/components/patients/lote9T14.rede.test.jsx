import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PatientsView } from "./PatientsView.jsx";

const capt = {};
vi.mock("./PatientProfileView.jsx", () => ({
  PatientProfileView: (p) => ((capt.perfil = p), null),
}));

afterEach(cleanup);

const repassadas = [
  "patientDetailTab",
  "rota",
  "irPara",
  "getPatientInitials",
  "onStartAttendance",
  "onAgendarPaciente",
  "onAgendarPlanoItem",
  "onAgendarRetornoPlanoItem",
  "onReagendarPlanoItem",
  "onPlanoConcluido",
  "onUpdatePatient",
  "onAddGalleryFiles",
  "onDeleteGalleryPhoto",
  "mergePatientById",
  "refreshPatients",
  "setSelectedPatientCpf",
  "roleUserId",
  "isRecepcionista",
  "profileNav",
  "clinicaInfo",
  "perfilInfo",
  "patientListBump",
];

it("perfil: recebe exatamente estas props, cada uma a de mesmo nome", () => {
  const ana = { id: "p1", cpf: "1" };
  const entrada = Object.fromEntries(repassadas.map((n) => [n, { de: n }]));
  render(
    <PatientsView
      {...entrada}
      patientView="profile"
      patients={[ana]}
      selectedPatientCpf="1"
    />,
  );
  const p = capt.perfil;
  expect(Object.keys(p).sort()).toEqual(
    [
      ...repassadas,
      "selectedPatient",
      "voltarParaLista",
      "onProfileNavigatePrev",
      "onProfileNavigateNext",
    ].sort(),
  );
  expect(p.selectedPatient).toBe(ana);
  for (const n of repassadas) expect(p[n]).toBe(entrada[n]);
});

it("perfil: isRecepcionista passa sem conversao", () => {
  for (const v of [undefined, null, false, 0, "", true]) {
    render(
      <PatientsView
        isRecepcionista={v}
        patientView="profile"
        patients={[{ id: "p1", cpf: "1" }]}
        selectedPatientCpf="1"
      />,
    );
    expect(capt.perfil.isRecepcionista).toBe(v);
    cleanup();
  }
});
