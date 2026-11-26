import { describe, expect, it } from "vitest";

function aplicarOtimista(antes, atualizacao) {
  const proximo = { ...antes };
  if (atualizacao.nome != null) proximo.nome = atualizacao.nome;
  if (atualizacao.logoUrl != null) proximo.logoUrl = atualizacao.logoUrl;
  return proximo;
}

function montarEndereco(resposta) {
  return `${resposta.enderecoLogradouro}, ${resposta.enderecoNumero} - ${resposta.enderecoCidade}/${resposta.enderecoEstado}`;
}

function sincronizarResposta(antes, resposta) {
  return {
    ...antes,
    nome: resposta.nome ?? antes.nome,
    logoUrl: resposta.logoUrl ?? antes.logoUrl,
    endereco: montarEndereco(resposta),
    telefone: resposta.telefone ?? antes.telefone,
    cnpj: resposta.cnpj ?? antes.cnpj,
    slug: resposta.slug ?? antes.slug,
    anamnesePadraoId: resposta.anamnesePadraoId ?? antes.anamnesePadraoId,
  };
}

describe("dados da clínica: a atualização não apaga o resto", () => {
  it("atualização otimista troca só nome e logo", () => {
    const antes = {
      nome: "Antiga",
      logoUrl: "antiga.png",
      endereco: "Rua Velha, 1 - Brasília/DF",
      telefone: "6133334444",
      cnpj: "11222333000181",
      slug: "antiga",
      anamnesePadraoId: "ficha-1",
    };
    const proximo = aplicarOtimista(antes, {
      nome: "Nova",
      logoUrl: "nova.png",
    });
    expect(proximo.nome).toBe("Nova");
    expect(proximo.logoUrl).toBe("nova.png");
    expect(proximo.endereco).toBe(antes.endereco);
    expect(proximo.telefone).toBe(antes.telefone);
    expect(proximo.cnpj).toBe(antes.cnpj);
    expect(proximo.slug).toBe(antes.slug);
    expect(proximo.anamnesePadraoId).toBe(antes.anamnesePadraoId);
  });

  it("sincronização com a resposta monta o endereço e preserva o que não veio", () => {
    const antes = {
      nome: "Antiga",
      logoUrl: "antiga.png",
      endereco: "Rua Velha, 1 - Brasília/DF",
      telefone: "6133334444",
      cnpj: "00000000000000",
      slug: "antiga",
      anamnesePadraoId: "ficha-1",
    };
    const resposta = {
      nome: "Clínica Nova",
      nomeFantasia: "Clínica Nova",
      logoUrl: "nova.png",
      enderecoLogradouro: "Rua Nova das Flores",
      enderecoNumero: "500",
      enderecoCidade: "Belo Horizonte",
      enderecoEstado: "MG",
      telefone: "3199998888",
      cnpj: "11222333000181",
      slug: "clinica-nova",
      anamnesePadraoId: "ficha-2",
    };
    expect(sincronizarResposta(antes, resposta)).toEqual({
      nome: "Clínica Nova",
      logoUrl: "nova.png",
      endereco: "Rua Nova das Flores, 500 - Belo Horizonte/MG",
      telefone: "3199998888",
      cnpj: "11222333000181",
      slug: "clinica-nova",
      anamnesePadraoId: "ficha-2",
    });
  });
});
