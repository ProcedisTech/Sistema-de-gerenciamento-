import React from "react";
import * as tela from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MetodosAssinaturaPanel } from "./MetodosAssinaturaPanel";

// Rede de caracterização: grava o que o original faz (caixa-preta).
const duplo = vi.hoisted(() => ({
  orgId: "org-1",
  podeEditar: true,
  getMinhas: vi.fn(),
  atualizar: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  reservas: [],
}));

vi.mock("../../services/api.js", () => ({
  organizacaoApi: {
    getMinhas: (...a) => duplo.getMinhas(...a),
    atualizar: (...a) => duplo.atualizar(...a),
  },
  getApiErrorToastMessage: (erro, reserva) => {
    duplo.reservas.push(reserva);
    return erro?.message || reserva;
  },
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: duplo.success, error: duplo.error }),
}));
vi.mock("../../contexts/OrgContext.jsx", () => ({
  useOrg: () => ({ orgId: duplo.orgId }),
}));
vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({ canSeeConfigClinica: duplo.podeEditar }),
}));

const SALVAR = { name: "Salvar configurações" };
const clinica = (extra = {}) => [{ id: "org-1", ...extra }];
const montar = (estrito = false) =>
  tela.render(
    estrito ? (
      <React.StrictMode>
        <MetodosAssinaturaPanel />
      </React.StrictMode>
    ) : (
      <MetodosAssinaturaPanel />
    ),
  );
const caixas = () => tela.screen.getAllByRole("checkbox");
const marcas = () => caixas().map((c) => c.checked);
function adiado() {
  let ok;
  let falha;
  const promessa = new Promise((res, rej) => {
    ok = res;
    falha = rej;
  });
  return { promessa, ok, falha };
}

beforeEach(() => {
  duplo.orgId = "org-1";
  duplo.podeEditar = true;
  duplo.reservas = [];
  duplo.getMinhas.mockReset().mockResolvedValue(clinica());
  duplo.atualizar.mockReset().mockResolvedValue({});
  duplo.success.mockReset();
  duplo.error.mockReset();
});
afterEach(tela.cleanup);

