import { createElement as h, StrictMode } from "react";
import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AuditoriaDetailsModal } from "./AuditoriaDetailsModal";

vi.mock("../hooks/useFusoClinica", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));

// O auditoria.css saiu: a garantia migrou para o DOM renderizado (nenhuma classe
// herdada do css sem regra, nenhuma classe generica vazando) e para a ausencia de import de .css.
const dir = path.dirname(fileURLToPath(import.meta.url));
const registro = {
  id: "a1",
  criadoEm: "2026-10-01T00:30:00Z",
  nomeUsuario: "Pessoa A",
  acao: "PACIENTE_EDITAR",
  entidade: "PACIENTE",
  suspeito: true,
  motivoSuspeita: "Fora do horário",
  dadosAntigos: '{"nome":"Antes","ativo":false}',
  dadosNovos: '{"nome":"Depois","ativo":true}',
};
const relatorio = {
  clinica: { nomeFantasia: "Clínica Aurora", cnpj: "11222333000181" },
  rows: [registro],
  suspeitas: false,
  ordem: "desc",
  exportar: vi.fn(),
  exportando: false,
  limite: "",
};
// Classes do css antigo (generica ou audit-*) que nao tem mais regra alguma.
const LEGADAS =
  /^(box|inp|btn-p|btn-s|hint|empty|alert|suspect|dot|prototype-(?!icon$)[\w-]+|audit-(?!report-overlay$)[\w-]+)$/;

const classesDe = (props) => {
  const { container } = render(
    h(
      StrictMode,
      null,
      h(AuditoriaDetailsModal, { onClose: vi.fn(), ...props }),
    ),
  );
  return [...container.querySelectorAll("[class]")].flatMap((el) =>
    [...el.classList].map((c) => ({ c, tag: el.tagName })),
  );
};

describe("auditoria sem auditoria.css", () => {
  it("detalhe e relatorio renderizados nao usam classe herdada do css (so o gancho audit-report-overlay)", () => {
    const todas = [
      ...classesDe({ registro }),
      ...classesDe({ relatorio, registro }),
    ];
    expect(todas.length).toBeGreaterThan(20);
    expect(todas.filter(({ c }) => LEGADAS.test(c))).toEqual([]);
  });

  it("nenhum componente da tela importa .css", () => {
    for (const f of ["AuditoriaView.jsx", "AuditoriaDetailsModal.jsx"]) {
      const src = fs.readFileSync(path.join(dir, f), "utf8");
      expect(src).not.toMatch(/import\s+["'][^"']*\.css["']/);
    }
  });
});
