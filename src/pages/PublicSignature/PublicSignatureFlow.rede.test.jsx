import React, { StrictMode } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import { PublicSignatureFlow } from "./PublicSignatureFlow.jsx";

const gerarPdf = vi.hoisted(() => vi.fn());
const trocar = vi.hoisted(() => vi.fn());
const filhos = vi.hoisted(() => ({ leitura: vi.fn(), captura: vi.fn() }));

vi.mock("../../config/apiEnv", () => ({ resolveApiUrl: (c) => c }));
vi.mock("../../utils/replaceTermVariables", () => ({
  replaceTermVariables: (...args) => {
    trocar(...args);
    return String(args[0]);
  },
}));
vi.mock("../../utils/pdfGenerator", () => ({ generateTermoPdf: gerarPdf }));
vi.mock("./assinaturaPublicaLeitura", async (importar) => {
  const real = await importar();
  return {
    ...real,
    AssinaturaPublicaLeitura: (props) => {
      filhos.leitura(props);
      return real.AssinaturaPublicaLeitura(props);
    },
  };
});
vi.mock("./assinaturaPublicaCaptura", async (importar) => {
  const real = await importar();
  return {
    ...real,
    AssinaturaPublicaCaptura: (props) => {
      filhos.captura(props);
      return real.AssinaturaPublicaCaptura(props);
    },
  };
});

const BASE = "/api/v1/assinaturas/externa/sess-9";
let ctx2d;
let observadores;

function resp(corpo, ok = true, extra = {}) {
  return { ok, json: () => Promise.resolve(corpo), ...extra };
}
function statusPend(extra = {}) {
  return resp({
    status: "PENDENTE",
    titulo: "Termo X",
    conteudoSnapshot: "<p>Texto</p>",
    precisaOtp: false,
    otpValidado: true,
    ...extra,
  });
}
function rotear(rotas) {
  fetch.mockImplementation((url, opc) => {
    const u = String(url);
    for (const [trecho, fn] of rotas) {
      if (u.includes(trecho)) return fn(url, opc);
    }
    return Promise.resolve(resp({}, false));
  });
}
function chamadas(trecho) {
  return fetch.mock.calls.filter((c) => String(c[0]).includes(trecho));
}
async function ateAssinatura(opcoes = {}) {
  const r = opcoes.estrito
    ? render(
        <StrictMode>
          <PublicSignatureFlow />
        </StrictMode>,
      )
    : render(<PublicSignatureFlow />);
  await userEvent.click(await screen.findByRole("checkbox"));
  await userEvent.click(
    screen.getByRole("button", { name: "Avançar para Identificação" }),
  );
  await userEvent.click(screen.getByRole("button", { name: /Tirar Foto/ }));
  await userEvent.click(screen.getByRole("button", { name: "Avançar" }));
  return r;
}
async function assinarTraco() {
  fireEvent.pointerDown(document.querySelector("canvas"), {
    clientX: 1,
    clientY: 1,
  });
  await userEvent.click(
    screen.getByRole("button", { name: "Confirmar Assinatura" }),
  );
}

