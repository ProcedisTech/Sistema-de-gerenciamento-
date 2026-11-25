// Progresso do convite dentro de React.StrictMode: o texto "N de 9" avança um por campo certo, em cada passo.
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));
vi.mock("../hooks/useAgoraDaClinica.js", () => {
  const relogio = { hojeIso: "2026-10-04" };
  return { useAgoraDaClinica: () => relogio };
});
vi.mock("../../hooks/useEstadosCivis.js", () => {
  const retorno = {
    estadosCivis: [{ id: "civil", nome: "Solteiro(a)" }],
    loading: false,
  };
  return { useEstadosCivis: () => retorno };
});
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { signUp: vi.fn() } }),
}));
vi.mock("../../services/api", () => ({
  equipeApi: { create: vi.fn() },
  getApiErrorToastMessage: (err, padrao) => err?.message || padrao,
  authHeadersForFetch: vi.fn(),
}));

import { InviteModal } from "./InviteModal";

const texto = (n) => `${n} de 9 campos obrigatórios preenchidos`;

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, status: 200, json: async () => [] })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("progresso do convite sob React.StrictMode", () => {
  it("o texto vai de 0 a 9 de 9, um campo por vez, e não muda ao preencher o endereço", async () => {
    const user = userEvent.setup();
    render(
      <StrictMode>
        <InviteModal
          roles={[{ id: "r1", nome: "DENTISTA" }]}
          perfisAcesso={[
            { id: "clinico", nome: "Clínico", codigo: "PROFISSIONAL_CLINICO" },
          ]}
          permissoes={[]}
          especialidadesList={[]}
          fetchHeaders={async () => ({})}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </StrictMode>,
    );
    const digitar = (rotulo, valor) =>
      fireEvent.change(screen.getByLabelText(rotulo), {
        target: { value: valor },
      });
    const passos = [
      () => digitar("Nome Completo", "Dra. Ana Silva"),
      () => digitar("E-mail", "ana.silva@clinica.com"),
      () => digitar("CPF", "52998224725"),
      () => digitar("Senha inicial", "senhaSegura123"),
      () => digitar("Data de Nascimento", "1990-05-15"),
      () => user.selectOptions(screen.getByLabelText("Estado Civil"), "civil"),
      () => digitar("Telefone Celular", "11987654321"),
      () => user.selectOptions(screen.getByLabelText("Cargo na Clínica"), "r1"),
      () =>
        user.selectOptions(
          screen.getByLabelText("Perfil de acesso"),
          "clinico",
        ),
    ];
    expect(screen.getByText(texto(0))).toBeInTheDocument();
    for (const [i, passo] of passos.entries()) {
      await passo();
      expect(screen.getByText(texto(i + 1))).toBeInTheDocument();
    }
    for (const rotulo of [
      "Logradouro",
      "Número",
      "Complemento",
      "Bairro",
      "Cidade",
    ]) {
      fireEvent.change(screen.getByLabelText(rotulo), {
        target: { value: "x" },
      });
      expect(screen.getByText(texto(9))).toBeInTheDocument();
    }
  });
});
