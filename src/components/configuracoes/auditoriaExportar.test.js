import { describe, expect, it, vi } from "vitest";
import { buscarTodas, montarCsv } from "./auditoriaExportar";

describe("auditoriaExportar", () => {
  it("buscarTodas pede página a página até acabar, aplica o filtro da tela e para no período", async () => {
    const dados = Array.from({ length: 250 }, (_, i) => ({ id: i }));
    const listar = vi.fn(async ({ page, size }) => ({
      content: dados.slice(page * size, (page + 1) * size),
      totalElements: dados.length,
      totalPages: 3,
    }));
    const r = await buscarTodas(listar, { suspeito: true }, { manter: (x) => x.id % 2 === 0 });
    expect(listar).toHaveBeenCalledTimes(3);
    expect(listar.mock.calls[0][0]).toEqual({ suspeito: true, page: 0, size: 100 });
    expect(r.linhas).toHaveLength(125);
    const corte = await buscarTodas(listar, {}, { parar: (x) => x.id >= 120 });
    expect(corte.linhas).toHaveLength(120);
  });

  it("CSV com ; e BOM, aspas quando precisa", () => {
    const csv = montarCsv(
      [
        {
          criadoEm: "2026-12-05T13:00:00Z",
          nomeUsuario: "Ana",
          acao: "CANCELAR_AGENDA",
          descricao: 'Motivo; "falta"',
          suspeito: true,
        },
      ],
      "America/Sao_Paulo",
    );
    expect(csv.startsWith("﻿Data e hora;Pessoa")).toBe(true);
    expect(csv).toContain("Cancelou agenda;Excluiu ou cancelou;Agenda");
    expect(csv).toContain('"Motivo; ""falta"""');
  });
});