describe("PublicSignatureFlow rede (caixa-preta do original)", () => {
  beforeEach(() => {
    gerarPdf.mockReset();
    trocar.mockReset();
    filhos.leitura.mockReset();
    filhos.captura.mockReset();
    observadores = [];
    ctx2d = { drawImage: vi.fn(), clearRect: vi.fn() };
    vi.stubGlobal("fetch", vi.fn());
    vi.stubGlobal("location", { pathname: "/assinar/sess-9" });
    vi.stubGlobal("alert", vi.fn());
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(cb) {
          this.cb = cb;
          this.disconnect = vi.fn();
          this.observe = vi.fn();
          observadores.push(this);
        }
      },
    );
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi
          .fn()
          .mockResolvedValue({ getTracks: () => [{ stop: vi.fn() }] }),
      },
    });
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: undefined,
    });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () => ctx2d,
    );
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      "data:image/png;base64,AAAA",
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("carregando e erro", () => {
    it("mostra Carregando... enquanto o status nao volta e busca so o status, sem opcoes", async () => {
      fetch.mockImplementation(() => new Promise(() => {}));
      render(<PublicSignatureFlow />);
      expect(screen.getByText("Carregando...")).toBeInTheDocument();
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(fetch.mock.calls[0]).toEqual([`${BASE}/status`]);
    });

    it("pega o ultimo trecho nao vazio do caminho como sessao", async () => {
      vi.stubGlobal("location", { pathname: "/assinar/outra-sessao/" });
      fetch.mockImplementation(() => new Promise(() => {}));
      render(<PublicSignatureFlow />);
      expect(fetch.mock.calls[0][0]).toBe(
        "/api/v1/assinaturas/externa/outra-sessao/status",
      );
    });

    it("status HTTP falho mostra Ops! e a mensagem padrao", async () => {
      rotear([["/status", () => Promise.resolve(resp({}, false))]]);
      render(<PublicSignatureFlow />);
      expect(
        await screen.findByRole("heading", { name: "Ops!" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Sessão inválida ou expirada"),
      ).toBeInTheDocument();
    });

    it("rede caindo mostra a mensagem do erro lancado", async () => {
      rotear([["/status", () => Promise.reject(new Error("sem rede agora"))]]);
      render(<PublicSignatureFlow />);
      expect(await screen.findByText("sem rede agora")).toBeInTheDocument();
    });

    it("erro sem mensagem cai na mensagem padrao", async () => {
      rotear([["/status", () => Promise.reject({})]]);
      render(<PublicSignatureFlow />);
      expect(
        await screen.findByText("Sessão inválida ou expirada"),
      ).toBeInTheDocument();
    });

    it("status diferente de PENDENTE mostra Sessão indisponível (STATUS)", async () => {
      rotear([
        ["/status", () => Promise.resolve(resp({ status: "ASSINADO" }))],
      ]);
      render(<PublicSignatureFlow />);
      expect(
        await screen.findByText("Sessão indisponível (ASSINADO)"),
      ).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Ops!" })).toBeInTheDocument();
    });

    it("desmontar antes da resposta nao quebra (efeito com limpeza)", async () => {
      let liberar;
      rotear([
        [
          "/status",
          () =>
            new Promise((r) => {
              liberar = r;
            }),
        ],
      ]);
      const { unmount } = render(<PublicSignatureFlow />);
      unmount();
      const erros = vi.spyOn(console, "error").mockImplementation(() => {});
      await act(async () => {
        liberar(statusPend());
      });
      expect(erros).not.toHaveBeenCalled();
    });

    it("StrictMode: o efeito busca o status 2 vezes (medido) e a tela chega ao documento", async () => {
      rotear([["/status", () => Promise.resolve(statusPend())]]);
      render(
        <StrictMode>
          <PublicSignatureFlow />
        </StrictMode>,
      );
      expect(
        await screen.findByRole("button", { name: "Recusar" }),
      ).toBeInTheDocument();
      expect(chamadas("/status").length).toBe(2);
    });
  });

  describe("codigo (OTP)", () => {
    function comOtp(validar) {
      let validado = false;
      rotear([
        [
          "/validar-otp",
          (u, o) => {
            const r = validar(u, o);
            if (r.ok) validado = true;
            return Promise.resolve(r);
          },
        ],
        [
          "/status",
          () =>
            Promise.resolve(
              statusPend({ precisaOtp: true, otpValidado: validado }),
            ),
        ],
      ]);
    }

    it("tela do codigo: textos, atributos do campo e botao desabilitado", async () => {
      comOtp(() => resp(true));
      render(<PublicSignatureFlow />);
      const campo = await screen.findByPlaceholderText("000000");
      expect(
        screen.getByRole("heading", { name: "Confirme o código" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          "Digite o código de 6 dígitos enviado para o seu celular.",
        ),
      ).toBeInTheDocument();
      expect(screen.getByText("Assinatura Segura")).toBeInTheDocument();
      expect(campo).toHaveAttribute("inputmode", "numeric");
      expect(campo).toHaveAttribute("autocomplete", "one-time-code");
      expect(screen.getByRole("button", { name: "Confirmar" })).toBeDisabled();
    });

    it("so aceita digitos e corta em 6", async () => {
      comOtp(() => resp(true));
      render(<PublicSignatureFlow />);
      const campo = await screen.findByPlaceholderText("000000");
      await userEvent.type(campo, "a1b2-3c4d5e6f789");
      expect(campo).toHaveValue("123456");
    });

    it("sucesso: POST com corpo e cabecalhos medidos, re-busca o status e vai ao documento", async () => {
      comOtp(() => resp(true));
      render(<PublicSignatureFlow />);
      await userEvent.type(
        await screen.findByPlaceholderText("000000"),
        "654321",
      );
      await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
      expect(
        await screen.findByRole("button", { name: "Recusar" }),
      ).toBeInTheDocument();
      const [url, opc] = chamadas("/validar-otp")[0];
      expect(url).toBe(`${BASE}/validar-otp`);
      expect(opc).toEqual({
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({ otpCode: "654321" }),
      });
      const urls = fetch.mock.calls.map((c) => String(c[0]));
      expect(urls[urls.length - 1]).toBe(`${BASE}/status`);
      expect(urls.indexOf(`${BASE}/validar-otp`)).toBeLessThan(urls.length - 1);
      expect(alert).not.toHaveBeenCalled();
    });

    it("resposta !ok mostra alert Código incorreto e continua no codigo", async () => {
      comOtp(() => resp({}, false));
      render(<PublicSignatureFlow />);
      await userEvent.type(
        await screen.findByPlaceholderText("000000"),
        "111111",
      );
      await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
      await waitFor(() =>
        expect(alert).toHaveBeenCalledWith("Código incorreto"),
      );
      expect(screen.getByPlaceholderText("000000")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Confirmar" }),
      ).not.toBeDisabled();
      expect(chamadas("/status").length).toBe(1);
    });

    it("corpo de resposta nao-JSON tambem cai em Código incorreto", async () => {
      comOtp(() => ({ ok: true, json: () => Promise.reject(new Error("x")) }));
      render(<PublicSignatureFlow />);
      await userEvent.type(
        await screen.findByPlaceholderText("000000"),
        "111111",
      );
      await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
      await waitFor(() =>
        expect(alert).toHaveBeenCalledWith("Código incorreto"),
      );
    });

    it("corpo null (ok) tambem e tratado como incorreto", async () => {
      comOtp(() => resp(null));
      render(<PublicSignatureFlow />);
      await userEvent.type(
        await screen.findByPlaceholderText("000000"),
        "111111",
      );
      await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
      await waitFor(() =>
        expect(alert).toHaveBeenCalledWith("Código incorreto"),
      );
    });

    it("re-busca do status falhando (!ok) mantem o dado antigo e ainda vai ao documento", async () => {
      let n = 0;
      rotear([
        ["/validar-otp", () => Promise.resolve(resp(true))],
        [
          "/status",
          () => {
            n += 1;
            return Promise.resolve(
              n === 1
                ? statusPend({ precisaOtp: true, otpValidado: false })
                : resp({}, false),
            );
          },
        ],
      ]);
      render(<PublicSignatureFlow />);
      await userEvent.type(
        await screen.findByPlaceholderText("000000"),
        "123456",
      );
      await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
      expect(
        await screen.findByRole("button", { name: "Recusar" }),
      ).toBeInTheDocument();
    });

    it("durante a validacao o botao fica desabilitado e volta no fim", async () => {
      let liberar;
      fetch.mockImplementation((url) => {
        if (String(url).includes("/validar-otp"))
          return new Promise((r) => {
            liberar = r;
          });
        return Promise.resolve(
          statusPend({ precisaOtp: true, otpValidado: false }),
        );
      });
      render(<PublicSignatureFlow />);
      await userEvent.type(
        await screen.findByPlaceholderText("000000"),
        "123456",
      );
      await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
      expect(screen.getByRole("button", { name: "Confirmar" })).toBeDisabled();
      await act(async () => {
        liberar(resp({}, false));
      });
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: "Confirmar" }),
        ).not.toBeDisabled(),
      );
    });

    it("StrictMode: um clique em Confirmar gera 1 validacao", async () => {
      comOtp(() => resp(true));
      render(
        <StrictMode>
          <PublicSignatureFlow />
        </StrictMode>,
      );
      await userEvent.type(
        await screen.findByPlaceholderText("000000"),
        "123456",
      );
      await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
      await screen.findByRole("button", { name: "Recusar" });
      expect(chamadas("/validar-otp").length).toBe(1);
    });

    it("precisaOtp com otpValidado ja verdadeiro pula o codigo", async () => {
      rotear([
        [
          "/status",
          () =>
            Promise.resolve(
              statusPend({ precisaOtp: true, otpValidado: true }),
            ),
        ],
      ]);
      render(<PublicSignatureFlow />);
      expect(
        await screen.findByRole("button", { name: "Recusar" }),
      ).toBeInTheDocument();
      expect(screen.queryByPlaceholderText("000000")).toBeNull();
    });
  });

  describe("documento e variaveis do termo", () => {
    it("titulo cai em 'Termo' e as variaveis seguem os campos planos", async () => {
      rotear([
        [
          "/status",
          () =>
            Promise.resolve(
              statusPend({
                titulo: undefined,
                conteudoSnapshot: "<p>Oi</p>",
                pacienteNome: "Ana",
                pacienteCpf: "111",
                pacienteNascimento: "2000-01-02",
                pacienteTelefone: "9",
                clinicaNome: "Sol",
                clinicaCnpj: "22",
                profissionalNome: "Dr Z",
                nomeProcedimento: "Limpeza",
                procedimentos: [{ a: 1 }],
              }),
            ),
        ],
      ]);
      render(<PublicSignatureFlow />);
      await screen.findByRole("button", { name: "Recusar" });
      const props = filhos.leitura.mock.calls.at(-1)[0];
      expect(props.titulo).toBe("Termo");
      expect(props.html).toBe("<p>Oi</p>");
      expect(props.aceitou).toBe(false);
      expect(typeof props.aoAlternar).toBe("function");
      expect(typeof props.aoAvancar).toBe("function");
      const [conteudo, vars] = trocar.mock.calls.at(-1);
      expect(conteudo).toBe("<p>Oi</p>");
      expect(vars).toEqual({
        pac: {
          nome: "Ana",
          cpf: "111",
          dataNascimento: "2000-01-02",
          telefone: "9",
        },
        clinica: { nome: "Sol", cnpj: "22" },
        prof: { nome: "Dr Z" },
        nomeProcedimento: "Limpeza",
        procedimentos: [{ a: 1 }],
      });
    });

    it("objetos aninhados (paciente, clinica, profissional) tem prioridade sobre os campos planos", async () => {
      rotear([
        [
          "/status",
          () =>
            Promise.resolve(
              statusPend({
                paciente: { nome: "P" },
                clinica: { nome: "C" },
                profissional: { nome: "F" },
                pacienteNome: "ignorado",
              }),
            ),
        ],
      ]);
      render(<PublicSignatureFlow />);
      await screen.findByRole("button", { name: "Recusar" });
      const vars = trocar.mock.calls.at(-1)[1];
      expect(vars.pac).toEqual({ nome: "P" });
      expect(vars.clinica).toEqual({ nome: "C" });
      expect(vars.prof).toEqual({ nome: "F" });
    });

    it("conteudoSnapshot ausente vira texto vazio", async () => {
      rotear([
        [
          "/status",
          () => Promise.resolve(statusPend({ conteudoSnapshot: undefined })),
        ],
      ]);
      render(<PublicSignatureFlow />);
      await screen.findByRole("button", { name: "Recusar" });
      expect(trocar.mock.calls.at(-1)[0]).toBe("");
    });

    it("aceitar o termo liga o botao Avançar para Identificação", async () => {
      rotear([["/status", () => Promise.resolve(statusPend())]]);
      render(<PublicSignatureFlow />);
      const avancar = await screen.findByRole("button", {
        name: "Avançar para Identificação",
      });
      expect(avancar).toBeDisabled();
      await userEvent.click(screen.getByRole("checkbox"));
      expect(avancar).not.toBeDisabled();
      expect(filhos.leitura.mock.calls.at(-1)[0].aceitou).toBe(true);
    });
  });

  describe("recusa", () => {
    async function abrirRecusa() {
      rotear([
        ["/status", () => Promise.resolve(statusPend())],
        ["/recusar", () => Promise.resolve(resp({}))],
      ]);
      render(<PublicSignatureFlow />);
      await userEvent.click(
        await screen.findByRole("button", { name: "Recusar" }),
      );
    }
    it("pede confirmacao com os textos e Voltar fecha o aviso", async () => {
      await abrirRecusa();
      expect(
        screen.getByText("Confirma recusar a assinatura deste documento?"),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          "Sem o consentimento, o procedimento não poderá ser realizado.",
        ),
      ).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Voltar" }));
      expect(
        screen.queryByText("Confirma recusar a assinatura deste documento?"),
      ).toBeNull();
      expect(chamadas("/recusar").length).toBe(0);
    });
    it("confirmar: POST sem corpo, cabecalhos medidos, tela de recusa", async () => {
      await abrirRecusa();
      await userEvent.click(
        screen.getByRole("button", { name: "Confirmar recusa" }),
      );
      expect(
        await screen.findByRole("heading", { name: "Assinatura recusada" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          "Você recusou assinar este documento. O procedimento não poderá ser realizado sem o consentimento.",
        ),
      ).toBeInTheDocument();
      const [url, opc] = chamadas("/recusar")[0];
      expect(url).toBe(`${BASE}/recusar`);
      expect(opc).toEqual({
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
      });
    });
    it("falha mostra alert com a mensagem e mantem o aviso aberto", async () => {
      rotear([
        ["/status", () => Promise.resolve(statusPend())],
        ["/recusar", () => Promise.resolve(resp({}, false))],
      ]);
      render(<PublicSignatureFlow />);
      await userEvent.click(
        await screen.findByRole("button", { name: "Recusar" }),
      );
      await userEvent.click(
        screen.getByRole("button", { name: "Confirmar recusa" }),
      );
      await waitFor(() =>
        expect(alert).toHaveBeenCalledWith(
          "Não foi possível registrar a recusa.",
        ),
      );
      expect(
        screen.getByRole("button", { name: "Confirmar recusa" }),
      ).not.toBeDisabled();
    });
    it("durante o envio mostra Registrando… e desabilita", async () => {
      let liberar;
      rotear([
        ["/status", () => Promise.resolve(statusPend())],
        [
          "/recusar",
          () =>
            new Promise((r) => {
              liberar = r;
            }),
        ],
      ]);
      render(<PublicSignatureFlow />);
      await userEvent.click(
        await screen.findByRole("button", { name: "Recusar" }),
      );
      await userEvent.click(
        screen.getByRole("button", { name: "Confirmar recusa" }),
      );
      expect(
        screen.getByRole("button", { name: "Registrando…" }),
      ).toBeDisabled();
      await act(async () => {
        liberar(resp({}, false));
      });
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: "Confirmar recusa" }),
        ).not.toBeDisabled(),
      );
    });
    it("StrictMode: um clique em Confirmar recusa gera 1 POST", async () => {
      rotear([
        ["/status", () => Promise.resolve(statusPend())],
        ["/recusar", () => Promise.resolve(resp({}))],
      ]);
      render(
        <StrictMode>
          <PublicSignatureFlow />
        </StrictMode>,
      );
      await userEvent.click(
        await screen.findByRole("button", { name: "Recusar" }),
      );
      await userEvent.click(
        screen.getByRole("button", { name: "Confirmar recusa" }),
      );
      await screen.findByText("Assinatura recusada");
      expect(chamadas("/recusar").length).toBe(1);
    });
  });

  describe("selfie", () => {
    async function ateSelfie() {
      rotear([["/status", () => Promise.resolve(statusPend())]]);
      render(<PublicSignatureFlow />);
      await userEvent.click(await screen.findByRole("checkbox"));
      await userEvent.click(
        screen.getByRole("button", { name: "Avançar para Identificação" }),
      );
    }
    it("passa os props medidos ao filho e pede a camera frontal", async () => {
      await ateSelfie();
      const p0 = filhos.captura.mock.calls.at(-1)[0];
      expect(p0.foto).toBe("");
      expect(p0.erroCamera).toBe("");
      expect(typeof p0.aoTirar).toBe("function");
      expect(typeof p0.aoRepetir).toBe("function");
      expect(typeof p0.aoAvancar).toBe("function");
      const parar = vi.fn();
      navigator.mediaDevices.getUserMedia.mockResolvedValue({
        getTracks: () => [{ stop: parar }, { stop: parar }],
      });
      await userEvent.click(screen.getByRole("button", { name: /Tirar Foto/ }));
      expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith({
        video: { facingMode: "user" },
      });
      expect(parar).toHaveBeenCalledTimes(2);
      expect(screen.getByAltText("Selfie de segurança")).toHaveAttribute(
        "src",
        "data:image/jpeg;base64,selfie",
      );
      expect(filhos.captura.mock.calls.at(-1)[0].erroCamera).toBe("");
    });
    it("sem camera: mostra o aviso e usa a foto sem-camera", async () => {
      navigator.mediaDevices.getUserMedia.mockRejectedValue(
        new Error("negado"),
      );
      await ateSelfie();
      await userEvent.click(screen.getByRole("button", { name: /Tirar Foto/ }));
      expect(
        await screen.findByText(
          "Não foi possível acessar a câmera. Verifique as permissões do seu navegador.",
        ),
      ).toBeInTheDocument();
      expect(screen.getByAltText("Selfie de segurança")).toHaveAttribute(
        "src",
        "data:image/jpeg;base64,sem-camera",
      );
    });
    it("Tirar Novamente zera foto e erro", async () => {
      navigator.mediaDevices.getUserMedia.mockRejectedValue(
        new Error("negado"),
      );
      await ateSelfie();
      await userEvent.click(screen.getByRole("button", { name: /Tirar Foto/ }));
      await userEvent.click(
        await screen.findByRole("button", { name: /Tirar Novamente/ }),
      );
      expect(screen.queryByAltText("Selfie de segurança")).toBeNull();
      expect(
        screen.queryByText(/Não foi possível acessar a câmera/),
      ).toBeNull();
      expect(
        screen.getByRole("button", { name: /Tirar Foto/ }),
      ).toBeInTheDocument();
    });
    it("StrictMode: um clique em Tirar Foto pede a camera 1 vez", async () => {
      rotear([["/status", () => Promise.resolve(statusPend())]]);
      render(
        <StrictMode>
          <PublicSignatureFlow />
        </StrictMode>,
      );
      await userEvent.click(await screen.findByRole("checkbox"));
      await userEvent.click(
        screen.getByRole("button", { name: "Avançar para Identificação" }),
      );
      await userEvent.click(screen.getByRole("button", { name: /Tirar Foto/ }));
      await screen.findByAltText("Selfie de segurança");
      expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1);
    });
  });

  describe("assinatura", () => {
    const rotasOk = () =>
      rotear([
        [
          "/status",
          () =>
            Promise.resolve(statusPend({ fusoHorario: "America/Sao_Paulo" })),
        ],
        ["ipify", () => Promise.resolve(resp({ ip: "9.9.9.9" }))],
        ["/assinar", () => Promise.resolve(resp({}))],
      ]);

    it("tela: titulo, aviso de paisagem, Limpar, Voltar e Confirmar Assinatura", async () => {
      rotasOk();
      await ateAssinatura();
      expect(
        screen.getByRole("heading", { name: "Assine abaixo" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Gire o aparelho")).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Vire seu celular" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Limpar" }),
      ).toBeInTheDocument();
      expect(document.querySelector("canvas")).not.toBeNull();
    });
    it("Voltar leva de volta a selfie", async () => {
      rotasOk();
      await ateAssinatura();
      await userEvent.click(screen.getByRole("button", { name: "Voltar" }));
      expect(
        await screen.findByRole("heading", { name: "Selfie de Segurança" }),
      ).toBeInTheDocument();
    });
    it("sem traco: alert e nenhuma chamada de assinar/ipify", async () => {
      rotasOk();
      await ateAssinatura();
      await userEvent.click(
        screen.getByRole("button", { name: "Confirmar Assinatura" }),
      );
      expect(alert).toHaveBeenCalledWith(
        "Por favor, assine no campo indicado.",
      );
      expect(chamadas("/assinar").length).toBe(0);
      expect(chamadas("ipify").length).toBe(0);
    });
    it("Limpar apaga o canvas e desfaz o traco", async () => {
      rotasOk();
      await ateAssinatura();
      const canvas = document.querySelector("canvas");
      canvas.width = 300;
      canvas.height = 150;
      fireEvent.pointerDown(canvas, { clientX: 5, clientY: 5 });
      await userEvent.click(screen.getByRole("button", { name: "Limpar" }));
      expect(ctx2d.clearRect).toHaveBeenCalledWith(0, 0, 300, 150);
      await userEvent.click(
        screen.getByRole("button", { name: "Confirmar Assinatura" }),
      );
      expect(alert).toHaveBeenCalledWith(
        "Por favor, assine no campo indicado.",
      );
      expect(chamadas("/assinar").length).toBe(0);
    });
    it("sucesso sem geolocalizacao: ip da ipify, corpo medido, tela Tudo Certo!", async () => {
      rotasOk();
      await ateAssinatura();
      await assinarTraco();
      expect(
        await screen.findByRole("heading", { name: "Tudo Certo!" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Sua assinatura foi recebida com segurança."),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          "Você já pode devolver o dispositivo ao profissional ou fechar esta página.",
        ),
      ).toBeInTheDocument();
      expect(chamadas("ipify")[0]).toEqual([
        "https://api.ipify.org?format=json",
      ]);
      const [url, opc] = chamadas("/assinar")[0];
      expect(url).toBe(`${BASE}/assinar`);
      expect(opc.method).toBe("POST");
      expect(opc.headers).toEqual({
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      });
      expect(JSON.parse(opc.body)).toEqual({
        assinatura: "data:image/png;base64,AAAA",
        selfie: "data:image/jpeg;base64,selfie",
        geolocalizacao: null,
        ip: "9.9.9.9",
      });
    });
    it("com geolocalizacao: manda latitude/longitude e pede timeout de 3000", async () => {
      rotasOk();
      const obter = vi.fn((ok) =>
        ok({ coords: { latitude: -1.5, longitude: 2.5, accuracy: 3 } }),
      );
      Object.defineProperty(navigator, "geolocation", {
        configurable: true,
        value: { getCurrentPosition: obter },
      });
      await ateAssinatura();
      await assinarTraco();
      await screen.findByText("Tudo Certo!");
      expect(obter.mock.calls[0][2]).toEqual({ timeout: 3000 });
      expect(
        JSON.parse(chamadas("/assinar")[0][1].body).geolocalizacao,
      ).toEqual({ latitude: -1.5, longitude: 2.5 });
    });
    it("geolocalizacao recusada vira null; ipify falhando (ok falso) vira ip vazio", async () => {
      rotear([
        ["/status", () => Promise.resolve(statusPend())],
        ["ipify", () => Promise.resolve(resp({ ip: "1.1.1.1" }, false))],
        ["/assinar", () => Promise.resolve(resp({}))],
      ]);
      Object.defineProperty(navigator, "geolocation", {
        configurable: true,
        value: { getCurrentPosition: (ok, erro) => erro({ code: 1 }) },
      });
      await ateAssinatura();
      await assinarTraco();
      await screen.findByText("Tudo Certo!");
      const corpo = JSON.parse(chamadas("/assinar")[0][1].body);
      expect(corpo.geolocalizacao).toBeNull();
      expect(corpo.ip).toBe("");
    });
    it("ipify rejeitando vira ip vazio e nao impede o envio", async () => {
      rotear([
        ["/status", () => Promise.resolve(statusPend())],
        ["ipify", () => Promise.reject(new Error("fora"))],
        ["/assinar", () => Promise.resolve(resp({}))],
      ]);
      await ateAssinatura();
      await assinarTraco();
      await screen.findByText("Tudo Certo!");
      expect(JSON.parse(chamadas("/assinar")[0][1].body).ip).toBe("");
    });
    it("ipify ok sem campo ip vira ip vazio", async () => {
      rotear([
        ["/status", () => Promise.resolve(statusPend())],
        ["ipify", () => Promise.resolve(resp({}))],
        ["/assinar", () => Promise.resolve(resp({}))],
      ]);
      await ateAssinatura();
      await assinarTraco();
      await screen.findByText("Tudo Certo!");
      expect(JSON.parse(chamadas("/assinar")[0][1].body).ip).toBe("");
    });
    it("POST falhando mostra alert Erro ao salvar assinatura e continua na tela", async () => {
      rotear([
        ["/status", () => Promise.resolve(statusPend())],
        ["ipify", () => Promise.resolve(resp({ ip: "1" }))],
        ["/assinar", () => Promise.resolve(resp({}, false))],
      ]);
      await ateAssinatura();
      await assinarTraco();
      await waitFor(() =>
        expect(alert).toHaveBeenCalledWith("Erro ao salvar assinatura"),
      );
      expect(
        screen.getByRole("heading", { name: "Assine abaixo" }),
      ).toBeInTheDocument();
    });
    it("POST rejeitando tambem mostra o alert de erro", async () => {
      rotear([
        ["/status", () => Promise.resolve(statusPend())],
        ["ipify", () => Promise.resolve(resp({ ip: "1" }))],
        ["/assinar", () => Promise.reject(new Error("x"))],
      ]);
      await ateAssinatura();
      await assinarTraco();
      await waitFor(() =>
        expect(alert).toHaveBeenCalledWith("Erro ao salvar assinatura"),
      );
    });
    it("canvas sem imagem usa a imagem anterior (vazia) no corpo", async () => {
      rotasOk();
      HTMLCanvasElement.prototype.toDataURL.mockReturnValue("");
      await ateAssinatura();
      await assinarTraco();
      await screen.findByText("Tudo Certo!");
      expect(JSON.parse(chamadas("/assinar")[0][1].body).assinatura).toBe("");
    });
    it("StrictMode: um clique em Confirmar Assinatura gera 1 POST", async () => {
      rotasOk();
      await ateAssinatura({ estrito: true });
      await assinarTraco();
      await screen.findByText("Tudo Certo!");
      expect(chamadas("/assinar").length).toBe(1);
    });
    it("data/hora mostrada segue o formato dd/mm/aaaa, hh:mm:ss", async () => {
      rotasOk();
      await ateAssinatura();
      await assinarTraco();
      const el = await screen.findByText(/Data\/Hora:/);
      expect(el.textContent).toMatch(
        /^Data\/Hora: \d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}:\d{2}$/,
      );
    });
  });

  describe("redimensionamento do canvas", () => {
    it("observa o canvas, redesenha o traco no resize e desconecta ao sair", async () => {
      rotear([["/status", () => Promise.resolve(statusPend())]]);
      const imagens = [];
      vi.stubGlobal(
        "Image",
        class {
          constructor() {
            imagens.push(this);
          }
        },
      );
      const { unmount } = await ateAssinatura();
      const canvas = document.querySelector("canvas");
      const ro = observadores.at(-1);
      expect(ro.observe).toHaveBeenCalledWith(canvas);
      canvas.width = 300;
      vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
        width: 200,
        height: 100,
      });
      fireEvent.pointerDown(canvas, { clientX: 1, clientY: 1 });
      ro.cb();
      expect(imagens.length).toBe(1);
      expect(imagens[0].src).toBe("data:image/png;base64,AAAA");
      imagens[0].onload();
      expect(ctx2d.drawImage).toHaveBeenCalledWith(imagens[0], 0, 0, 200, 100);
      unmount();
      expect(ro.disconnect).toHaveBeenCalled();
    });
    it("sem traco, o resize nao redesenha nada", async () => {
      rotear([["/status", () => Promise.resolve(statusPend())]]);
      const imagens = [];
      vi.stubGlobal(
        "Image",
        class {
          constructor() {
            imagens.push(this);
          }
        },
      );
      await ateAssinatura();
      const ro = observadores.at(-1);
      document.querySelector("canvas").width = 300;
      ro.cb();
      expect(imagens.length).toBe(0);
    });
    it("sem ResizeObserver no navegador nao quebra", async () => {
      vi.stubGlobal("ResizeObserver", undefined);
      rotear([["/status", () => Promise.resolve(statusPend())]]);
      await ateAssinatura();
      expect(
        screen.getByRole("heading", { name: "Assine abaixo" }),
      ).toBeInTheDocument();
    });
    it("erro ao desenhar no resize e engolido com console.warn", async () => {
      rotear([["/status", () => Promise.resolve(statusPend())]]);
      const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
      await ateAssinatura();
      const canvas = document.querySelector("canvas");
      canvas.width = 300;
      fireEvent.pointerDown(canvas, { clientX: 1, clientY: 1 });
      vi.stubGlobal(
        "Image",
        class {
          constructor() {
            throw new Error("img");
          }
        },
      );
      observadores.at(-1).cb();
      expect(aviso).toHaveBeenCalledWith(
        "Erro benigno no resize do canvas:",
        expect.any(Error),
      );
    });
  });

  describe("sucesso e PDF", () => {
    async function ateSucesso(extra = {}) {
      rotear([
        [
          "/status",
          () =>
            Promise.resolve(
              statusPend({
                titulo: "Termo PDF",
                conteudoSnapshot: "<p>C</p>",
                assinaturaProfissional: "AP",
                paciente: { nome: "P" },
                clinica: { nome: "C" },
                profissional: { nome: "F" },
                ...extra,
              }),
            ),
        ],
        ["ipify", () => Promise.resolve(resp({ ip: "1" }))],
        ["/assinar", () => Promise.resolve(resp({}))],
      ]);
      await ateAssinatura();
      await assinarTraco();
      await screen.findByText("Tudo Certo!");
    }
    it("Baixar PDF chama o gerador com os campos medidos", async () => {
      await ateSucesso();
      await userEvent.click(
        screen.getByRole("button", { name: "Baixar PDF com Assinatura" }),
      );
      expect(gerarPdf).toHaveBeenCalledTimes(1);
      expect(gerarPdf).toHaveBeenCalledWith(
        expect.objectContaining({
          titulo: "Termo PDF",
          conteudo: "<p>C</p>",
          assinaturaPaciente: "data:image/png;base64,AAAA",
          sessao: expect.objectContaining({
            titulo: "Termo PDF",
            conteudoSnapshot: "<p>C</p>",
            paciente: { nome: "P" },
            clinica: { nome: "C" },
            profissional: { nome: "F" },
          }),
          metadados: expect.objectContaining({ origem: "publico" }),
        }),
      );
      expect(gerarPdf.mock.calls[0][0].assinaturaProfissional).toBeUndefined();
      expect(alert).not.toHaveBeenCalled();
    });
    it("gerador falhando mostra o alert do PDF", async () => {
      gerarPdf.mockRejectedValue(new Error("pdf"));
      await ateSucesso();
      await userEvent.click(
        screen.getByRole("button", { name: "Baixar PDF com Assinatura" }),
      );
      await waitFor(() =>
        expect(alert).toHaveBeenCalledWith(
          "Não foi possível gerar o PDF. Tente novamente.",
        ),
      );
    });
    it("StrictMode: um clique em Baixar PDF gera 1 chamada", async () => {
      rotear([
        ["/status", () => Promise.resolve(statusPend())],
        ["ipify", () => Promise.resolve(resp({ ip: "1" }))],
        ["/assinar", () => Promise.resolve(resp({}))],
      ]);
      await ateAssinatura({ estrito: true });
      await assinarTraco();
      await screen.findByText("Tudo Certo!");
      await userEvent.click(
        screen.getByRole("button", { name: "Baixar PDF com Assinatura" }),
      );
      expect(gerarPdf).toHaveBeenCalledTimes(1);
    });
  });
});
