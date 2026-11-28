import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PerfilClinicoBloco } from "./PerfilClinicoBloco.jsx";

const vazio = {
  alergias: [],
  alergiasPrincipioAtivo: [],
  medicamentosEmUso: [],
  antecedentes: [],
};

describe("rede · bloco do perfil clínico", () => {
  it("desenha as quatro faixas de cor", () => {
    const { container } = render(
      <PerfilClinicoBloco
        state={vazio}
        isLoading={false}
        isSaving={false}
        isDirty={false}
        error={null}
        load={() => {}}
        addItem={() => {}}
        removeItem={() => {}}
        updateObservacao={() => {}}
        updateMedicamentoExtra={() => {}}
        updateReacaoAdversa={() => {}}
        updateReacoesAdversas={() => {}}
        buscarAlimentos={async () => []}
        buscarPrincipiosAtivos={async () => []}
        buscarMedicamentos={async () => []}
        buscarAntecedentes={async () => []}
        tiposByCodigo={{}}
        reacoesAdversas={[]}
        readOnly={false}
      />,
    );
    const html = container.innerHTML;
    expect(html).toContain("border-l-amber-400");
    expect(html).toContain("border-l-purple-400");
    expect(html).toContain("border-l-blue-400");
    expect(html).toContain("border-l-red-400");
    expect(html).toContain("border-l-[3px]");
  });
});
