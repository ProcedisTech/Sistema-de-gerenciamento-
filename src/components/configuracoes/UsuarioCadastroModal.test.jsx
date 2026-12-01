import * as React from "react";
import { render, screen } from "@testing-library/react";
import { cleanup, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { default as UsuarioCadastroModal } from "./UsuarioCadastroModal";

const dubles = vi.hoisted(() => ({
  aviso: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  ler: vi.fn(),
  gravar: vi.fn(),
  enviarFoto: vi.fn(),
  lerAssinatura: vi.fn(),
  gravarAssinatura: vi.fn(),
}));

vi.mock("../../services/api", () => {
  const ponte =
    (nome) =>
    (...argumentos) =>
      dubles[nome](...argumentos);
  return {
    perfilApi: {
      buscar: ponte("ler"),
      atualizar: ponte("gravar"),
      uploadFoto: ponte("enviarFoto"),
      buscarAssinatura: ponte("lerAssinatura"),
      salvarAssinatura: ponte("gravarAssinatura"),
    },
    getApiErrorToastMessage: (falha, reserva) => falha?.message || reserva,
  };
});

vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => dubles.aviso,
}));

vi.mock("../hooks/useFusoClinica.js", async () => ({
  useFusoClinica: () => ({ pronto: true, fuso: "America/Sao_Paulo" }),
}));

vi.mock("../../hooks/useEstadosCivis.js", async () => ({
  useEstadosCivis: () => ({
    loading: false,
    error: null,
    reload: vi.fn(),
    estadosCivis: [{ nome: "Solteiro(a)", id: "civil" }],
  }),
}));

// Assinatura falsa: só o par de botões que o cadastro aciona.
vi.mock("../journey/Step4LGPD.jsx", async () => ({
  SignatureFullscreenModal: (props) => {
    if (!props.open) return null;
    const comum = { type: "button", disabled: props.saving };
    return React.createElement(
      "div",
      {
        role: "dialog",
        "aria-label": props.title,
        "data-signature-dialog": "",
      },
      React.createElement(
        "button",
        { ...comum, "aria-label": "Fechar", onClick: props.onClose },
        "x",
      ),
      React.createElement(
        "button",
        {
          ...comum,
          onClick: () =>
            props.onConfirm("data:image/png;base64,assinatura-falsa"),
        },
        "Confirmar assinatura",
      ),
    );
  },
}));

const PERFIL = Object.assign(
  {
    uf: "SP",
    cidade: "São Paulo",
    bairro: "Bela Vista",
    complemento: "Sala 10",
    numero: "1000",
    logradouro: "Avenida Paulista",
    cep: "01310000",
    estadoCivilId: "civil",
  },
  {
    dataNascimento: "1990-05-15",
    cpf: "529.982.247-25",
    statusPresenca: "online",
    fotoUrl: null,
    telefone: "11988887777",
    apelido: "Maria",
    nomeCompleto: "Maria Souza",
    email: "maria@clinica.test",
    id: "user-id",
  },
);

let aoFechar;
let aoSalvar;
let aoMidia;

const abrir = (extras = {}) =>
  render(
    <UsuarioCadastroModal
      {...extras}
      onClose={aoFechar}
      onSaved={aoSalvar}
      onMediaAtualizada={aoMidia}
    />,
  );

// Rótulos de campo obrigatório terminam em " *", então casamos só o começo.
const porRotulo = (texto) => new RegExp(`^${texto}`);
const campo = (texto) => screen.getByLabelText(porRotulo(texto));
const aguardarCampo = (texto) => screen.findByLabelText(porRotulo(texto));
const botao = (name) => screen.getByRole("button", { name });
const clicarSalvar = () => fireEvent.click(botao("Salvar alterações"));
const digitar = (texto, value) =>
  fireEvent.change(campo(texto), { target: { value } });

async function abrirEdicao() {
  await aguardarCampo("Nome completo");
  fireEvent.click(botao("Editar"));
}

