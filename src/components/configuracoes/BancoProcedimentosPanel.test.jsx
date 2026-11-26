import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { BancoProcedimentosPanel } from "./BancoProcedimentosPanel";

const banco = vi.hoisted(() => ({
  loading: false,
  error: "",
  catalogo: [],
  vinculos: [],
  vincular: vi.fn(),
  desvincular: vi.fn(),
  refetch: vi.fn(),
}));
const papel = vi.hoisted(() => ({ isAdmin: true }));

vi.mock("../../hooks/useBancoProcedimentos.js", () => ({
  useBancoProcedimentos: () => banco,
}));

vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({ isAdmin: papel.isAdmin }),
}));

const ITENS = [
  {
    id: "botox",
    nome: "Botox",
    tipoCodigo: "estetico_facial",
    tipoNome: "Facial",
    descricao: "Toxina",
  },
  {
    id: "labio",
    nome: "Preenchimento labial",
    tipoCodigo: "estetico_facial",
    tipoNome: "Facial",
    descricao: "Ácido hialurônico",
  },
  {
    id: "crio",
    nome: "Criolipólise",
    tipoCodigo: "estetico_corporal",
    tipoNome: "Corporal",
    descricao: "Gordura",
  },
];

beforeEach(() => {
  papel.isAdmin = true;
  banco.loading = false;
  banco.error = "";
  banco.catalogo = ITENS;
  banco.vinculos = [
    { id: "v-botox", catalogoProcedimentoId: "botox", nome: "Botox" },
    { id: "v-crio", catalogoProcedimentoId: "crio", nome: "Criolipólise" },
  ];
  banco.vincular.mockReset();
  banco.desvincular.mockReset();
});

it("busca, filtra Facial e a chave liga o procedimento", () => {
  render(
    <React.StrictMode>
      <BancoProcedimentosPanel />
    </React.StrictMode>,
  );
  expect(screen.getAllByText("Botox")).toHaveLength(2);
  fireEvent.change(
    screen.getByPlaceholderText(
      "Buscar procedimentos por nome ou descrição...",
    ),
    {
      target: { value: "ácido" },
    },
  );
  expect(screen.getAllByText("Preenchimento labial")).toHaveLength(2);
  expect(screen.queryByText("Botox")).toBeNull();
  fireEvent.change(
    screen.getByPlaceholderText(
      "Buscar procedimentos por nome ou descrição...",
    ),
    {
      target: { value: "" },
    },
  );
  fireEvent.click(screen.getByRole("button", { name: "Facial" }));
  expect(screen.queryByText("Criolipólise")).toBeNull();
  expect(screen.getAllByText("Botox")).toHaveLength(2);
  fireEvent.click(
    screen.getAllByRole("switch", {
      name: "Não oferece: Preenchimento labial",
    })[0],
  );
  expect(banco.vincular).toHaveBeenCalledWith("labio");
});

it("sem admin a chave fica desabilitada e não chama a API", () => {
  papel.isAdmin = false;
  render(<BancoProcedimentosPanel />);
  expect(screen.getByRole("status")).toHaveTextContent(
    "Você não tem permissão para editar o banco de procedimentos. Entre em contato com um administrador.",
  );
  const chaves = screen.getAllByRole("switch", {
    name: "Não oferece: Preenchimento labial",
  });
  expect(chaves[0]).toBeDisabled();
  fireEvent.click(chaves[0]);
  expect(banco.vincular).not.toHaveBeenCalled();
  expect(banco.desvincular).not.toHaveBeenCalled();
});
