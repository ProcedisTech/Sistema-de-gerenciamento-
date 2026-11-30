import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { KpiCards } from "./KpiCards.jsx";

const kpi = {
  totalAtivos: 1234,
  totalEmRisco: 5,
  totalPlanosAtivos: 0,
  totalNovos: 7,
  totalAniversariantes: 9,
};
const ids = ["ativos", "risco", "planos", "novos", "aniversariantes"];

function botoes(props) {
  const { container } = render(<KpiCards {...props} />);
  return { container, btns: [...container.querySelectorAll("button")] };
}
const valor = (b) => b.querySelectorAll("p")[1]?.textContent;
const rotulo = (b) => b.querySelectorAll("p")[0]?.textContent;
const sub = (b) => b.querySelectorAll("p")[2];

describe("rede - KpiCards", () => {
  it("cinco botoes, na ordem, com raiz oculta no mobile", () => {
    const { container, btns } = botoes({ kpi });
    expect(btns).toHaveLength(5);
    expect(btns.map(rotulo)).toEqual([
      "Todos ativos",
      "Sem agenda",
      "Planos ativos",
      "Novos",
      "Aniversariantes",
    ]);
    expect(container.firstChild.className).toBe(
      "hidden lg:grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5",
    );
    expect(btns.every((b) => b.getAttribute("type") === "button")).toBe(true);
  });

  it("valores por card, formatados em pt-BR; zero aparece como 0", () => {
    const { btns } = botoes({ kpi });
    expect(btns.map(valor)).toEqual(["1.234", "5", "0", "7", "9"]);
  });

  it("sem valor (kpi nulo ou campo ausente) mostra o mesmo marcador de um caractere", () => {
    const { btns } = botoes({ kpi: null });
    const marcas = btns.map(valor);
    expect(new Set(marcas).size).toBe(1);
    expect(marcas[0]).toHaveLength(1);
    expect(marcas[0]).not.toMatch(/\d/);
    const parcial = botoes({ kpi: { totalAtivos: 3 } }).btns.map(valor);
    expect(parcial[0]).toBe("3");
    expect(parcial.slice(1)).toEqual([
      marcas[0],
      marcas[0],
      marcas[0],
      marcas[0],
    ]);
  });

  it("carregando troca o numero por um esqueleto animado", () => {
    const { btns } = botoes({ kpi, loading: true });
    for (const b of btns) {
      expect(b.querySelector(".animate-pulse")).not.toBeNull();
      expect(b.querySelectorAll("p")).toHaveLength(2);
      expect(b.textContent).not.toMatch(/\d/);
    }
  });

  it("sublegendas: texto onde existe e marcador invisivel onde nao existe", () => {
    const { btns } = botoes({ kpi });
    expect(btns.map((b) => sub(b).textContent.length > 1)).toEqual([
      false,
      true,
      false,
      true,
      true,
    ]);
    expect(sub(btns[1]).textContent).toBe("sem agendamento futuro");
    expect(sub(btns[3]).textContent).toBe("este mês");
    expect(sub(btns[4]).textContent).toBe("deste mês");
    expect(sub(btns[0]).className).toBe(
      "text-[11px] text-transparent select-none",
    );
    expect(sub(btns[1]).className).toBe("text-[11px] text-[#94a3b8]");
  });

  it("icone e cores de cada card", () => {
    const { btns } = botoes({ kpi });
    const icones = btns.map((b) =>
      b.querySelector("svg").getAttribute("class"),
    );
    expect(icones).toEqual([
      "lucide lucide-users h-3.5 w-3.5 text-[#00a88e]",
      "lucide lucide-calendar-off h-3.5 w-3.5 text-amber-600",
      "lucide lucide-badge-check h-3.5 w-3.5 text-blue-500",
      "lucide lucide-user-plus h-3.5 w-3.5 text-[#047857]",
      "lucide lucide-cake h-3.5 w-3.5 text-pink-500",
    ]);
    expect(
      btns.map((b) => b.querySelector("span").className.split(" ").pop()),
    ).toEqual([
      "bg-[#e6f7f5]",
      "bg-amber-50",
      "bg-blue-50",
      "bg-[#e6f7f5]",
      "bg-pink-50",
    ]);
    expect(
      btns.every(
        (b) => b.querySelector("svg").getAttribute("aria-hidden") === "true",
      ),
    ).toBe(true);
  });

  it("card ativo ganha borda e anel proprios; os demais ficam neutros", () => {
    const anel = {
      ativos: "ring-2 ring-[#00a88e]/40",
      risco: "ring-2 ring-amber-300/50",
      planos: "ring-2 ring-blue-300/50",
      novos: "ring-2 ring-[#00a88e]/40",
      aniversariantes: "ring-2 ring-pink-300/50",
    };
    ids.forEach((id, i) => {
      const { btns } = botoes({ kpi, activeCard: id });
      btns.forEach((b, j) => {
        const cls = b.className;
        if (i === j) {
          expect(cls).toContain(`border-[#00a88e]/40 shadow-sm ${anel[id]}`);
          expect(cls).not.toContain("border-[#e2e8f0]");
        } else {
          expect(cls.endsWith("border-[#e2e8f0]")).toBe(true);
          expect(cls).not.toContain("ring-2");
        }
      });
    });
    const { btns } = botoes({ kpi, activeCard: null });
    expect(btns.some((b) => b.className.includes("ring-2"))).toBe(false);
  });

  it("clique chama o filtro com o id do card; sem callback nao quebra", () => {
    const onActivateFilter = vi.fn();
    const { btns } = botoes({ kpi, onActivateFilter });
    btns.forEach((b) => fireEvent.click(b));
    expect(onActivateFilter.mock.calls).toEqual(ids.map((id) => [id]));
    const sem = botoes({ kpi });
    expect(() => sem.btns.forEach((b) => fireEvent.click(b))).not.toThrow();
  });
});