beforeEach(function prepararDubles() {
  window.matchMedia = vi.fn().mockImplementation((media) => ({
    media,
    matches: false,
    onchange: null,
    removeEventListener: vi.fn(),
    addEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
  aoFechar = vi.fn();
  aoSalvar = vi.fn();
  aoMidia = vi.fn();
  dubles.ler.mockReset().mockResolvedValue(PERFIL);
  dubles.gravar
    .mockReset()
    .mockImplementation(async (enviado) => ({ id: "user-id", ...enviado }));
  dubles.enviarFoto
    .mockReset()
    .mockResolvedValue({ fotoUrl: "https://exemplo.test/foto.webp" });
  dubles.lerAssinatura
    .mockReset()
    .mockResolvedValue({ assinaturaPadrao: null });
  dubles.gravarAssinatura.mockReset().mockResolvedValue({});
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(function desfazerCena() {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  cleanup();
});

describe("UsuarioCadastroModal", () => {
  it("abre só para leitura e, ao editar, libera os campos sem consultar CEP nem salvar", async () => {
    abrir();
    expect(
      screen.getByRole("dialog", { name: "Cadastro do Usuário" }),
    ).toBeInTheDocument();
    await aguardarCampo("Nome completo");
    expect(campo("Nome completo")).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "Salvar alterações" }),
    ).toBeNull();

    fireEvent.click(botao("Editar"));

    expect(
      screen.getByRole("dialog", { name: "Editar Cadastro" }),
    ).toBeInTheDocument();
    expect(campo("Nome completo")).toBeEnabled();
    expect(campo("CPF")).toBeDisabled();
    expect(campo("CEP")).toHaveValue("01310000");
    await new Promise((fim) => setTimeout(fim, 300));
    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(dubles.gravar).not.toHaveBeenCalled();
  });

  it("grava o cadastro com os textos aparados e devolve ao pai a resposta do servidor", async () => {
    abrir();
    await abrirEdicao();
    digitar("Nome completo", "  Maria Silva  ");
    digitar("Complemento", "");
    clicarSalvar();

    await waitFor(() => expect(dubles.gravar).toHaveBeenCalledTimes(1));
    const [enviado] = dubles.gravar.mock.calls[0];
    expect(enviado).toMatchObject({
      nomeCompleto: "Maria Silva",
      cpf: "52998224725",
      telefone: "11988887777",
      complemento: "",
      cep: "01310000",
      dataNascimento: "1990-05-15",
    });
    expect(enviado).not.toHaveProperty("id");
    await waitFor(() => expect(aoSalvar).toHaveBeenCalledTimes(1));
    expect(aoSalvar.mock.calls[0][0]).toMatchObject({
      nomeCompleto: "Maria Silva",
      id: "user-id",
    });
  });

  it("trata 409 como CPF repetido: mantém a edição, libera o CPF e não avisa o pai", async () => {
    const duplicado = new Error(
      "Já existe um usuário cadastrado com este CPF.",
    );
    duplicado.status = 409;
    dubles.gravar.mockRejectedValue(duplicado);
    abrir();
    await abrirEdicao();
    clicarSalvar();

    expect(
      (
        await screen.findAllByText(
          "Já existe um usuário cadastrado com este CPF.",
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(dubles.aviso.error).toHaveBeenCalledWith(
      "Já existe um usuário cadastrado com este CPF.",
    );
    expect(campo("CPF")).toBeEnabled();
    expect(campo("CPF")).toHaveAttribute("aria-invalid", "true");
    expect(aoSalvar).not.toHaveBeenCalled();
  });

  it("barra CPF inválido e nascimento no futuro antes de chamar o servidor", async () => {
    abrir();
    await abrirEdicao();
    fireEvent.click(botao("Alterar CPF"));
    digitar("CPF", "11111111111");
    digitar("Data de nascimento", "01/01/2999");
    clicarSalvar();

    await waitFor(() =>
      expect(campo("CPF")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(campo("Data de nascimento")).toHaveAttribute("aria-invalid", "true");
    expect(dubles.gravar).not.toHaveBeenCalled();
  });

  it("prende o Tab na janela, fecha com Escape e devolve o foco a quem abriu", async () => {
    const origem = document.body.appendChild(document.createElement("button"));
    origem.focus();
    const { unmount } = abrir();
    await abrirEdicao();

    const sair = botao("Fechar cadastro do usuário");
    const janela = screen.getByRole("dialog", { name: "Editar Cadastro" });
    const alcancaveis = [
      ...janela.querySelectorAll(
        'button, input:not([type="hidden"]), select, textarea, a[href], [tabindex="0"]',
      ),
    ].filter((item) => !item.disabled && !item.closest(".sr-only"));
    expect(alcancaveis.at(0)).toBe(sair);

    sair.focus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(alcancaveis.at(-1));
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(sair);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(aoFechar).toHaveBeenCalledTimes(1);

    unmount();
    expect(document.activeElement).toBe(origem);
    origem.remove();
  });

  it("clicar no fundo fecha a janela uma vez; clicar dentro não fecha", async () => {
    abrir();
    await aguardarCampo("Nome completo");

    fireEvent.click(screen.getByRole("dialog"));
    expect(aoFechar).not.toHaveBeenCalled();
    fireEvent.click(botao("Fechar cadastro pelo fundo"));
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it("enquanto grava não deixa fechar nem enviar de novo", async () => {
    let liberar;
    dubles.gravar.mockReturnValue(new Promise((ok) => (liberar = ok)));
    abrir();
    await abrirEdicao();
    clicarSalvar();

    expect(await screen.findByText("Salvando…")).toBeInTheDocument();
    expect(botao("Fechar cadastro do usuário")).toBeDisabled();
    expect(botao("Fechar cadastro pelo fundo")).toBeDisabled();
    fireEvent.keyDown(document.body, { key: "Escape" });
    fireEvent.click(botao("Fechar cadastro pelo fundo"));
    fireEvent.submit(campo("Nome completo").closest("form"));
    expect(dubles.gravar).toHaveBeenCalledTimes(1);
    expect(aoFechar).not.toHaveBeenCalled();

    liberar({ id: "user-id" });
    await waitFor(() => expect(aoSalvar).toHaveBeenCalledTimes(1));
  });

  it("falha ao ler o cadastro oferece nova tentativa e não deixa salvar nada", async () => {
    dubles.ler.mockRejectedValueOnce(new Error("Falha ao carregar perfil"));
    abrir();

    expect(await screen.findByText("Falha ao carregar perfil")).toBeVisible();
    fireEvent.click(botao("Editar"));
    expect(
      screen.queryByRole("button", { name: "Salvar alterações" }),
    ).toBeNull();
    fireEvent.click(botao("Tentar novamente"));
    expect(await screen.findByDisplayValue("Maria Souza")).toBeInTheDocument();
    expect(dubles.ler).toHaveBeenCalledTimes(2);
  });

  it("envia a foto, avisa a identidade e, ao remover, grava o cadastro sem foto", async () => {
    dubles.ler.mockResolvedValue({ ...PERFIL, fotoUrl: "antiga.webp" });
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: vi.fn(() => "blob:previa"),
      revokeObjectURL: vi.fn(),
    });
    const { container } = abrir();
    await abrirEdicao();

    const imagem = new File(["x"], "foto.png", { type: "image/png" });
    const seletor = document.querySelector('input[type="file"]');
    expect(seletor).not.toBeNull();
    expect(container.contains(seletor)).toBe(false);
    fireEvent.change(seletor, { target: { files: [imagem] } });

    await waitFor(() => expect(dubles.enviarFoto).toHaveBeenCalledWith(imagem));
    await waitFor(() =>
      expect(aoMidia).toHaveBeenCalledWith(
        expect.objectContaining({ fotoUrl: "https://exemplo.test/foto.webp" }),
      ),
    );

    fireEvent.click(botao("Remover foto"));
    clicarSalvar();
    await waitFor(() => expect(dubles.gravar).toHaveBeenCalledTimes(1));
    expect(dubles.gravar.mock.calls[0][0].fotoUrl).toBeFalsy();
  });

  it("confirma a assinatura padrão pela API do próprio perfil", async () => {
    abrir();
    await abrirEdicao();
    fireEvent.click(botao("Adicionar assinatura padrão"));
    expect(
      await screen.findByRole("dialog", { name: "Assinatura padrão" }),
    ).toBeInTheDocument();
    fireEvent.click(botao("Confirmar assinatura"));
    return waitFor(() =>
      expect(dubles.gravarAssinatura).toHaveBeenCalledWith(
        "data:image/png;base64,assinatura-falsa",
      ),
    );
  });

  it("falha no envio da foto mantém a foto anterior e permite tentar outra vez", async () => {
    dubles.ler.mockResolvedValue({
      ...PERFIL,
      fotoUrl: "https://exemplo.test/anterior.webp",
    });
    dubles.enviarFoto.mockRejectedValue(new Error("Foto indisponível"));
    abrir();
    await abrirEdicao();

    fireEvent.change(document.querySelector('input[type="file"]'), {
      target: { files: [new File(["x"], "foto.png", { type: "image/png" })] },
    });

    await waitFor(() =>
      expect(dubles.aviso.error).toHaveBeenCalledWith("Foto indisponível"),
    );
    expect(botao("Alterar foto de perfil")).toBeEnabled();
    expect(
      document.querySelector('img[src="https://exemplo.test/anterior.webp"]'),
    ).not.toBeNull();
    expect(aoMidia).not.toHaveBeenCalled();
  });

  it("Escape com a assinatura aberta fecha só a assinatura e mantém o cadastro", async () => {
    abrir();
    await abrirEdicao();
    fireEvent.click(botao("Adicionar assinatura padrão"));
    await screen.findByRole("dialog", { name: "Assinatura padrão" });

    fireEvent.keyDown(document.body, { key: "Escape" });

    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Assinatura padrão" }),
      ).toBeNull(),
    );
    expect(
      screen.getByRole("dialog", { name: "Editar Cadastro" }),
    ).toBeInTheDocument();
    expect(aoFechar).not.toHaveBeenCalled();
  });

  it("para um colaborador mostra só a visualização, sem o botão Editar, e leva ao acesso", async () => {
    const irParaAcesso = vi.fn();
    abrir({
      onAlterarAcesso: irParaAcesso,
      canManageUsers: true,
      isSelf: false,
      pessoa: {
        perfilAcessoNome: "Profissional Clínico",
        roleName: "Médica",
        nomeCompleto: "Dra. Camila Souza",
        usuarioId: "user-camila",
        id: "role-camila",
      },
    });
    expect(
      screen.getByRole("dialog", { name: "Cadastro do Colaborador" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Visualização dos dados cadastrais de Dra. Camila Souza",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
    expect(await aguardarCampo("Nome completo")).toBeDisabled();
    for (const texto of [
      "Cargo e Perfil de Acesso",
      "Médica",
      "Profissional Clínico",
    ]) {
      expect(screen.getByText(texto)).toBeInTheDocument();
    }
    fireEvent.click(botao("Alterar Acesso & Permissões"));
    expect(irParaAcesso).toHaveBeenCalledTimes(1);
  });

  it("monta dentro de React.StrictMode, trava a rolagem e a devolve ao desmontar", async () => {
    document.body.style.overflow = "auto";
    const { unmount } = render(
      <React.StrictMode>
        <UsuarioCadastroModal onClose={aoFechar} onSaved={aoSalvar} />
      </React.StrictMode>,
    );

    expect(
      screen.getAllByRole("dialog", { name: "Cadastro do Usuário" }),
    ).toHaveLength(1);
    expect(document.body.style.overflow).toBe("hidden");
    await aguardarCampo("Nome completo");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(aoFechar).toHaveBeenCalledTimes(1);

    unmount();
    expect(document.body.style.overflow).toBe("auto");
    document.body.style.overflow = "";
  });
});