describe("MetodosAssinaturaPanel (rede)", () => {
  it("carregando: cabeçalho e três esqueletos, sem caixas nem botão; pede getMinhas sem argumentos", async () => {
    const d = adiado();
    duplo.getMinhas.mockReturnValue(d.promessa);
    const { container } = montar();
    expect(
      tela.screen.getByRole("heading", {
        level: 2,
        name: "Métodos de Assinatura",
      }),
    ).toBeVisible();
    expect(
      tela.screen.getByText(
        "Escolha quais métodos estarão disponíveis para o paciente assinar documentos na clínica.",
      ),
    ).toBeVisible();
    expect(tela.screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(tela.screen.queryByRole("button")).toBeNull();
    expect(container.querySelectorAll("section > div > div")).toHaveLength(3);
    expect(duplo.getMinhas).toHaveBeenCalledTimes(1);
    expect(duplo.getMinhas).toHaveBeenCalledWith();
    d.ok(clinica());
    await tela.screen.findByRole("button", SALVAR);
  });

  it("carregado: três caixas na ordem QR, Tablet, Link; sem aria-label/title; ícones aria-hidden; botão type=button", async () => {
    const { container } = montar();
    const botao = await tela.screen.findByRole("button", SALVAR);
    expect(botao).toHaveAttribute("type", "button");
    // barra fixa (06/12): Salvar só acende com alteração
    expect(botao).toBeDisabled();
    expect(caixas().map((c) => c.closest("label").textContent)).toEqual([
      "QR Code (Recomendado)O paciente escaneia o código com o próprio celular para ler e assinar. É o método mais seguro e higiênico.",
      "Tablet / Dispositivo da ClínicaO paciente lê e assina diretamente no tablet ou computador do profissional.",
      "Envio de Link (WhatsApp / E-mail)Habilita os botões para compartilhar o link de assinatura por WhatsApp, E-mail ou copiar o link manualmente.",
    ]);
    caixas().forEach((c) => {
      expect(c).toHaveAttribute("type", "checkbox");
      expect(c).not.toHaveAttribute("aria-label");
      expect(c).not.toHaveAttribute("title");
      expect(c).not.toHaveAttribute("name");
      expect(c).not.toHaveAttribute("disabled");
    });
    expect(container.querySelector("[role=status]")).toBeNull();
    const icones = container.querySelectorAll("label svg");
    expect(icones).toHaveLength(3);
    icones.forEach((s) => expect(s).toHaveAttribute("aria-hidden", "true"));
    expect(tela.screen.queryByText("Salvando…")).toBeNull();
    expect(
      tela.screen.queryByText("Selecione pelo menos um método de assinatura."),
    ).toBeNull();
  });

  it("flags null/0 contam como ligado; só false desliga; casa por organizacaoSaudeId aparado", async () => {
    duplo.getMinhas.mockResolvedValue([
      { id: "x" },
      {
        organizacaoSaudeId: " org-1 ",
        permiteAssinaturaQrCode: null,
        permiteAssinaturaTablet: false,
        permiteAssinaturaLink: 0,
      },
    ]);
    montar();
    await tela.screen.findByRole("button", SALVAR);
    expect(marcas()).toEqual([true, false, true]);
  });

  it("id numérico da clínica casa com orgId texto", async () => {
    duplo.orgId = 7;
    duplo.getMinhas.mockResolvedValue([
      { id: "7", permiteAssinaturaLink: false },
    ]);
    montar();
    await tela.screen.findByRole("button", SALVAR);
    expect(marcas()).toEqual([true, true, false]);
  });

  it("sem orgId: frase, sem chamada à API, sem botão de salvar; só 'Tentar novamente'", async () => {
    duplo.orgId = "";
    montar();
    expect(
      await tela.screen.findByText("Organização não definida."),
    ).toBeVisible();
    expect(duplo.getMinhas).not.toHaveBeenCalled();
    expect(tela.screen.queryByRole("button", SALVAR)).toBeNull();
    expect(tela.screen.queryByRole("heading")).toBeNull();
    expect(
      tela.screen.getByRole("button", { name: "Tentar novamente" }),
    ).toHaveAttribute("type", "button");
  });

  it("lista sem a clínica ou resposta que não é lista: frase de não achou", async () => {
    duplo.getMinhas.mockResolvedValue([{ id: "outra" }]);
    const a = montar();
    expect(
      await tela.screen.findByText(
        "Não foi possível carregar as configurações da clínica.",
      ),
    ).toBeVisible();
    a.unmount();
    duplo.getMinhas.mockResolvedValue({ nao: "lista" });
    montar();
    expect(
      await tela.screen.findByText(
        "Não foi possível carregar as configurações da clínica.",
      ),
    ).toBeVisible();
  });

  it("falha da API: mostra a mensagem do erro e pede a reserva 'Falha ao carregar configurações.'", async () => {
    duplo.getMinhas.mockRejectedValue(new Error("rede caiu"));
    montar();
    expect(await tela.screen.findByText("rede caiu")).toBeVisible();
    expect(duplo.reservas).toContain("Falha ao carregar configurações.");
    expect(tela.screen.queryByRole("checkbox")).toBeNull();
  });

  it("falha sem mensagem cai na reserva", async () => {
    duplo.getMinhas.mockRejectedValue({});
    montar();
    expect(
      await tela.screen.findByText("Falha ao carregar configurações."),
    ).toBeVisible();
  });

  it("Tentar novamente: mostra o esqueleto, refaz o pedido e limpa o erro ao achar", async () => {
    duplo.getMinhas.mockRejectedValueOnce(new Error("rede caiu"));
    montar();
    await tela.screen.findByText("rede caiu");
    const d = adiado();
    duplo.getMinhas.mockReturnValueOnce(d.promessa);
    tela.fireEvent.click(
      tela.screen.getByRole("button", { name: "Tentar novamente" }),
    );
    expect(tela.screen.queryByText("rede caiu")).toBeNull();
    expect(tela.screen.queryByRole("button")).toBeNull();
    expect(duplo.getMinhas).toHaveBeenCalledTimes(2);
    d.ok(clinica({ permiteAssinaturaTablet: false }));
    await tela.screen.findByRole("button", SALVAR);
    expect(marcas()).toEqual([true, false, true]);
    expect(tela.screen.queryByText("rede caiu")).toBeNull();
  });

  it("sem permissão: faixa role=status, caixas clicáveis, sem botão salvar", async () => {
    duplo.podeEditar = false;
    montar();
    const faixa = await tela.screen.findByRole("status");
    expect(faixa).toHaveTextContent(
      "Você não tem permissão para editar os dados da clínica. Entre em contato com um administrador.",
    );
    expect(tela.screen.queryByRole("button")).toBeNull();
    expect(caixas()).toHaveLength(3);
    tela.fireEvent.click(caixas()[1]);
    expect(marcas()).toEqual([true, false, true]);
    expect(duplo.atualizar).not.toHaveBeenCalled();
  });

  it("alternar caixa liga/desliga; aviso de zero métodos aparece e some", async () => {
    montar();
    await tela.screen.findByRole("button", SALVAR);
    caixas().forEach((c) => tela.fireEvent.click(c));
    expect(marcas()).toEqual([false, false, false]);
    expect(tela.screen.getByRole("button", SALVAR)).toBeDisabled();
    expect(
      tela.screen.getByText("Selecione pelo menos um método de assinatura."),
    ).toBeVisible();
    tela.fireEvent.click(caixas()[2]);
    expect(marcas()).toEqual([false, false, true]);
    expect(tela.screen.getByRole("button", SALVAR)).toBeEnabled();
    expect(
      tela.screen.queryByText("Selecione pelo menos um método de assinatura."),
    ).toBeNull();
  });

  it("salvar: atualizar(orgId, três booleanos), aviso de sucesso, recarga silenciosa aplica o servidor", async () => {
    duplo.getMinhas
      .mockResolvedValueOnce(clinica({ permiteAssinaturaLink: false }))
      .mockResolvedValueOnce(
        clinica({
          permiteAssinaturaTablet: false,
          permiteAssinaturaQrCode: true,
          permiteAssinaturaLink: true,
        }),
      );
    montar();
    await tela.screen.findByRole("button", SALVAR);
    tela.fireEvent.click(caixas()[0]); // QR off
    tela.fireEvent.click(tela.screen.getByRole("button", SALVAR));
    await tela.waitFor(() => expect(duplo.success).toHaveBeenCalled());
    expect(duplo.atualizar).toHaveBeenCalledTimes(1);
    expect(duplo.atualizar).toHaveBeenCalledWith("org-1", {
      permiteAssinaturaTablet: true,
      permiteAssinaturaQrCode: false,
      permiteAssinaturaLink: false,
    });
    expect(Object.keys(duplo.atualizar.mock.calls[0][1])).toEqual([
      "permiteAssinaturaTablet",
      "permiteAssinaturaQrCode",
      "permiteAssinaturaLink",
    ]);
    expect(duplo.success).toHaveBeenCalledWith(
      "Métodos de assinatura salvos com sucesso.",
    );
    expect(duplo.error).not.toHaveBeenCalled();
    await tela.waitFor(() => expect(duplo.getMinhas).toHaveBeenCalledTimes(2));
    await tela.waitFor(() => expect(marcas()).toEqual([true, false, true]));
    // barra fixa (06/12): Salvar só acende com alteração
    expect(tela.screen.getByRole("button", SALVAR)).toBeDisabled();
  });

  it("salvar em andamento: 'Salvando…' desabilitado com ícone girando; volta ao fim", async () => {
    const d = adiado();
    duplo.atualizar.mockReturnValue(d.promessa);
    montar();
    await tela.screen.findByRole("button", SALVAR);
    tela.fireEvent.click(caixas()[2]);
    tela.fireEvent.click(tela.screen.getByRole("button", SALVAR));
    const botao = await tela.screen.findByRole("button", { name: "Salvando…" });
    expect(botao).toBeDisabled();
    expect(botao.querySelector("svg")).toHaveClass("animate-spin");
    tela.fireEvent.click(botao);
    expect(duplo.atualizar).toHaveBeenCalledTimes(1);
    d.ok({});
    await tela.screen.findByRole("button", SALVAR);
    // barra fixa (06/12): Salvar só acende com alteração
    expect(tela.screen.getByRole("button", SALVAR)).toBeDisabled();
  });

  it("erro ao salvar: aviso de erro (mensagem ou reserva), sem sucesso, sem recarga, botão volta", async () => {
    duplo.atualizar.mockRejectedValueOnce(new Error("proibido"));
    montar();
    await tela.screen.findByRole("button", SALVAR);
    tela.fireEvent.click(caixas()[2]);
    tela.fireEvent.click(tela.screen.getByRole("button", SALVAR));
    await tela.waitFor(() =>
      expect(duplo.error).toHaveBeenCalledWith("proibido"),
    );
    expect(duplo.reservas).toContain("Erro ao salvar métodos de assinatura.");
    expect(duplo.success).not.toHaveBeenCalled();
    expect(duplo.getMinhas).toHaveBeenCalledTimes(1);
    await tela.waitFor(() =>
      expect(tela.screen.getByRole("button", SALVAR)).toBeEnabled(),
    );
    duplo.atualizar.mockRejectedValueOnce({});
    tela.fireEvent.click(tela.screen.getByRole("button", SALVAR));
    await tela.waitFor(() =>
      expect(duplo.error).toHaveBeenLastCalledWith(
        "Erro ao salvar métodos de assinatura.",
      ),
    );
  });

  it("recarga silenciosa que falha não troca a tela pelo erro de carga", async () => {
    duplo.getMinhas
      .mockResolvedValueOnce(clinica())
      .mockRejectedValueOnce(new Error("segunda falhou"));
    montar();
    await tela.screen.findByRole("button", SALVAR);
    tela.fireEvent.click(caixas()[2]);
    tela.fireEvent.click(tela.screen.getByRole("button", SALVAR));
    await tela.waitFor(() => expect(duplo.getMinhas).toHaveBeenCalledTimes(2));
    // barra fixa (06/12): Salvar só acende com alteração
    await tela.waitFor(() =>
      expect(tela.screen.getByRole("button", SALVAR)).toBeDisabled(),
    );
    expect(tela.screen.queryByText("segunda falhou")).toBeNull();
    expect(caixas()).toHaveLength(3);
  });

  it("StrictMode: carrega e salva igual", async () => {
    duplo.getMinhas.mockResolvedValue(
      clinica({ permiteAssinaturaLink: false }),
    );
    montar(true);
    await tela.screen.findByRole("button", SALVAR);
    expect(marcas()).toEqual([true, true, false]);
    expect(duplo.getMinhas.mock.calls.length).toBeGreaterThanOrEqual(1);
    tela.fireEvent.click(caixas()[2]);
    tela.fireEvent.click(tela.screen.getByRole("button", SALVAR));
    await tela.waitFor(() => expect(duplo.atualizar).toHaveBeenCalledTimes(1));
    expect(duplo.atualizar).toHaveBeenCalledWith("org-1", {
      permiteAssinaturaTablet: true,
      permiteAssinaturaQrCode: true,
      permiteAssinaturaLink: true,
    });
  });
});
