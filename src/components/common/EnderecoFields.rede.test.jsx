import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EnderecoFields } from "./EnderecoFields.jsx";

vi.mock("../../utils/cepUtils.js", async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    fetchAddressByCepBackend: vi.fn().mockResolvedValue(null),
  };
});

import { fetchAddressByCepBackend } from "../../utils/cepUtils.js";

const base = {
  cep: "01310-100",
  onCepChange: () => {},
  rua: "",
  onRuaChange: () => {},
  numero: "",
  onNumeroChange: () => {},
  complemento: "",
  onComplementoChange: () => {},
  bairro: "",
  onBairroChange: () => {},
  cidade: "",
  onCidadeChange: () => {},
  estado: "",
  onEstadoChange: () => {},
};

describe("rede · campos de endereço", () => {
  it("consulta o CEP ao montar quando a consulta começa ligada", async () => {
    fetchAddressByCepBackend.mockClear();
    render(<EnderecoFields {...base} />);
    await vi.waitFor(() => {
      expect(fetchAddressByCepBackend).toHaveBeenCalled();
    });
  });

  it("não consulta quando o campo é só leitura", async () => {
    fetchAddressByCepBackend.mockClear();
    render(<EnderecoFields {...base} readOnly />);
    await new Promise((resolver) => setTimeout(resolver, 30));
    expect(fetchAddressByCepBackend).not.toHaveBeenCalled();
  });

  it("não consulta quando a consulta ao montar está desligada e o CEP segue o inicial", async () => {
    fetchAddressByCepBackend.mockClear();
    render(<EnderecoFields {...base} lookupOnMount={false} />);
    await new Promise((resolver) => setTimeout(resolver, 30));
    expect(fetchAddressByCepBackend).not.toHaveBeenCalled();
  });
});
