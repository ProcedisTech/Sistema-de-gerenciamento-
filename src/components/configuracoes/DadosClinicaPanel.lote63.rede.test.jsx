import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { DadosClinicaPanel } from "./DadosClinicaPanel";
import * as apiModule from "../../services/api.js";
import * as toastModule from "../../contexts/useToast.js";
import { limparCacheUfs } from "../hooks/useUfs.js";
import { UFS_FIXTURE } from "../../test/ufsFixture.js";

const ORG_ID = "d0000000-0000-0000-0000-0000000000aa";

vi.mock("../../services/api.js", () => ({
  organizacaoApi: { getMinhas: vi.fn(), atualizar: vi.fn() },
  ufApi: { listar: vi.fn() },
  getApiErrorToastMessage: vi.fn((err, fallback) => fallback),
  authHeadersForFetch: vi.fn(async () => ({})),
}));

vi.mock("../../contexts/useToast.js", () => ({ useToast: vi.fn() }));

vi.mock("../../contexts/OrgContext.jsx", () => ({
  useOrg: () => ({
    orgId: "d0000000-0000-0000-0000-0000000000aa",
    fusoHorario: "America/Sao_Paulo",
    recarregarContextoOrg: vi.fn(),
  }),
}));

vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({ isAdmin: true }),
}));

const mockToast = { error: vi.fn(), success: vi.fn() };

describe("DadosClinicaPanel - corpo do patch ao salvar (rede lote 63)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    limparCacheUfs();
    vi.mocked(toastModule.useToast).mockReturnValue(mockToast);
    vi.mocked(apiModule.organizacaoApi.getMinhas).mockResolvedValue([
      {
        id: ORG_ID,
        razaoSocial: " Clinica Rede LTDA ",
        nomeFantasia: " Clinica Rede ",
        cnpj: "11222333000181",
        email: "a@b.com",
        enderecoEstado: "ac",
      },
    ]);
    vi.mocked(apiModule.organizacaoApi.atualizar).mockResolvedValue({});
    vi.mocked(apiModule.ufApi.listar).mockResolvedValue(UFS_FIXTURE);
  });

  it("envia o patch completo com as chaves e valores esperados", async () => {
    render(<DadosClinicaPanel getAuthHeaders={() => ({})} />);
    await screen.findByRole("option", { name: "AC — Acre" });
    // barra fixa (06/12): Salvar só acende com alteração; espaço no fim some no trim do patch
    fireEvent.change(screen.getByLabelText(/Razão social/), {
      target: { value: " Clinica Rede LTDA  " },
    });
    fireEvent.click(screen.getByRole("button", { name: /Salvar alterações/i }));
    await waitFor(() =>
      expect(apiModule.organizacaoApi.atualizar).toHaveBeenCalledTimes(1),
    );
    const [id, patch] = vi.mocked(apiModule.organizacaoApi.atualizar).mock
      .calls[0];
    expect(id).toBe(ORG_ID);
    expect(Object.keys(patch)).toEqual([
      "razaoSocial",
      "nome",
      "nomeFantasia",
      "cnpj",
      "inscricaoEstadual",
      "inscricaoMunicipal",
      "telefonePrincipal",
      "whatsapp",
      "email",
      "siteUrl",
      "instagramHandle",
      "cep",
      "enderecoLogradouro",
      "enderecoNumero",
      "enderecoComplemento",
      "enderecoBairro",
      "enderecoCidade",
      "enderecoEstado",
      "enderecoPais",
      "responsavelTecnicoNome",
      "responsavelTecnicoRegistro",
      "logoUrl",
    ]);
    expect(patch.nome).toBe("Clinica Rede");
    expect(patch.nome).toBe(patch.nomeFantasia);
    expect(patch.razaoSocial).toBe("Clinica Rede LTDA");
    expect(patch.enderecoPais).toBe("Brasil");
  });
});
