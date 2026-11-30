import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";

const papel = vi.hoisted(() => ({ isNivel1: true }));
const formProps = vi.hoisted(() => ({ ultimo: null }));

vi.mock("./PatientForm.jsx", () => ({
  PatientForm: (props) => {
    formProps.ultimo = props;
    return <p>formulario</p>;
  },
}));
vi.mock("../../hooks/usePapel", () => ({ usePapel: () => papel }));
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({
    fuso: "America/Sao_Paulo",
    hojeIso: "2026-11-27",
  }),
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ error: () => {}, success: () => {} }),
}));
vi.mock("../../services/api", () => ({
  pacientesApi: { create: vi.fn() },
  getPacienteCreateErrorFeedback: () => ({ banner: "erro" }),
}));

import { PatientCreateView } from "./PatientCreateView.jsx";

beforeEach(() => {
  papel.isNivel1 = true;
  formProps.ultimo = null;
  document.body.style.overflow = "";
});
afterEach(cleanup);

describe("rede: cadastro restrito (nivel 1), pagina", () => {
  it("mostra titulo, texto e os dois botoes de voltar, cada um chama voltar", () => {
    const voltar = vi.fn();
    const { container } = render(
      <PatientCreateView rota={{}} voltarParaLista={voltar} />,
    );
    expect(
      container.querySelector('[data-cadastro="restrito"]'),
    ).not.toBeNull();
    expect(
      screen.getByRole("heading", { name: "Acesso Restrito" }),
    ).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar para a Lista" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar para Pacientes" }),
    );
    expect(voltar).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("formulario")).toBeNull();
  });

  it("onClose tem preferencia sobre voltarParaLista", () => {
    const voltar = vi.fn();
    const fechar = vi.fn();
    render(
      <PatientCreateView rota={{}} voltarParaLista={voltar} onClose={fechar} />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar para a Lista" }),
    );
    expect(fechar).toHaveBeenCalledTimes(1);
    expect(voltar).not.toHaveBeenCalled();
  });
});

describe("rede: cadastro restrito (nivel 1), modal", () => {
  it("monta o dialogo com titulo ligado, z-index e o miolo restrito", () => {
    render(
      <PatientCreateView
        rota={{}}
        voltarParaLista={() => {}}
        variant="modal"
        zIndex={333}
      />,
    );
    const dialogo = screen.getByRole("dialog");
    expect(dialogo.getAttribute("aria-modal")).toBe("true");
    expect(dialogo.getAttribute("aria-labelledby")).toBe(
      "patient-create-title",
    );
    expect(document.getElementById("patient-create-title").textContent).toBe(
      "Novo Paciente",
    );
    expect(dialogo.querySelector('[data-cadastro="restrito"]')).not.toBeNull();
    expect(dialogo.parentElement.style.zIndex).toBe("333");
    expect(dialogo.parentElement.getAttribute("role")).toBe("presentation");
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("z-index padrao 210", () => {
    render(
      <PatientCreateView
        rota={{}}
        voltarParaLista={() => {}}
        variant="modal"
      />,
    );
    expect(screen.getByRole("dialog").parentElement.style.zIndex).toBe("210");
  });

  it("fecha pelo fundo, pelo X, pelo botao de voltar e por Escape", () => {
    const fechar = vi.fn();
    render(<PatientCreateView rota={{}} variant="modal" onClose={fechar} />);
    const fecharBtns = screen.getAllByRole("button", { name: "Fechar" });
    expect(fecharBtns).toHaveLength(2);
    fecharBtns.forEach((b) => fireEvent.click(b));
    expect(fechar).toHaveBeenCalledTimes(2);
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar para a Lista" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar para Pacientes" }),
    );
    expect(fechar).toHaveBeenCalledTimes(4);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(fechar).toHaveBeenCalledTimes(5);
    fireEvent.keyDown(document, { key: "Enter" });
    expect(fechar).toHaveBeenCalledTimes(5);
  });

  it("clicar dentro do dialogo nao fecha e o mousedown nao sobe", () => {
    const fechar = vi.fn();
    const noPai = vi.fn();
    render(
      <div onMouseDown={noPai}>
        <PatientCreateView rota={{}} variant="modal" onClose={fechar} />
      </div>,
    );
    fireEvent.mouseDown(screen.getByRole("dialog"));
    fireEvent.click(screen.getByRole("dialog"));
    expect(noPai).not.toHaveBeenCalled();
    expect(fechar).not.toHaveBeenCalled();
  });

  it("sem onClose, usa voltarParaLista; ao desmontar devolve o overflow", () => {
    document.body.style.overflow = "scroll";
    const voltar = vi.fn();
    const { unmount } = render(
      <PatientCreateView rota={{}} voltarParaLista={voltar} variant="modal" />,
    );
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(voltar).toHaveBeenCalledTimes(1);
    unmount();
    expect(document.body.style.overflow).toBe("scroll");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(voltar).toHaveBeenCalledTimes(1);
  });

  it("na pagina, Escape e overflow nao sao tocados", () => {
    const voltar = vi.fn();
    render(<PatientCreateView rota={{}} voltarParaLista={voltar} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(voltar).not.toHaveBeenCalled();
    expect(document.body.style.overflow).toBe("");
  });
});

describe("rede: cadastro liberado (nao nivel 1)", () => {
  it.each([false, undefined])(
    "isNivel1=%s mostra o formulario na pagina",
    (v) => {
      papel.isNivel1 = v;
      const voltar = vi.fn();
      const { container } = render(
        <PatientCreateView rota={{}} voltarParaLista={voltar} />,
      );
      expect(screen.getByText("formulario")).toBeVisible();
      expect(screen.queryByText("Acesso Restrito")).toBeNull();
      expect(container.querySelector("[data-cadastro]")).toBeNull();
      expect(formProps.ultimo.mode).toBe("create");
      expect(formProps.ultimo.variant).toBe("page");
      expect(formProps.ultimo.showPhotoUpload).toBe(true);
      expect(formProps.ultimo.cpfInputId).toBe("patient-create-cpf");
      expect(
        screen.getByRole("heading", { name: "Novo Paciente" }),
      ).toBeVisible();
      expect(screen.getByText("Identificação e dados pessoais")).toBeVisible();
      fireEvent.click(
        screen.getByRole("button", { name: /Voltar para Pacientes/ }),
      );
      expect(voltar).toHaveBeenCalledTimes(1);
      formProps.ultimo.onCancel();
      expect(voltar).toHaveBeenCalledTimes(2);
    },
  );

  it("modal: formulario dentro do dialogo com variant modal", () => {
    papel.isNivel1 = false;
    const fechar = vi.fn();
    render(<PatientCreateView rota={{}} variant="modal" onClose={fechar} />);
    expect(screen.getByRole("dialog")).toContainElement(
      screen.getByText("formulario"),
    );
    expect(formProps.ultimo.variant).toBe("modal");
    expect(
      screen.getByText("Preencha todos os dados obrigatórios"),
    ).toBeVisible();
    formProps.ultimo.onCancel();
    expect(fechar).toHaveBeenCalledTimes(1);
  });

  it("estado inicial do formulario vazio, pais BR", () => {
    papel.isNivel1 = false;
    render(<PatientCreateView rota={{}} voltarParaLista={() => {}} />);
    const p = formProps.ultimo;
    expect(p.nome).toBe("");
    expect(p.dataNascimentoDisplay).toBe("");
    expect(p.telefoneCountryCode).toBe("BR");
    expect(p.salvando).toBe(false);
    expect(p.erroBanner).toBe("");
    expect(p.errors).toEqual({});
  });
});
