import React from "react";
import {
  render,
  screen,
  cleanup,
  fireEvent,
  act,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PerfilProfissionalPanel } from "./PerfilProfissionalPanel";

// Rede de segurança (caixa-preta): fixa o comportamento atual do painel.
const api = vi.hoisted(() => ({
  aviso: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  buscar: vi.fn(),
  atualizar: vi.fn(),
  uploadFoto: vi.fn(),
  buscarAssinatura: vi.fn(),
  salvarAssinatura: vi.fn(),
  modal: { props: null },
}));

vi.mock("../../services/api", () => ({
  perfilApi: {
    buscar: (...a) => api.buscar(...a),
    atualizar: (...a) => api.atualizar(...a),
    uploadFoto: (...a) => api.uploadFoto(...a),
    buscarAssinatura: (...a) => api.buscarAssinatura(...a),
    salvarAssinatura: (...a) => api.salvarAssinatura(...a),
  },
  getApiErrorToastMessage: (falha, reserva) => falha?.message || reserva,
}));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => api.aviso }));
vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ pronto: true, fuso: "America/Sao_Paulo" }),
}));
vi.mock("../../hooks/useEstadosCivis.js", () => ({
  useEstadosCivis: () => ({
    reload: vi.fn(),
    error: undefined,
    loading: false,
    estadosCivis: [{ nome: "Solteiro(a)", id: "civil" }],
  }),
}));
vi.mock("../journey/Step4LGPD.jsx", () => ({
  SignatureFullscreenModal: (props) => {
    api.modal.props = props;
    return props.open ? <div data-testid="modal-assinatura" /> : null;
  },
}));

const PERFIL = {
  id: "u1",
  nomeCompleto: "Maria Souza",
  apelido: "Maria",
  telefone: "11988887777",
  fotoUrl: null,
  statusPresenca: "online",
  cpf: "529.982.247-25",
  dataNascimento: "1990-05-15",
  estadoCivilId: "civil",
  cep: "01310000",
  logradouro: "Av",
  numero: "1",
  complemento: "",
  bairro: "B",
  cidade: "SP",
  uf: "SP",
  cargoNome: "medico",
  perfilAcessoNome: "Clin",
};
const CORPO_BASE = {
  nomeCompleto: "Maria Souza",
  apelido: "Maria",
  telefone: "11988887777",
  statusPresenca: "online",
  fotoUrl: "",
  cpf: "52998224725",
  dataNascimento: "1990-05-15",
  estadoCivilId: "civil",
  cep: "01310000",
  logradouro: "Av",
  numero: "1",
  complemento: "",
  bairro: "B",
  cidade: "SP",
  uf: "SP",
};

const tick = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
const montar = async (ui) => {
  const r = render(ui);
  await tick();
  return r;
};
const form = () => document.querySelector("form");
const enviar = async () => {
  fireEvent.submit(form());
  await tick();
};
const cpfInput = () =>
  document.querySelector('input[placeholder="000.000.000-00"]');
const nascInput = () =>
  document.querySelector('input[placeholder="DD/MM/AAAA"]');
const telInput = () =>
  document.querySelector('input[placeholder="(00) 00000-0000"]');
const alertas = () =>
  [...document.querySelectorAll("[role=alert]")].map((a) => a.textContent);
const png = () => new File(["x"], "a.png", { type: "image/png" });
const arquivoInput = () => document.querySelector("input[type=file]");
const estaPressionado = (n) =>
  screen.getByRole("button", { name: n }).getAttribute("aria-pressed");
const nomeInput = () => screen.getByLabelText(/^Nome completo/);
const botao = (n) => screen.getByRole("button", { name: n });

