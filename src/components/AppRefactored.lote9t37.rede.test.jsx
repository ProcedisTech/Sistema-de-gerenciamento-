// Rede do lote 9T-37: carga do perfil do usuário e atalho do cabeçalho para os dados da clínica.
import { afterEach, describe, expect, it, vi } from "vitest";
import { limparAmbienteSnapshot } from "../test/snapshotConsulta.jsx";
import {
  TIMEOUT,
  assentarMuito,
  clicarBotao,
  montarApp,
} from "../test/consulta/appConsulta.jsx";
import { ultimoRoteador } from "../test/rotas/montarComRoteador.jsx";

vi.mock("../lib/supabaseClient.js", async () =>
  (await import("../test/encerrar/servidorEncerrarFalso.js")).supabaseFalso(),
);
vi.mock("../contexts/AvisosProvider.jsx", async () =>
  (await import("../test/consulta/canalAvisosTeste.jsx")).avisosProviderFalso(),
);

const PERFIL = /^\/api\/v1\/perfil$/;

describe("AppRefactored (rede 9T-37)", () => {
  afterEach(() => {
    limparAmbienteSnapshot();
    sessionStorage.clear();
    localStorage.clear();
  });

  it(
    "pede o perfil com cookie e token, sem a clínica, e mostra o apelido",
    async () => {
      const cabecalhos = [];
      const srv = await montarApp({
        rotas: [
          [
            "GET",
            PERFIL,
            (ctx) => {
              cabecalhos.push(ctx.headers);
              return { nomeCompleto: "Zeferina Rede", apelido: "Zulmira" };
            },
          ],
        ],
      });
      await assentarMuito();
      // O pedido do cabeçalho é o que vai sem X-Org-Id (a tela de perfil pede com ele).
      const semClinica = cabecalhos.filter((h) => !("x-org-id" in h));
      expect(semClinica.length > 0).toBe(true);
      expect("authorization" in semClinica[0]).toBe(true);
      const chamadas = srv.fetchFalso.mock.calls.filter(
        ([url, init]) =>
          new URL(String(url), "http://localhost").pathname ===
            "/api/v1/perfil" && init?.credentials === "include",
      );
      expect(chamadas.length > 0).toBe(true);
      expect(document.body.textContent.includes("Zulmira")).toBe(true);
    },
    TIMEOUT,
  );

  it(
    "perfil com erro não derruba a tela",
    async () => {
      await montarApp({
        rotas: [["GET", PERFIL, () => ({ status: 500, corpo: {} })]],
      });
      await assentarMuito();
      expect(ultimoRoteador().state.location.pathname).toBe("/pacientes");
      expect(document.body.textContent.includes("Zulmira")).toBe(false);
    },
    TIMEOUT,
  );

  it(
    "dados da clínica abrem exatamente /configuracoes/clinica",
    async () => {
      await montarApp();
      clicarBotao("Abrir dados da clínica");
      await assentarMuito();
      expect(ultimoRoteador().state.location.pathname).toBe(
        "/configuracoes/clinica",
      );
    },
    TIMEOUT,
  );
});
