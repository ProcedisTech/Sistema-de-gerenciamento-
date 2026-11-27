import { StrictMode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OrgProvider, useOrg } from "../../contexts/OrgContext";
import { useContextoOrgMe } from "./useContextoOrgMe";

const ORG = "330e8b5c-8687-48dd-a534-d12aea1d5cd7";

vi.mock("../../services/api.js", () => ({
  setOrgId: vi.fn(),
  getOrgId: () => "",
  authHeadersForFetch: vi.fn(async () => ({
    Authorization: "Bearer t",
    "X-Org-Id": ORG,
  })),
}));

function Painel() {
  const { meEmAndamento } = useContextoOrgMe({
    authReady: true,
    isLoggedIn: true,
  });
  const org = useOrg();
  return (
    <div>
      <span>{meEmAndamento ? "andamento" : "quieto"}</span>
      <span>{org.roleNome}</span>
      <span>{org.perfilNome}</span>
      <span>{org.papel}</span>
    </div>
  );
}

describe("contexto do /me", () => {
  it("grava o nome da role, o nome do perfil e o papel", async () => {
    localStorage.setItem("procedi_org_id", ORG);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          organizacaoId: ORG,
          fusoHorario: "America/Sao_Paulo",
          roleUserId: "vinculo",
          roleNome: "Dono",
          perfilAcessoNome: "Dono da Clínica",
          perfilAcessoCodigo: "DONO",
          permissoes: [],
          apareceNaAgenda: false,
        }),
      })),
    );
    render(
      <StrictMode>
        <OrgProvider>
          <Painel />
        </OrgProvider>
      </StrictMode>,
    );
    await waitFor(() => {
      expect(screen.getByText("quieto")).toBeInTheDocument();
    });
    expect(screen.getByText("Dono da Clínica")).toBeInTheDocument();
    vi.unstubAllGlobals();
    localStorage.clear();
  });
});
