import React from "react";
import * as tela from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PacientesInativadosPanel } from "./PacientesInativadosPanel";

const duplo = vi.hoisted(() => ({
  podeReativar: true,
  listInativos: vi.fn(),
  reativar: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
}));

vi.mock("../../services/api.js", () => ({
  pacientesApi: {
    listInativos: (...args) => duplo.listInativos(...args),
    reativar: (...args) => duplo.reativar(...args),
  },
  getApiErrorDetail: (erro) => erro?.message || "",
}));

vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: duplo.success, error: duplo.error }),
}));

vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({ canReativarPacientes: duplo.podeReativar }),
}));

vi.mock("../hooks/useFusoClinica", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo", pronto: true }),
}));

function pagina(extra) {
  return {
    content: [
      {
        id: "p-1",
        nomeCompleto: "Maria Oliveira",
        cpf: "12345678909",
        dataInativacao: "2026-11-03T12:00:00Z",
        motivoInativacao: "Mudou de cidade",
        inativadoPorNome: "Dra. Ana Souza",
      },
    ],
    first: true,
    last: true,
    totalPages: 1,
    number: 0,
    ...extra,
  };
}

beforeEach(() => {
  duplo.podeReativar = true;
  duplo.listInativos.mockReset().mockResolvedValue(pagina());
  duplo.reativar.mockReset().mockResolvedValue({});
  duplo.error.mockReset();
  duplo.success.mockReset();
});

