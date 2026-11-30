import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Users } from "lucide-react";
import { PageSlot } from "./PageSlot.jsx";

const desenhar = (props, strict = true) => {
  const el = <PageSlot {...props} />;
  return render(strict ? <React.StrictMode>{el}</React.StrictMode> : el);
};
const slot = () => screen.getByTestId("global-header-page-slot");

describe("PageSlot rede (caixa-preta)", () => {
  it("so titulo: raiz com testid, um span truncado, sem icone e sem seta", () => {
    desenhar({ title: "Pacientes" });
    const raiz = slot();
    expect(raiz.tagName).toBe("DIV");
    expect(raiz.textContent).toBe("Pacientes");
    expect(raiz.querySelectorAll("svg")).toHaveLength(0);
    const spans = raiz.querySelectorAll("span");
    expect(spans).toHaveLength(1);
    expect(spans[0].className).toBe("truncate");
    expect(raiz.className).toContain("inline-flex");
    expect(raiz.className).toContain("select-none");
  });

  it("titulo + breadcrumb: seta aria-hidden entre os dois, na ordem titulo, seta, trilha", () => {
    desenhar({ title: "Pacientes", breadcrumb: "Lista" });
    const raiz = slot();
    const spans = raiz.querySelectorAll("span");
    expect(spans).toHaveLength(2);
    expect(spans[0].textContent).toBe("Pacientes");
    expect(spans[1].textContent).toBe("Lista");
    expect(spans[1].className).toContain("text-slate-500");
    const setas = raiz.querySelectorAll("svg");
    expect(setas).toHaveLength(1);
    expect(setas[0].getAttribute("aria-hidden")).toBe("true");
    expect(setas[0].getAttribute("class")).toContain("lucide-chevron-right");
    expect(spans[0].nextElementSibling).toBe(setas[0]);
    expect(setas[0].nextElementSibling).toBe(spans[1]);
  });

  it("breadcrumb vazio ou ausente nao desenha seta nem segundo span", () => {
    desenhar({ title: "T", breadcrumb: "" });
    expect(slot().querySelectorAll("svg")).toHaveLength(0);
    expect(slot().querySelectorAll("span")).toHaveLength(1);
  });

  it("breadcrumb pode ser elemento React", () => {
    desenhar({ title: "T", breadcrumb: <b>no</b> });
    expect(slot().querySelector("span.font-medium b").textContent).toBe("no");
  });

  it("icone (componente) aparece antes do titulo, aria-hidden, em caixa propria", () => {
    desenhar({ title: "Pacientes", icon: Users });
    const raiz = slot();
    const caixa = raiz.firstElementChild;
    expect(caixa.className).toContain("bg-teal-50");
    const svg = caixa.querySelector("svg");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("class")).toContain("lucide-users");
    expect(svg.getAttribute("stroke-width")).toBe("2.25");
    expect(raiz.children).toHaveLength(2);
    expect(raiz.lastElementChild.textContent).toBe("Pacientes");
  });

  it("sem icone nao ha caixa de icone (primeiro filho e o bloco do titulo)", () => {
    desenhar({ title: "Pacientes" });
    expect(slot().children).toHaveLength(1);
    expect(slot().firstElementChild.className).toContain("text-slate-800");
  });

  it("className extra entra no fim da raiz, preservando as base", () => {
    desenhar({ title: "P", className: "c1 c2" });
    const lista = Array.from(slot().classList);
    expect(lista.slice(-2)).toEqual(["c1", "c2"]);
    expect(lista).toContain("inline-flex");
  });

  it("sem titulo (ausente ou vazio) nao desenha nada, mesmo com icone e trilha", () => {
    const a = desenhar({ breadcrumb: "Lista", icon: Users });
    expect(a.container.innerHTML).toBe("");
    a.unmount();
    const b = desenhar({ title: "" });
    expect(b.container.innerHTML).toBe("");
    expect(screen.queryByTestId("global-header-page-slot")).toBeNull();
  });

  it("sem StrictMode da o mesmo resultado", () => {
    const a = desenhar({ title: "P", breadcrumb: "L" }, true);
    const htmlA = a.container.innerHTML;
    a.unmount();
    const b = desenhar({ title: "P", breadcrumb: "L" }, false);
    expect(b.container.innerHTML).toBe(htmlA);
  });
});
