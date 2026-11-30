import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Stepper } from "./Stepper.jsx";

const TITULOS = [
  "Anamnese",
  "Avaliação",
  "Termos",
  "Procedimento",
  "Finalização",
];
const SUBS = [
  "Histórico Médico",
  "Mapeamento",
  "Consentimento",
  "Registro e fotos",
  "Orientações",
];

function monta(currentStep) {
  const { container } = render(<Stepper currentStep={currentStep} />);
  const [mobile, tablet] = container.children;
  return { container, mobile, tablet };
}
const cartoesDe = (tablet) =>
  [...tablet.children].filter((_, i) => i % 2 === 0);
const conectoresDe = (tablet) =>
  [...tablet.children].filter((_, i) => i % 2 === 1);

describe("rede - Stepper", () => {
  it("duas áreas: mobile só etapa atual e tablet com 5 passos e 4 conectores", () => {
    const { container, mobile, tablet } = monta(3);
    expect(container.children).toHaveLength(2);
    expect(mobile.className).toContain("sm:hidden");
    expect(tablet.className).toContain("hidden");
    expect(tablet.className).toContain("sm:flex");
    expect(tablet.children).toHaveLength(9);
  });

  it.each([1, 2, 3, 4, 5])(
    "etapa %i: texto mobile com título, 'Etapa n de 5' e subtítulo",
    (n) => {
      const { mobile } = monta(n);
      expect(mobile.textContent).toContain(TITULOS[n - 1]);
      expect(mobile.textContent).toContain(`Etapa ${n} de 5`);
      expect(mobile.querySelector("p").textContent).toBe(SUBS[n - 1]);
      expect(mobile.querySelector("svg")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
    },
  );

  it("tablet lista os 5 títulos e subtítulos na ordem", () => {
    const { tablet } = monta(2);
    const cartoes = cartoesDe(tablet);
    expect(
      cartoes.map((c) => c.querySelector("span.truncate").textContent),
    ).toEqual(TITULOS);
    expect(cartoes.map((c) => c.querySelector("p").textContent)).toEqual(SUBS);
    cartoes.forEach((c) => expect(c.querySelector("svg")).toBeTruthy());
  });

  it("etapa 3: 1 e 2 concluídas, 3 ativa, 4 e 5 pendentes", () => {
    const { tablet } = monta(3);
    const cartoes = cartoesDe(tablet);
    const cl = cartoes.map((c) => c.className);
    expect(cl[0]).toContain("bg-app-accent");
    expect(cl[1]).toContain("bg-app-accent");
    expect(cl[2]).toContain("bg-app-nav-active");
    expect(cl[2]).not.toContain("bg-app-accent");
    expect(cl[3]).toContain("bg-white");
    expect(cl[4]).toContain("bg-white");
    // concluída troca o ícone da etapa pelo de check (medido no original)
    const icone = (c) => c.querySelector("svg").getAttribute("class");
    expect(icone(cartoes[0])).toContain("lucide-circle-check-big");
    expect(icone(cartoes[1])).toContain("lucide-circle-check-big");
    expect(icone(cartoes[2])).toContain("lucide-clipboard-list");
    expect(icone(cartoes[3])).toContain("lucide-syringe");
    expect(cartoes[0].querySelector("p").className).toContain("text-white/80");
    expect(cartoes[2].querySelector("p").className).toContain(
      "text-[#00a88e]/80",
    );
    expect(cartoes[4].querySelector("p").className).toContain("text-[#94a3b8]");
  });

  it("conectores: verdes até a etapa atual, cinza depois", () => {
    const { tablet } = monta(3);
    const con = conectoresDe(tablet).map((c) => c.className);
    expect(con).toHaveLength(4);
    expect(con[0]).toContain("bg-[#00a88e]");
    expect(con[1]).toContain("bg-[#00a88e]");
    expect(con[2]).toContain("bg-[#e2e8f0]");
    expect(con[3]).toContain("bg-[#e2e8f0]");
  });

  it("etapa 1: nenhum concluído; etapa 5: quatro concluídos e último ativo", () => {
    const a = cartoesDe(monta(1).tablet).map((c) => c.className);
    expect(a[0]).toContain("bg-app-nav-active");
    a.slice(1).forEach((c) => expect(c).toContain("bg-white"));
    const b = cartoesDe(monta(5).tablet).map((c) => c.className);
    b.slice(0, 4).forEach((c) =>
      expect(c).toContain("border-app-accent bg-app-accent"),
    );
    expect(b[4]).toContain("bg-app-nav-active");
  });

  it.each([0, 9, undefined])(
    "etapa fora da faixa (%s): mobile cai na primeira etapa",
    (n) => {
      const { mobile, tablet } = monta(n);
      expect(mobile.querySelector("span.truncate").textContent).toBe(
        "Anamnese",
      );
      expect(mobile.querySelector("p").textContent).toBe("Histórico Médico");
      expect(tablet.children).toHaveLength(9);
    },
  );
});