describe("rede: PacientesInativadosPanel", () => {
  it("lista com nome, cpf mascarado, motivo e quem inativou", async () => {
    const { container } = tela.render(<PacientesInativadosPanel />);
    await tela.screen.findByText("Maria Oliveira");
    expect(container.textContent).toContain("Mudou de cidade");
    expect(container.textContent).toContain("Dra. Ana Souza");
    expect(container.textContent).toContain("03/11/2026");
    expect(container.textContent).not.toContain("12345678909");
    expect(container.textContent).toContain("1 de 1");
  });

  it("lista vazia mostra a mensagem", async () => {
    duplo.listInativos.mockResolvedValue(pagina({ content: [] }));
    tela.render(<PacientesInativadosPanel />);
    await tela.screen.findByText("Nenhum paciente inativado.");
  });

  it("falha ao carregar avisa e mostra vazio", async () => {
    duplo.listInativos.mockRejectedValue(new Error("caiu"));
    tela.render(<PacientesInativadosPanel />);
    await tela.screen.findByText("Nenhum paciente inativado.");
    expect(duplo.error).toHaveBeenCalledWith("caiu");
  });

  it("Reativar abre o dialogo; senha vazia nao chama a API", async () => {
    tela.render(<PacientesInativadosPanel />);
    tela.fireEvent.click(
      await tela.screen.findByRole("button", { name: "Reativar" }),
    );
    expect(tela.screen.getByRole("dialog")).toBeTruthy();
    tela.fireEvent.click(
      tela.screen.getByRole("button", { name: "Confirmar" }),
    );
    expect(
      tela.screen.getByText("Informe sua senha para confirmar."),
    ).toBeTruthy();
    expect(duplo.reativar).not.toHaveBeenCalled();
  });

  it("confirmar reativa, avisa, fecha, recarrega e atualiza o catalogo", async () => {
    const atualizar = vi.fn();
    tela.render(
      <PacientesInativadosPanel onPacientesCatalogRefresh={atualizar} />,
    );
    tela.fireEvent.click(
      await tela.screen.findByRole("button", { name: "Reativar" }),
    );
    tela.fireEvent.change(tela.screen.getByLabelText(/Senha/), {
      target: { value: " segredo " },
    });
    tela.fireEvent.click(
      tela.screen.getByRole("button", { name: "Confirmar" }),
    );
    await tela.waitFor(() =>
      expect(duplo.success).toHaveBeenCalledWith("Paciente reativado."),
    );
    expect(duplo.reativar).toHaveBeenCalledWith("p-1", { senha: "segredo" });
    expect(atualizar).toHaveBeenCalledTimes(1);
    await tela.waitFor(() =>
      expect(tela.screen.queryByRole("dialog")).toBeNull(),
    );
    expect(duplo.listInativos.mock.calls.length).toBe(2);
  });

  it("senha errada (401) fica no dialogo com o erro", async () => {
    duplo.reativar.mockRejectedValue(
      Object.assign(new Error("Senha incorreta."), { status: 401 }),
    );
    tela.render(<PacientesInativadosPanel />);
    tela.fireEvent.click(
      await tela.screen.findByRole("button", { name: "Reativar" }),
    );
    tela.fireEvent.change(tela.screen.getByLabelText(/Senha/), {
      target: { value: "x" },
    });
    tela.fireEvent.click(
      tela.screen.getByRole("button", { name: "Confirmar" }),
    );
    await tela.screen.findByText("Senha incorreta.");
    expect(tela.screen.getByRole("dialog")).toBeTruthy();
    expect(duplo.error).not.toHaveBeenCalled();
  });

  it("outro erro vira aviso e o dialogo continua", async () => {
    duplo.reativar.mockRejectedValue(
      Object.assign(new Error("Falha no servidor"), { status: 500 }),
    );
    tela.render(<PacientesInativadosPanel />);
    tela.fireEvent.click(
      await tela.screen.findByRole("button", { name: "Reativar" }),
    );
    tela.fireEvent.change(tela.screen.getByLabelText(/Senha/), {
      target: { value: "x" },
    });
    tela.fireEvent.click(
      tela.screen.getByRole("button", { name: "Confirmar" }),
    );
    await tela.waitFor(() =>
      expect(duplo.error).toHaveBeenCalledWith("Falha no servidor"),
    );
    expect(tela.screen.getByRole("dialog")).toBeTruthy();
  });

  it("Cancelar fecha o dialogo sem chamar a API", async () => {
    tela.render(<PacientesInativadosPanel />);
    tela.fireEvent.click(
      await tela.screen.findByRole("button", { name: "Reativar" }),
    );
    tela.fireEvent.click(tela.screen.getByRole("button", { name: "Cancelar" }));
    expect(tela.screen.queryByRole("dialog")).toBeNull();
    expect(duplo.reativar).not.toHaveBeenCalled();
  });

  it("sem permissao o botao fica desligado e o clique nao abre", async () => {
    duplo.podeReativar = false;
    tela.render(<PacientesInativadosPanel />);
    const botao = await tela.screen.findByRole("button", { name: "Reativar" });
    tela.fireEvent.click(botao);
    expect(tela.screen.queryByRole("dialog")).toBeNull();
  });

  it.each([
    [true, ["type", "class"]],
    [false, ["type", "disabled", "class"]],
    [undefined, ["type", "disabled", "class"]],
  ])("atributos do botao Reativar com permissao %s", async (pode, nomes) => {
    duplo.podeReativar = pode;
    tela.render(<PacientesInativadosPanel />);
    const botao = await tela.screen.findByRole("button", { name: "Reativar" });
    expect(botao.getAttributeNames()).toEqual(nomes);
    expect(botao.getAttribute("type")).toBe("button");
  });

  it("paginacao pede a pagina seguinte", async () => {
    duplo.listInativos.mockResolvedValue(
      pagina({ last: false, totalPages: 2 }),
    );
    tela.render(<PacientesInativadosPanel />);
    await tela.screen.findByText("Maria Oliveira");
    const botoes = tela.screen.getAllByRole("button");
    const anterior = botoes.find(
      (b) =>
        b.getAttribute("aria-label")?.startsWith("P") &&
        b.getAttribute("aria-label")?.endsWith("anterior"),
    );
    expect(anterior).toBeDisabled();
    const proxima = botoes.find((b) =>
      b.getAttribute("aria-label")?.endsWith("xima página"),
    );
    tela.fireEvent.click(proxima);
    await tela.waitFor(() =>
      expect(duplo.listInativos).toHaveBeenLastCalledWith({
        page: 1,
        size: 20,
      }),
    );
  });
});
