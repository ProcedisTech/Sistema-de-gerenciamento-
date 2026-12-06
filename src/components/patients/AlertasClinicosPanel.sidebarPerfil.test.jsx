import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";
import { AlertasClinicosPanel } from "./AlertasClinicosPanel.jsx";

const alergiaPa = {
  key: "pa-1",
  secao: "alergiasPrincipioAtivo",
  titulo: "Alergia a princípio ativo",
  valor: "Dipirona",
};
const medicamento = {
  key: "med-1",
  secao: "medicamentos",
  titulo: "Medicamento em uso",
  valor: "Losartana",
};

describe("cartão Alertas do perfil (sidebar)", () => {
  it("separa alergias de saúde e medicamentos, com o selo na alergia a princípio ativo", () => {
    render(
      <AlertasClinicosPanel
        variant="sidebar"
        temAnamneseVigente
        vigenteAssinada
        vigenteEm="2026-11-27T12:00:00Z"
        alertasPerfil={[alergiaPa, medicamento]}
        onVerFicha={() => {}}
      />,
    );
    expect(screen.getByText("Alergias · não usar")).toBeInTheDocument();
    expect(screen.getByText("Saúde e medicamentos")).toBeInTheDocument();
    expect(screen.getByText("Alergia a princípio ativo")).toBeInTheDocument();
    expect(screen.getByText("Medicamento em uso")).toBeInTheDocument();
    expect(
      screen.getByText("confira antes do procedimento"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /anamnese assinada em .* ver ficha/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Solicitar anamnese" }),
    ).toBeNull();
  });

  it("sem anamnese vigente oferece Solicitar anamnese, mesmo com itens na lista", async () => {
    const onSolicitar = vi.fn();
    render(
      <AlertasClinicosPanel
        variant="sidebar"
        temAnamneseVigente={false}
        alertasPerfil={[medicamento]}
        onSolicitarAnamnese={onSolicitar}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Solicitar anamnese" }),
    );
    expect(onSolicitar).toHaveBeenCalledTimes(1);
  });

  it("sem anamnese e sem itens: aviso, pendência de assinatura e botão", () => {
    render(
      <AlertasClinicosPanel
        variant="sidebar"
        pendenteAssinatura
        onSolicitarAnamnese={() => {}}
      />,
    );
    expect(screen.getByText("Nenhuma anamnese assinada.")).toBeInTheDocument();
    expect(
      screen.getByText(/respondida e ainda não assinada/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Solicitar anamnese" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ver todos" })).toBeNull();
  });
});
