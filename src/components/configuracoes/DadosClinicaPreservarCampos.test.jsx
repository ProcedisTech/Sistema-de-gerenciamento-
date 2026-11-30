import { describe, expect, it } from "vitest";

// Regras de mesclagem dos dados da clínica, isoladas do painel.
const trocarNomeELogo = (atual, novo) => ({
  ...atual,
  ...(novo.nome != null && { nome: novo.nome }),
  ...(novo.logoUrl != null && { logoUrl: novo.logoUrl }),
});

const enderecoEmLinha = ({
  enderecoLogradouro,
  enderecoNumero,
  enderecoCidade,
  enderecoEstado,
}) =>
  `${enderecoLogradouro}, ${enderecoNumero} - ${enderecoCidade}/${enderecoEstado}`;

const aplicarResposta = (atual, resp) => ({
  ...atual,
  nome: resp.nome ?? atual.nome,
  logoUrl: resp.logoUrl ?? atual.logoUrl,
  endereco: enderecoEmLinha(resp),
  telefone: resp.telefone ?? atual.telefone,
  cnpj: resp.cnpj ?? atual.cnpj,
  slug: resp.slug ?? atual.slug,
  anamnesePadraoId: resp.anamnesePadraoId ?? atual.anamnesePadraoId,
});

const clinicaSalva = () => ({
  nome: "Clínica Velha",
  logoUrl: "velha.png",
  endereco: "Av. Central, 10 - Goiânia/GO",
  telefone: "6232221111",
  cnpj: "11222333000181",
  slug: "clinica-velha",
  anamnesePadraoId: "ficha-9",
});

describe("dados da clínica: mesclar não apaga os demais campos", () => {
  it("a troca imediata altera apenas nome e logo", () => {
    const salva = clinicaSalva();
    const resultado = trocarNomeELogo(salva, {
      nome: "Clínica Sol",
      logoUrl: "sol.png",
    });
    expect(resultado).toEqual({
      ...salva,
      nome: "Clínica Sol",
      logoUrl: "sol.png",
    });
  });

  it("a troca imediata ignora valores nulos", () => {
    const salva = clinicaSalva();
    expect(trocarNomeELogo(salva, { nome: null, logoUrl: undefined })).toEqual(
      salva,
    );
  });

  it("a resposta do servidor monta o endereço em uma linha e mantém o que não veio", () => {
    const salva = clinicaSalva();
    const resultado = aplicarResposta(salva, {
      nome: "Clínica Sol",
      enderecoLogradouro: "Rua das Palmeiras",
      enderecoNumero: "42",
      enderecoCidade: "Curitiba",
      enderecoEstado: "PR",
      slug: "clinica-sol",
    });
    expect(resultado).toEqual({
      nome: "Clínica Sol",
      logoUrl: "velha.png",
      endereco: "Rua das Palmeiras, 42 - Curitiba/PR",
      telefone: "6232221111",
      cnpj: "11222333000181",
      slug: "clinica-sol",
      anamnesePadraoId: "ficha-9",
    });
  });
});