beforeEach(() => {
  window.matchMedia = vi.fn((m) => ({
    media: m,
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  Object.values(api.aviso).forEach((f) => f.mockReset());
  api.buscar.mockReset().mockResolvedValue(PERFIL);
  api.atualizar
    .mockReset()
    .mockImplementation(async (b) => ({ id: "u1", ...b }));
  api.uploadFoto.mockReset();
  api.buscarAssinatura
    .mockReset()
    .mockResolvedValue({ assinaturaPadrao: null });
  api.salvarAssinatura.mockReset().mockResolvedValue({});
  api.modal.props = null;
  URL.createObjectURL = vi.fn(() => "blob:abc");
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

describe("PerfilProfissionalPanel rede: carga", () => {
  it("perfil próprio: atributos dos campos, botões e chamadas sem argumento", async () => {
    await montar(<PerfilProfissionalPanel />);
    expect(api.buscar).toHaveBeenCalledWith();
    expect(api.buscarAssinatura).toHaveBeenCalledWith();
    expect(
      screen.getByRole("heading", { name: "Meu Perfil" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Informações pessoais e identidade profissional"),
    ).toBeInTheDocument();
    const nome = nomeInput();
    expect([
      nome.type,
      nome.value,
      nome.autocomplete,
      nome.getAttribute("aria-invalid"),
    ]).toEqual(["text", "Maria Souza", "name", "false"]);
    const ap = screen.getByLabelText(/^Apelido/);
    expect([ap.value, ap.autocomplete]).toEqual(["Maria", "nickname"]);
    const tel = screen.getByLabelText(/^Telefone \/ WhatsApp/);
    expect([
      tel.type,
      tel.value,
      tel.placeholder,
      tel.autocomplete,
      tel.inputMode,
    ]).toEqual(["tel", "(11) 98888-7777", "(00) 00000-0000", "tel", "numeric"]);
    const cpf = screen.getByLabelText(/^CPF/);
    expect([
      cpf.value,
      cpf.placeholder,
      cpf.maxLength,
      cpf.autocomplete,
      cpf.disabled,
      cpf.inputMode,
    ]).toEqual([
      "529.982.247-25",
      "000.000.000-00",
      14,
      "off",
      true,
      "numeric",
    ]);
    const nasc = screen.getByLabelText(/^Data de nascimento/);
    expect([
      nasc.value,
      nasc.placeholder,
      nasc.maxLength,
      nasc.autocomplete,
      nasc.inputMode,
    ]).toEqual(["15/05/1990", "DD/MM/AAAA", 10, "bday", "numeric"]);
    expect(
      screen.getByText(
        "Opcional — informe o CEP para preencher automaticamente",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/^\d+ anos$/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Estado civil/)).toHaveValue("civil");
    expect(arquivoInput().accept).toBe("image/*");
    expect(arquivoInput().className).toContain("sr-only");
    expect(botao("Alterar foto de perfil")).toHaveAttribute("type", "button");
    expect(screen.getByText("Foto de perfil (opcional)")).toBeInTheDocument();
    expect(screen.getByText("Presença")).toBeInTheDocument();
    expect(botao("Salvar alterações")).toHaveAttribute("type", "submit");
    expect(botao("Cancelar")).toHaveAttribute("type", "button");
    expect(botao("Adicionar assinatura padrão")).toBeEnabled();
    expect(
      screen.getByText("Clique para adicionar sua assinatura"),
    ).toBeInTheDocument();
    expect(screen.getByText(/CPF já cadastrado/)).toBeInTheDocument();
    expect(form()).not.toHaveAttribute("role");
    expect(form()).not.toHaveAttribute("aria-busy");
    expect(form()).toHaveAttribute("novalidate");
    expect(
      screen.getByText("Informações Pessoais & Documentos"),
    ).toBeInTheDocument();
    expect(screen.getByText("Endereço")).toBeInTheDocument();
    expect(screen.getByText("Identidade Profissional")).toBeInTheDocument();
  });

  it("modal: não mostra o cabeçalho Meu Perfil", async () => {
    await montar(<PerfilProfissionalPanel modal />);
    expect(screen.queryByRole("heading", { name: "Meu Perfil" })).toBeNull();
    expect(form().className).toBe("space-y-6 p-5");
  });

  it("cargo e perfil de acesso vindos do servidor, com rótulos e texto fixo", async () => {
    await montar(<PerfilProfissionalPanel modal />);
    expect(
      [...document.querySelectorAll("dd")].map((d) => d.textContent),
    ).toEqual(["Médico", "Clin"]);
    expect(screen.getByText("Cargo")).toBeInTheDocument();
    expect(screen.getByText("Perfil de Acesso")).toBeInTheDocument();
    expect(
      screen.getByText(
        /Cargo e perfil de acesso são definidos pela administração/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Alterar Acesso")).toBeNull();
  });

  it("sem cargo nem perfil mostra os textos reserva", async () => {
    api.buscar.mockResolvedValue({
      ...PERFIL,
      cargoNome: "",
      perfilAcessoNome: "",
    });
    await montar(<PerfilProfissionalPanel modal />);
    expect(
      [...document.querySelectorAll("dd")].map((d) => d.textContent),
    ).toEqual(["Sem cargo atribuído", "Perfil Personalizado"]);
  });

  it("nomes em snake_case, foto resolvida, assinatura aparada e telefone mascarado", async () => {
    api.buscar.mockResolvedValue({
      usuarioNome: "Snake",
      status_presenca: "atendendo",
      foto_url: "/p/a.png",
      data_nascimento: "2000-01-02T00:00",
      estado_civil_id: "civil",
      roleName: "enfermeiro",
      telefone: "(11) 9999-8888",
    });
    api.buscarAssinatura.mockResolvedValue({
      assinatura_padrao: "  data:SIG ",
    });
    await montar(<PerfilProfissionalPanel modal />);
    expect(nomeInput()).toHaveValue("Snake");
    expect(estaPressionado("Atendendo")).toBe("true");
    expect(estaPressionado("Online")).toBe("false");
    expect(nascInput()).toHaveValue("02/01/2000");
    expect(telInput()).toHaveValue("(11) 9999-8888");
    expect(cpfInput()).toBeEnabled();
    expect(cpfInput()).toHaveValue("");
    const fotos = [...document.querySelectorAll("img")];
    expect(fotos).toHaveLength(2);
    expect(fotos[0].src.endsWith("/p/a.png")).toBe(true);
    expect(fotos[0].getAttribute("alt")).toBe("");
    expect(fotos[1].getAttribute("src")).toBe("data:SIG");
    expect(fotos[1].getAttribute("alt")).toBe("Assinatura padrão");
    expect(botao("Alterar assinatura padrão")).toBeInTheDocument();
    expect(screen.getByText("Alterar assinatura")).toBeInTheDocument();
    expect(botao("Remover foto")).toBeInTheDocument();
    expect(botao("Remover assinatura")).toBeInTheDocument();
    expect(screen.queryByText("Alterar CPF")).toBeNull();
  });

  it("falha ao carregar a assinatura é silenciosa", async () => {
    api.buscarAssinatura.mockRejectedValue(new Error("sem"));
    await montar(<PerfilProfissionalPanel modal />);
    expect(alertas()).toEqual([]);
    expect(api.aviso.error).not.toHaveBeenCalled();
    expect(botao("Adicionar assinatura padrão")).toBeInTheDocument();
  });

  it("carregando: esqueleto sem campos", async () => {
    api.buscar.mockReturnValue(new Promise(() => {}));
    render(<PerfilProfissionalPanel modal />);
    expect(document.querySelectorAll(".animate-pulse").length).toBe(5 + 4 * 3);
    expect(screen.queryByLabelText(/^Nome completo/)).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Salvar alterações" }),
    ).toBeNull();
  });

  it.each([
    [
      "rejeição com mensagem",
      () => api.buscar.mockRejectedValue(new Error("fora")),
      "fora",
    ],
    [
      "rejeição sem mensagem",
      () => api.buscar.mockRejectedValue({}),
      "Falha de rede ao carregar o perfil.",
    ],
    [
      "resposta nula",
      () => api.buscar.mockResolvedValue(null),
      "Resposta inválida do servidor.",
    ],
    [
      "resposta que não é objeto",
      () => api.buscar.mockResolvedValue("x"),
      "Resposta inválida do servidor.",
    ],
  ])(
    "erro de carga (%s) mostra a mensagem e Tentar novamente",
    async (_n, preparar, texto) => {
      preparar();
      await montar(<PerfilProfissionalPanel />);
      expect(screen.getByText(texto)).toBeInTheDocument();
      expect(screen.queryByLabelText(/^Nome completo/)).toBeNull();
      expect(botao("Tentar novamente")).toHaveAttribute("type", "button");
    },
  );

  it("Tentar novamente refaz a consulta e mostra os dados", async () => {
    api.buscar
      .mockRejectedValueOnce(new Error("fora"))
      .mockResolvedValue(PERFIL);
    await montar(<PerfilProfissionalPanel />);
    fireEvent.click(botao("Tentar novamente"));
    await tick();
    expect(nomeInput()).toHaveValue("Maria Souza");
    expect(api.buscar).toHaveBeenCalledTimes(2);
  });

  it("colaborador (não é o próprio): usa os dados do pai, sem rede", async () => {
    const col = {
      usuarioId: "u9",
      usuarioNome: "Col",
      cpf: "12345678909",
      data_nascimento: "1980-01-01",
    };
    await montar(
      <PerfilProfissionalPanel modal isSelf={false} colaborador={col} />,
    );
    expect(api.buscar).not.toHaveBeenCalled();
    expect(api.buscarAssinatura).not.toHaveBeenCalled();
    expect(nomeInput()).toHaveValue("Col");
    expect(cpfInput()).toHaveValue("123.456.789-09");
    expect(cpfInput()).toBeDisabled();
    expect(nascInput()).toHaveValue("01/01/1980");
    await enviar();
    expect(api.atualizar).not.toHaveBeenCalled(); // falta telefone
    expect(screen.getByText("Telefone é obrigatório.")).toBeInTheDocument();
  });

  it("isSelf falso sem colaborador cai na consulta do perfil, sem assinatura", async () => {
    await montar(<PerfilProfissionalPanel modal isSelf={false} />);
    expect(api.buscar).toHaveBeenCalledTimes(1);
    expect(api.buscarAssinatura).not.toHaveBeenCalled();
  });

  it("somente leitura: campos desabilitados, sem Salvar/Cancelar/Remover, assinatura 'não cadastrada'", async () => {
    await montar(<PerfilProfissionalPanel modal readOnly />);
    document
      .querySelectorAll("input:not([type=file]), select")
      .forEach((el) => expect(el).toBeDisabled());
    expect(
      screen.queryByRole("button", { name: "Salvar alterações" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancelar" })).toBeNull();
    expect(screen.queryByText("Alterar CPF")).toBeNull();
    expect(screen.queryByText(/CPF já cadastrado/)).toBeNull();
    expect(botao("Assinatura padrão")).toBeDisabled();
    expect(screen.getByText("Assinatura não cadastrada")).toBeInTheDocument();
    expect(botao("Alterar foto de perfil")).toBeDisabled();
    ["Online", "Atendendo", "Aguardando", "Offline"].forEach((n) =>
      expect(botao(n)).toBeDisabled(),
    );
  });

  it("somente leitura com assinatura cadastrada", async () => {
    api.buscarAssinatura.mockResolvedValue({ assinaturaPadrao: "data:S" });
    await montar(<PerfilProfissionalPanel modal readOnly />);
    expect(screen.getByText("Assinatura cadastrada")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Remover assinatura" }),
    ).toBeNull();
  });

  it("botão Alterar Acesso só com canManageUsers e callback, e chama sem argumento", async () => {
    const onAlt = vi.fn();
    const { unmount } = await montar(
      <PerfilProfissionalPanel modal canManageUsers />,
    );
    expect(screen.queryByText("Alterar Acesso")).toBeNull();
    unmount();
    await montar(
      <PerfilProfissionalPanel modal canManageUsers onAlterarAcesso={onAlt} />,
    );
    const b = botao("Alterar Acesso & Permissões");
    expect(b).toHaveAttribute("type", "button");
    expect(b).toHaveAttribute(
      "title",
      "Alterar cargo e permissões na aba Acesso",
    );
    fireEvent.click(b);
    expect(onAlt).toHaveBeenCalledWith();
  });
});

describe("PerfilProfissionalPanel rede: campos e validação", () => {
  it("telefone, CPF e data de nascimento aplicam máscara e filtram caracteres", async () => {
    await montar(<PerfilProfissionalPanel modal />);
    fireEvent.change(telInput(), { target: { value: "1199" } });
    expect(telInput()).toHaveValue("(11) 99");
    fireEvent.click(screen.getByText("Alterar CPF"));
    fireEvent.change(cpfInput(), { target: { value: "12345678900" } });
    expect(cpfInput()).toHaveValue("123.456.789-00");
    fireEvent.change(nascInput(), { target: { value: "ab12" } });
    expect(nascInput()).toHaveValue("12");
    fireEvent.change(nascInput(), { target: { value: "31022000" } });
    expect(nascInput()).toHaveValue("31/02/2000");
  });

  it("Alterar CPF libera o campo e esconde o botão e o aviso", async () => {
    await montar(<PerfilProfissionalPanel modal />);
    expect(screen.getByText("Alterar CPF")).toHaveAttribute("type", "button");
    fireEvent.click(screen.getByText("Alterar CPF"));
    expect(cpfInput()).toBeEnabled();
    expect(screen.queryByText("Alterar CPF")).toBeNull();
    expect(screen.queryByText(/CPF já cadastrado/)).toBeNull();
  });

  it("CPF incompleto marca o erro ao sair do campo; digitar de novo limpa", async () => {
    await montar(<PerfilProfissionalPanel modal />);
    fireEvent.click(screen.getByText("Alterar CPF"));
    fireEvent.change(cpfInput(), { target: { value: "123" } });
    fireEvent.blur(cpfInput());
    expect(alertas()).toEqual([
      "CPF inválido ou já utilizado por outro usuário.",
    ]);
    expect(cpfInput()).toHaveAttribute("aria-invalid", "true");
    fireEvent.change(cpfInput(), { target: { value: "1234" } });
    expect(alertas()).toEqual([]);
    expect(cpfInput()).toHaveAttribute("aria-invalid", "false");
  });

  it("CPF completo com dígitos verificadores errados barra o envio", async () => {
    await montar(<PerfilProfissionalPanel modal />);
    fireEvent.click(screen.getByText("Alterar CPF"));
    fireEvent.change(cpfInput(), { target: { value: "11111111111" } });
    await enviar();
    expect(api.atualizar).not.toHaveBeenCalled();
    expect(alertas()).toContain(
      "CPF inválido ou já utilizado por outro usuário.",
    );
  });

  it("CPF vazio barra o envio", async () => {
    api.buscar.mockResolvedValue({ ...PERFIL, cpf: "" });
    await montar(<PerfilProfissionalPanel modal />);
    await enviar();
    expect(api.atualizar).not.toHaveBeenCalled();
    expect(alertas()).toContain(
      "CPF inválido ou já utilizado por outro usuário.",
    );
  });

  it.each([["31022000"], ["01012099"], [""]])(
    "data de nascimento inválida '%s' barra o envio",
    async (v) => {
      await montar(<PerfilProfissionalPanel modal />);
      fireEvent.change(nascInput(), { target: { value: v } });
      await enviar();
      expect(api.atualizar).not.toHaveBeenCalled();
      expect(alertas()).toEqual([
        "Data de nascimento é obrigatória e deve ser válida.",
      ]);
      expect(nascInput()).toHaveAttribute("aria-invalid", "true");
    },
  );

  it("tudo vazio mostra os cinco avisos e marca cada campo", async () => {
    api.buscar.mockResolvedValue({});
    await montar(<PerfilProfissionalPanel modal />);
    await enviar();
    expect(alertas()).toEqual([
      "Nome é obrigatório.",
      "Telefone é obrigatório.",
      "CPF inválido ou já utilizado por outro usuário.",
      "Data de nascimento é obrigatória e deve ser válida.",
      "Estado civil é obrigatório.",
    ]);
    [
      nomeInput(),
      telInput(),
      cpfInput(),
      nascInput(),
      screen.getByLabelText(/^Estado civil/),
    ].forEach((el) => expect(el).toHaveAttribute("aria-invalid", "true"));
    expect(api.atualizar).not.toHaveBeenCalled();
  });

  it("digitar no campo apaga só o aviso dele", async () => {
    api.buscar.mockResolvedValue({});
    await montar(<PerfilProfissionalPanel modal />);
    await enviar();
    fireEvent.change(nomeInput(), { target: { value: "A" } });
    expect(alertas()).not.toContain("Nome é obrigatório.");
    expect(alertas()).toHaveLength(4);
    fireEvent.change(telInput(), { target: { value: "1" } });
    fireEvent.change(nascInput(), { target: { value: "1" } });
    expect(alertas()).toEqual([
      "CPF inválido ou já utilizado por outro usuário.",
      "Estado civil é obrigatório.",
    ]);
  });

  it("clicar em uma presença marca só ela e vai no corpo", async () => {
    await montar(<PerfilProfissionalPanel modal />);
    fireEvent.click(botao("Atendendo"));
    expect(estaPressionado("Atendendo")).toBe("true");
    expect(estaPressionado("Online")).toBe("false");
    await enviar();
    expect(api.atualizar.mock.calls[0][0].statusPresenca).toBe("atendendo");
  });
});

describe("PerfilProfissionalPanel rede: salvar", () => {
  it("corpo exato, aviso ao pai com a mescla da resposta, toast e CPF travado de novo", async () => {
    const onP = vi.fn();
    api.atualizar.mockResolvedValue({ extra: 1 });
    await montar(<PerfilProfissionalPanel modal onPerfilAtualizado={onP} />);
    fireEvent.click(screen.getByText("Alterar CPF"));
    await enviar();
    expect(api.atualizar.mock.calls).toEqual([[CORPO_BASE]]);
    expect(onP.mock.calls).toEqual([[{ ...CORPO_BASE, extra: 1 }]]);
    expect(api.aviso.success).toHaveBeenCalledWith("Perfil salvo com sucesso.");
    expect(cpfInput()).toBeDisabled();
    expect(screen.getByText("Alterar CPF")).toBeInTheDocument();
    expect(api.buscar).toHaveBeenCalledTimes(1);
  });

  it("resposta nula do servidor: o pai recebe só o corpo", async () => {
    const onP = vi.fn();
    api.atualizar.mockResolvedValue(null);
    await montar(<PerfilProfissionalPanel modal onPerfilAtualizado={onP} />);
    await enviar();
    expect(onP.mock.calls).toEqual([[CORPO_BASE]]);
  });

  it("fora do modal, recarrega em silêncio depois de salvar (sem esqueleto)", async () => {
    await montar(<PerfilProfissionalPanel />);
    await enviar();
    expect(api.buscar).toHaveBeenCalledTimes(2);
    expect(document.querySelector(".animate-pulse")).toBeNull();
  });

  it("recarga silenciosa que falha não mostra erro de carga", async () => {
    await montar(<PerfilProfissionalPanel />);
    api.buscar.mockRejectedValue(new Error("fora"));
    await enviar();
    expect(screen.queryByText("fora")).toBeNull();
    expect(nomeInput()).toBeInTheDocument();
  });

  it("erro genérico: alerta e toast com a mensagem reserva; CPF não marcado", async () => {
    api.atualizar.mockRejectedValue({});
    await montar(<PerfilProfissionalPanel modal />);
    await enviar();
    expect(alertas()).toEqual(["Falha ao salvar. Tente novamente."]);
    expect(api.aviso.error).toHaveBeenCalledWith(
      "Falha ao salvar. Tente novamente.",
    );
    expect(cpfInput()).toHaveAttribute("aria-invalid", "false");
    expect(botao("Salvar alterações")).toBeEnabled();
  });

  it("erro com mensagem do servidor usa a mensagem", async () => {
    api.atualizar.mockRejectedValue(new Error("Quebrou"));
    await montar(<PerfilProfissionalPanel modal />);
    await enviar();
    expect(alertas()).toEqual(["Quebrou"]);
    expect(api.aviso.error).toHaveBeenCalledWith("Quebrou");
  });

  it("409: aviso de CPF repetido, campo marcado e destravado, sem botão Alterar CPF", async () => {
    api.atualizar.mockRejectedValue(
      Object.assign(new Error("x"), { status: 409 }),
    );
    await montar(<PerfilProfissionalPanel modal />);
    await enviar();
    expect(alertas()).toEqual([
      "Já existe um usuário cadastrado com este CPF.",
      "CPF inválido ou já utilizado por outro usuário.",
    ]);
    expect(api.aviso.error).toHaveBeenCalledWith(
      "Já existe um usuário cadastrado com este CPF.",
    );
    expect(cpfInput()).toBeEnabled();
    expect(cpfInput()).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByText("Alterar CPF")).toBeNull();
  });

  it("salvando: botão 'Salvando…', tudo desabilitado e aria-busy; avisa o pai do ocupado", async () => {
    let fim;
    api.atualizar.mockReturnValue(new Promise((r) => (fim = r)));
    const onBusy = vi.fn();
    await montar(<PerfilProfissionalPanel modal onBusyChange={onBusy} />);
    expect(onBusy.mock.calls).toEqual([[false]]);
    await enviar();
    expect(botao("Salvando…")).toBeDisabled();
    expect(botao("Cancelar")).toBeDisabled();
    expect(nomeInput()).toBeDisabled();
    expect(botao("Alterar foto de perfil")).toBeDisabled();
    expect(form()).toHaveAttribute("aria-busy", "true");
    expect(onBusy.mock.calls).toEqual([[false], [true]]);
    await act(async () => fim({}));
    expect(onBusy.mock.calls).toEqual([[false], [true], [false]]);
    expect(botao("Salvar alterações")).toBeEnabled();
  });

  it("StrictMode: carrega uma vez e dois cliques seguidos em Salvar chamam o servidor uma vez", async () => {
    render(
      <React.StrictMode>
        <PerfilProfissionalPanel modal />
      </React.StrictMode>,
    );
    await tick();
    expect(api.buscar).toHaveBeenCalledTimes(1);
    expect(api.buscarAssinatura).toHaveBeenCalledTimes(1);
    const b = botao("Salvar alterações");
    fireEvent.click(b);
    fireEvent.click(b);
    await tick();
    expect(api.atualizar).toHaveBeenCalledTimes(1);
  });
});

describe("PerfilProfissionalPanel rede: cancelar", () => {
  it("com onCancel: só avisa o pai, sem recarregar nem restaurar", async () => {
    const onCancel = vi.fn();
    await montar(<PerfilProfissionalPanel modal onCancel={onCancel} />);
    fireEvent.change(nomeInput(), { target: { value: "Zed" } });
    fireEvent.click(botao("Cancelar"));
    await tick();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(api.buscar).toHaveBeenCalledTimes(1);
    expect(nomeInput()).toHaveValue("Zed");
  });

  it("sem onCancel: recarrega perfil e assinatura e restaura o formulário", async () => {
    await montar(<PerfilProfissionalPanel modal />);
    fireEvent.change(nomeInput(), { target: { value: "Zed" } });
    fireEvent.click(botao("Cancelar"));
    await tick();
    expect(api.buscar).toHaveBeenCalledTimes(2);
    expect(api.buscarAssinatura).toHaveBeenCalledTimes(2);
    expect(nomeInput()).toHaveValue("Maria Souza");
  });
});

describe("PerfilProfissionalPanel rede: foto", () => {
  it("sucesso: envia o arquivo, mostra a foto, avisa o pai e vai no salvar", async () => {
    const onMedia = vi.fn();
    api.uploadFoto.mockResolvedValue({ fotoUrl: "/f/x.png" });
    await montar(<PerfilProfissionalPanel modal onMediaAtualizada={onMedia} />);
    const arq = png();
    fireEvent.change(arquivoInput(), { target: { files: [arq] } });
    await tick();
    expect(api.uploadFoto.mock.calls).toEqual([[arq]]);
    expect(onMedia.mock.calls).toEqual([[{ fotoUrl: "/f/x.png" }]]);
    expect(api.aviso.success).toHaveBeenCalledWith("Foto atualizada.");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:abc");
    expect(document.querySelector("img").src.endsWith("/f/x.png")).toBe(true);
    await enviar();
    expect(api.atualizar.mock.calls[0][0].fotoUrl).toBe("/f/x.png");
  });

  it("aceita foto_url na resposta", async () => {
    api.uploadFoto.mockResolvedValue({ foto_url: "/f/y.png" });
    await montar(<PerfilProfissionalPanel modal />);
    fireEvent.change(arquivoInput(), { target: { files: [png()] } });
    await tick();
    expect(document.querySelector("img").src.endsWith("/f/y.png")).toBe(true);
  });

  it("durante o envio mostra o preview local e desabilita o formulário", async () => {
    let fim;
    api.uploadFoto.mockReturnValue(new Promise((r) => (fim = r)));
    const onBusy = vi.fn();
    await montar(<PerfilProfissionalPanel modal onBusyChange={onBusy} />);
    fireEvent.change(arquivoInput(), { target: { files: [png()] } });
    await tick();
    expect(document.querySelector("img").getAttribute("src")).toBe("blob:abc");
    expect(botao("Salvar alterações")).toBeDisabled();
    expect(onBusy).toHaveBeenLastCalledWith(true);
    await act(async () => fim({ fotoUrl: "/f/z.png" }));
    expect(onBusy).toHaveBeenLastCalledWith(false);
  });

  it("erro: restaura a foto anterior, mostra alerta e toast", async () => {
    api.buscar.mockResolvedValue({ ...PERFIL, fotoUrl: "/velha.png" });
    api.uploadFoto.mockRejectedValue(new Error("quebrou"));
    const onMedia = vi.fn();
    await montar(<PerfilProfissionalPanel modal onMediaAtualizada={onMedia} />);
    fireEvent.change(arquivoInput(), { target: { files: [png()] } });
    await tick();
    expect(alertas()).toEqual(["quebrou"]);
    expect(api.aviso.error).toHaveBeenCalledWith("quebrou");
    expect(document.querySelector("img").src.endsWith("/velha.png")).toBe(true);
    expect(onMedia).not.toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:abc");
  });

  it("resposta sem URL vira falha ao enviar a foto", async () => {
    api.uploadFoto.mockResolvedValue({});
    await montar(<PerfilProfissionalPanel modal />);
    fireEvent.change(arquivoInput(), { target: { files: [png()] } });
    await tick();
    expect(alertas()).toEqual(["Falha ao enviar a foto."]);
    expect(api.aviso.error).toHaveBeenCalledWith("Falha ao enviar a foto.");
  });

  it("arquivo que não é imagem ou ausente é ignorado", async () => {
    await montar(<PerfilProfissionalPanel modal />);
    fireEvent.change(arquivoInput(), {
      target: { files: [new File(["x"], "a.txt", { type: "text/plain" })] },
    });
    fireEvent.change(arquivoInput(), { target: { files: [] } });
    await tick();
    expect(api.uploadFoto).not.toHaveBeenCalled();
  });

  it("clicar na foto abre o seletor de arquivo", async () => {
    await montar(<PerfilProfissionalPanel modal />);
    const abrir = vi
      .spyOn(arquivoInput(), "click")
      .mockImplementation(() => {});
    fireEvent.click(botao("Alterar foto de perfil"));
    expect(abrir).toHaveBeenCalledTimes(1);
  });

  it("Remover foto limpa a imagem e o salvar manda fotoUrl vazio", async () => {
    api.buscar.mockResolvedValue({ ...PERFIL, fotoUrl: "/velha.png" });
    await montar(<PerfilProfissionalPanel modal />);
    fireEvent.click(botao("Remover foto"));
    expect(document.querySelector("img")).toBeNull();
    expect(screen.queryByRole("button", { name: "Remover foto" })).toBeNull();
    expect(api.atualizar).not.toHaveBeenCalled();
    await enviar();
    expect(api.atualizar.mock.calls[0][0].fotoUrl).toBe("");
  });

  it("sem foto mostra as iniciais do nome", async () => {
    await montar(<PerfilProfissionalPanel modal />);
    expect(botao("Alterar foto de perfil")).toHaveTextContent("MS");
  });
});

describe("PerfilProfissionalPanel rede: assinatura", () => {
  it("abrir: formulário vira diálogo e o pai é avisado; o modal recebe as props", async () => {
    const onSig = vi.fn();
    await montar(
      <PerfilProfissionalPanel modal onSignatureOpenChange={onSig} />,
    );
    expect(api.modal.props.open).toBe(false);
    expect(api.modal.props.title).toBe("Assinatura Padrão");
    expect(api.modal.props.mobilePortrait).toBe(false);
    expect(api.modal.props.error).toBeNull();
    fireEvent.click(botao("Adicionar assinatura padrão"));
    await tick();
    expect(api.modal.props.open).toBe(true);
    expect(screen.getByTestId("modal-assinatura")).toBeInTheDocument();
    expect(form()).toHaveAttribute("role", "dialog");
    expect(form()).toHaveAttribute("aria-modal", "true");
    expect(form()).toHaveAttribute("aria-label", "Assinatura padrão");
    expect(onSig.mock.calls).toEqual([[false], [true]]);
    api.modal.props.onClose();
    await tick();
    expect(api.modal.props.open).toBe(false);
    expect(form()).not.toHaveAttribute("role");
    expect(onSig).toHaveBeenLastCalledWith(false);
  });

  it("confirmar salva, mostra a imagem, avisa e fecha", async () => {
    await montar(<PerfilProfissionalPanel modal />);
    fireEvent.click(botao("Adicionar assinatura padrão"));
    await act(async () => {
      await api.modal.props.onConfirm("data:image/png;base64,AAA");
    });
    expect(api.salvarAssinatura.mock.calls).toEqual([
      ["data:image/png;base64,AAA"],
    ]);
    expect(api.aviso.success).toHaveBeenCalledWith(
      "Assinatura padrão salva com sucesso.",
    );
    expect(api.modal.props.open).toBe(false);
    expect(
      document
        .querySelector("img[alt='Assinatura padrão']")
        .getAttribute("src"),
    ).toBe("data:image/png;base64,AAA");
    expect(botao("Alterar assinatura padrão")).toBeInTheDocument();
  });

  it("erro ao salvar: mantém aberto, passa o erro ao modal e mostra toast", async () => {
    api.salvarAssinatura.mockRejectedValue(new Error("sigfalhou"));
    await montar(<PerfilProfissionalPanel modal />);
    fireEvent.click(botao("Adicionar assinatura padrão"));
    await act(async () => {
      await api.modal.props.onConfirm("data:AAA");
    });
    await tick();
    expect(api.aviso.error).toHaveBeenCalledWith("sigfalhou");
    expect(api.modal.props.open).toBe(true);
    expect(api.modal.props.error).toBe("sigfalhou");
    expect(api.modal.props.saving).toBe(false);
  });

  it("erro sem mensagem usa a reserva; reabrir limpa o erro", async () => {
    api.salvarAssinatura.mockRejectedValue({});
    await montar(<PerfilProfissionalPanel modal />);
    fireEvent.click(botao("Adicionar assinatura padrão"));
    await act(async () => {
      await api.modal.props.onConfirm("x");
    });
    expect(api.aviso.error).toHaveBeenCalledWith(
      "Falha ao salvar assinatura padrão.",
    );
    api.modal.props.onClose();
    await tick();
    fireEvent.click(botao("Adicionar assinatura padrão"));
    await tick();
    expect(api.modal.props.error).toBeNull();
  });

  it("enquanto salva a assinatura o modal não fecha e recebe saving", async () => {
    let fim;
    api.salvarAssinatura.mockReturnValue(new Promise((r) => (fim = r)));
    await montar(<PerfilProfissionalPanel modal />);
    fireEvent.click(botao("Adicionar assinatura padrão"));
    act(() => {
      void api.modal.props.onConfirm("x");
    });
    await tick();
    expect(api.modal.props.saving).toBe(true);
    api.modal.props.onClose();
    await tick();
    expect(api.modal.props.open).toBe(true);
    await act(async () => fim({}));
    expect(api.modal.props.open).toBe(false);
  });

  it("Remover assinatura salva nulo e volta ao estado vazio", async () => {
    api.buscarAssinatura.mockResolvedValue({ assinaturaPadrao: "data:S" });
    await montar(<PerfilProfissionalPanel modal />);
    fireEvent.click(botao("Remover assinatura"));
    await tick();
    expect(api.salvarAssinatura.mock.calls).toEqual([[null]]);
    expect(api.aviso.success).toHaveBeenCalledWith("Assinatura removida.");
    expect(botao("Adicionar assinatura padrão")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Remover assinatura" }),
    ).toBeNull();
  });

  it("erro ao remover: alerta e toast", async () => {
    api.buscarAssinatura.mockResolvedValue({ assinaturaPadrao: "data:S" });
    api.salvarAssinatura.mockRejectedValue({});
    await montar(<PerfilProfissionalPanel modal />);
    fireEvent.click(botao("Remover assinatura"));
    await tick();
    expect(alertas()).toEqual(["Falha ao remover assinatura."]);
    expect(api.aviso.error).toHaveBeenCalledWith(
      "Falha ao remover assinatura.",
    );
    expect(botao("Alterar assinatura padrão")).toBeInTheDocument();
  });

  it("celular em retrato: o modal recebe mobilePortrait verdadeiro", async () => {
    window.matchMedia = vi.fn((m) => ({
      media: m,
      matches: true,
      addEventListener() {},
      removeEventListener() {},
    }));
    await montar(<PerfilProfissionalPanel modal />);
    expect(api.modal.props.mobilePortrait).toBe(true);
  });

  it("registra e remove o ouvinte de resize", async () => {
    const add = vi.spyOn(window, "addEventListener");
    const rem = vi.spyOn(window, "removeEventListener");
    const { unmount } = await montar(<PerfilProfissionalPanel modal />);
    expect(add.mock.calls.some((c) => c[0] === "resize")).toBe(true);
    unmount();
    expect(rem.mock.calls.some((c) => c[0] === "resize")).toBe(true);
    add.mockRestore();
    rem.mockRestore();
  });
});
