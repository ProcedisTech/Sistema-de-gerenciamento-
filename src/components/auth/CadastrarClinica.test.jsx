import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useToast } from "../../contexts/useToast.js";
import { organizacaoApi, ufApi } from "../../services/api.js";
import { useCepLookup } from "../hooks/useCepLookup.js";
import { CadastrarClinica } from "./CadastrarClinica";

vi.mock("../../contexts/useToast.js", () => ({ useToast: vi.fn() }));
vi.mock("../hooks/useCepLookup.js", () => ({ useCepLookup: vi.fn() }));
vi.mock("../../services/api.js", () => ({
  organizacaoApi: { criar: vi.fn() },
  ufApi: { listar: vi.fn() },
  getApiErrorToastMessage: vi.fn((_erro, padrao) => padrao),
}));

const ROTULO_CARGO = "Sua profissão / cargo na clínica";
const OPCOES = [
  ["esteticista", "Esteticista"],
  ["biomedico", "Biomédico(a)"],
  ["medico", "Médico(a)"],
  ["dentista", "Cirurgião(ã)-Dentista"],
  ["enfermeiro", "Enfermeiro(a)"],
  ["administrador", "Apenas Administrador / Gestor (Não atende pacientes)"],
];

async function montar() {
  const aoConcluir = vi.fn();
  const view = render(<CadastrarClinica onComplete={aoConcluir} />);
  await screen.findByText(/Cadastrar Clínica/);
  return { aoConcluir, usuario: userEvent.setup(), ...view };
}

async function preencherObrigatorios(usuario) {
  await usuario.type(
    screen.getByLabelText(/Razão social/),
    "Clínica Aurora Ltda",
  );
  await usuario.type(screen.getByLabelText(/Nome fantasia/), "Aurora");
  await usuario.type(screen.getByLabelText(/CNPJ/), "11222333000181");
}

async function enviarComCargo(valor) {
  const { usuario } = await montar();
  if (valor)
    await usuario.selectOptions(screen.getByLabelText(ROTULO_CARGO), valor);
  await preencherObrigatorios(usuario);
  await usuario.click(screen.getByRole("button", { name: "Continuar" }));
  await waitFor(() => expect(organizacaoApi.criar).toHaveBeenCalledTimes(1));
  return organizacaoApi.criar.mock.calls[0][0];
}

describe("cadastro de clínica: atuação do fundador", () => {
  beforeEach(function preparar() {
    vi.resetAllMocks();
    useToast.mockReturnValue({ success: vi.fn(), error: vi.fn() });
    useCepLookup.mockReturnValue({ lookup: vi.fn(), status: "idle" });
    ufApi.listar.mockResolvedValue([]);
    organizacaoApi.criar.mockResolvedValue({ id: 77 });
  });

  it("abre com Esteticista escolhido", async () => {
    await montar();
    expect(screen.getByLabelText(ROTULO_CARGO)).toHaveValue("esteticista");
  });

  it("mostra o título e a explicação da seção", async () => {
    await montar();
    const titulo = screen.getByRole("heading", { name: "Atuação do Fundador" });
    const ajuda = screen.getByText(
      "Define sua atuação inicial e exibição na agenda de atendimentos.",
    );
    expect(titulo).toBeVisible();
    expect(ajuda).toBeVisible();
  });

  it("oferece exatamente as seis atuações, na ordem", async () => {
    await montar();
    const opcoes = screen
      .getByLabelText(ROTULO_CARGO)
      .querySelectorAll("option");
    expect(Array.from(opcoes, (o) => [o.value, o.textContent])).toEqual(OPCOES);
  });

  it("sem mexer no campo, manda esteticista", async () => {
    const corpo = await enviarComCargo(null);
    expect(corpo.cargo).toBe("esteticista");
    expect(corpo.razaoSocial).toBe("Clínica Aurora Ltda");
    expect(corpo.cnpj).toBe("11222333000181");
  });

  it("manda medico quando escolhido", async () => {
    expect((await enviarComCargo("medico")).cargo).toBe("medico");
  });

  it("manda administrador quando escolhido", async () => {
    expect((await enviarComCargo("administrador")).cargo).toBe("administrador");
  });

  it("manda biomedico quando escolhido", async () => {
    expect((await enviarComCargo("biomedico")).cargo).toBe("biomedico");
  });

  it("manda dentista quando escolhido", async () => {
    expect((await enviarComCargo("dentista")).cargo).toBe("dentista");
  });

  it("manda enfermeiro quando escolhido", async () => {
    expect((await enviarComCargo("enfermeiro")).cargo).toBe("enfermeiro");
  });

  it("avisa quem chamou com o id devolvido pela API", async () => {
    const { usuario, aoConcluir } = await montar();
    await preencherObrigatorios(usuario);
    await usuario.click(screen.getByRole("button", { name: "Continuar" }));
    await waitFor(() => expect(aoConcluir).toHaveBeenCalledWith("77"));
  });
});
