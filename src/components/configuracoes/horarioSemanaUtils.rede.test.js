import { describe, expect, it } from "vitest";
import * as u from "./horarioSemanaUtils.js";

// Rede caixa-preta: entradas e saidas gravadas rodando o original.
const sobre = (l) => [...u.encontrarSobrepostos(l)].sort();
const fns = { ...u, sobre };
const casos = {
  hhmm: [
    [null, ""],
    [undefined, ""],
    ["", ""],
    [" ", " "],
    ["8:00", "8:00"],
    ["08:00:30", "08:00"],
    [830, "830"],
    ["abc123456", "abc12"],
  ],
  timeToMinutes: [
    [null, 0],
    ["", 0],
    ["08:30", 510],
    ["8:5", 485],
    ["x:y", 0],
    ["10", 0],
    [":30", 30],
    ["01:02:03", 62],
    [" 7:15", 435],
  ],
  minutesToTime: [
    [0, "00:00"],
    [59, "00:59"],
    [60, "01:00"],
    [1439, "23:59"],
    [1440, "23:59"],
    [-5, "00:00"],
    [90.9, "01:30"],
    ["125", "02:05"],
    [null, "00:00"],
    [null, "00:00"],
    [undefined, "00:00"],
    ["x", "00:00"],
  ],
  sobre: [
    [null, []],
    [[], []],
    [[{ horaInicio: "08:00", horaFim: "09:00" }], []],
    [
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "11:00", horaFim: "13:00" },
      ],
      [0, 1],
    ],
    [
      [
        { horaInicio: "13:00", horaFim: "14:00" },
        { horaInicio: "08:00", horaFim: "12:00" },
      ],
      [],
    ],
    [
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "12:00", horaFim: "13:00" },
      ],
      [],
    ],
    [
      [
        { horaInicio: "13:00", horaFim: "15:00" },
        { horaInicio: "08:00", horaFim: "14:00" },
        { horaInicio: "16:00", horaFim: "17:00" },
      ],
      [0, 1],
    ],
    [
      [
        { horaInicio: "08:00:00", horaFim: "12:00:00" },
        { horaInicio: "11:59", horaFim: "13:00" },
      ],
      [0, 1],
    ],
  ],
  adicionarTurnoInteligente: [
    [undefined, [{ horaInicio: "08:00", horaFim: "18:00" }]],
    [null, [{ horaInicio: "08:00", horaFim: "18:00" }]],
    [[], [{ horaInicio: "08:00", horaFim: "18:00" }]],
    [
      [{ horaInicio: "08:00", horaFim: "18:00" }],
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "13:00", horaFim: "18:00" },
      ],
    ],
    [
      [{ horaInicio: "08:00", horaFim: "12:00" }],
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "13:00", horaFim: "18:00" },
      ],
    ],
    [
      [{ horaInicio: "08:00", horaFim: "13:00" }],
      [
        { horaInicio: "08:00", horaFim: "11:00" },
        { horaInicio: "12:00", horaFim: "13:00" },
      ],
    ],
    [
      [{ horaInicio: "09:00", horaFim: "14:00" }],
      [
        { horaInicio: "09:00", horaFim: "12:00" },
        { horaInicio: "13:00", horaFim: "14:00" },
      ],
    ],
    [
      [{ horaInicio: "08:00", horaFim: "10:00" }],
      [
        { horaInicio: "08:00", horaFim: "10:00" },
        { horaInicio: "11:00", horaFim: "16:00" },
      ],
    ],
    [
      [{ horaInicio: "00:00", horaFim: "23:59" }],
      [
        { horaInicio: "00:00", horaFim: "12:00" },
        { horaInicio: "13:00", horaFim: "23:59" },
      ],
    ],
    [
      [{ horaInicio: "10:00", horaFim: "23:00" }],
      [
        { horaInicio: "10:00", horaFim: "14:00" },
        { horaInicio: "15:00", horaFim: "23:00" },
      ],
    ],
    [
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "13:00", horaFim: "17:59" },
      ],
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "13:00", horaFim: "17:59" },
        { horaInicio: "18:59", horaFim: "21:59" },
      ],
    ],
    [
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "13:00", horaFim: "22:00" },
      ],
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "13:00", horaFim: "22:00" },
        { horaInicio: "22:30", horaFim: "23:00" },
      ],
    ],
    [
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "13:00", horaFim: "23:00" },
      ],
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "13:00", horaFim: "17:30" },
        { horaInicio: "18:30", horaFim: "23:00" },
      ],
    ],
    [
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "13:00", horaFim: "23:30" },
      ],
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "13:00", horaFim: "17:45" },
        { horaInicio: "18:45", horaFim: "23:30" },
      ],
    ],
    [
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "13:00", horaFim: "17:00" },
        { horaInicio: "18:00", horaFim: "21:00" },
      ],
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "13:00", horaFim: "17:00" },
        { horaInicio: "18:00", horaFim: "21:00" },
        { horaInicio: "21:30", horaFim: "23:00" },
      ],
    ],
    [
      [{ horaInicio: "22:00", horaFim: "23:00" }],
      [{ horaInicio: "22:00", horaFim: "23:00" }],
    ],
    [
      [{ horaInicio: "08:00", horaFim: "09:02" }],
      [
        { horaInicio: "08:00", horaFim: "09:02" },
        { horaInicio: "10:02", horaFim: "15:02" },
      ],
    ],
    [
      [{ horaInicio: "08:00", horaFim: "09:01" }],
      [
        { horaInicio: "08:00", horaFim: "09:01" },
        { horaInicio: "10:01", horaFim: "15:01" },
      ],
    ],
    [
      [
        { horaInicio: "08:00", horaFim: "23:00" },
        { horaInicio: "23:30", horaFim: "23:59" },
      ],
      [
        { horaInicio: "08:00", horaFim: "15:00" },
        { horaInicio: "16:00", horaFim: "23:00" },
        { horaInicio: "23:30", horaFim: "23:59" },
      ],
    ],
    [
      [{ horaInicio: "08:00", horaFim: "20:00" }],
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "13:00", horaFim: "20:00" },
      ],
    ],
    [
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "12:30", horaFim: "13:00" },
      ],
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "12:30", horaFim: "13:00" },
        { horaInicio: "14:00", horaFim: "17:00" },
      ],
    ],
    [
      [
        { horaInicio: "08:00", horaFim: "20:00" },
        { horaInicio: "21:00", horaFim: "23:30" },
      ],
      [
        { horaInicio: "08:00", horaFim: "13:30" },
        { horaInicio: "14:30", horaFim: "20:00" },
        { horaInicio: "21:00", horaFim: "23:30" },
      ],
    ],
  ],
  dispToDiasConfig: [
    [
      [{ diaSemana: 1, horaInicio: "09:00:00", horaFim: "12:00" }],
      [
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: true, turnos: [{ horaInicio: "09:00", horaFim: "12:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
      ],
    ],
    [
      { turnos: [{ diaSemana: 2, horaInicio: "", horaFim: null }] },
      [
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: true, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
      ],
    ],
    [
      [
        { diaSemana: 0, ativo: false, horaInicio: "09:00", horaFim: "10:00" },
        { diaSemana: 7, horaInicio: "09:00", horaFim: "10:00" },
        { diaSemana: -1 },
        { diaSemana: "3", horaInicio: "10:00", horaFim: "11:00" },
        { diaSemana: 3.5 },
        null,
        { diaSemana: 3, horaInicio: "07:00", horaFim: "08:00" },
      ],
      [
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        {
          ativo: true,
          turnos: [
            { horaInicio: "10:00", horaFim: "11:00" },
            { horaInicio: "07:00", horaFim: "08:00" },
          ],
        },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
      ],
    ],
    [
      null,
      [
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
      ],
    ],
    [
      {},
      [
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
      ],
    ],
    [
      "x",
      [
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "18:00" }] },
      ],
    ],
  ],
  diasConfigToDisp: [
    [null, []],
    [undefined, []],
    [[], []],
    [
      [
        null,
        { ativo: false, turnos: [{ horaInicio: "08:00", horaFim: "09:00" }] },
        {
          ativo: true,
          turnos: [
            { horaInicio: "08:00", horaFim: "09:00" },
            null,
            { horaInicio: "", horaFim: "10:00" },
            { horaInicio: "10:00", horaFim: "" },
            { horaInicio: "13:00", horaFim: "14:00" },
          ],
        },
        { ativo: true },
        { ativo: true, turnos: [{ horaInicio: "07:00", horaFim: "08:00" }] },
      ],
      [
        {
          id: null,
          diaSemana: 2,
          horaInicio: "08:00",
          horaFim: "09:00",
          ativo: true,
        },
        {
          id: null,
          diaSemana: 2,
          horaInicio: "13:00",
          horaFim: "14:00",
          ativo: true,
        },
        {
          id: null,
          diaSemana: 4,
          horaInicio: "07:00",
          horaFim: "08:00",
          ativo: true,
        },
      ],
    ],
  ],
  fundirJanelasMinutos: [
    [null, []],
    [undefined, []],
    [[], []],
    [[{ horaInicio: "08:00", horaFim: "12:00" }], [{ ini: 480, fim: 720 }]],
    [
      [
        { horaInicio: "13:00", horaFim: "18:00" },
        { horaInicio: "08:00", horaFim: "12:00" },
      ],
      [
        { ini: 480, fim: 720 },
        { ini: 780, fim: 1080 },
      ],
    ],
    [
      [
        { horaInicio: "08:00", horaFim: "18:00" },
        { horaInicio: "09:00", horaFim: "10:00" },
      ],
      [{ ini: 480, fim: 1080 }],
    ],
    [
      [
        { horaInicio: "08:00", horaFim: "12:00" },
        { horaInicio: "11:00", horaFim: "15:00" },
        { horaInicio: "15:00", horaFim: "16:00" },
        { horaInicio: "17:00", horaFim: "18:00" },
      ],
      [
        { ini: 480, fim: 960 },
        { ini: 1020, fim: 1080 },
      ],
    ],
    [
      [
        { horaInicio: "12:00", horaFim: "08:00" },
        { horaInicio: "10:00", horaFim: "10:00" },
        { horaInicio: "09:00", horaFim: "10:00" },
      ],
      [{ ini: 540, fim: 600 }],
    ],
    [
      [
        { horaInicio: "", horaFim: "10:00" },
        { horaInicio: "08:00", horaFim: "" },
      ],
      [{ ini: 0, fim: 600 }],
    ],
    [
      [
        { horaInicio: "09:00:00", horaFim: "10:00:00" },
        { horaInicio: "10:00", horaFim: "11:30" },
      ],
      [{ ini: 540, fim: 690 }],
    ],
  ],
};

describe("rede: horarioSemanaUtils", () => {
  it("exporta as mesmas funcoes", () => {
    expect(Object.keys(u).sort()).toEqual([
      "adicionarTurnoInteligente",
      "diasConfigToDisp",
      "dispToDiasConfig",
      "encontrarSobrepostos",
      "fundirJanelasMinutos",
      "hhmm",
      "minutesToTime",
      "timeToMinutes",
    ]);
  });
  for (const [nome, lista] of Object.entries(casos)) {
    it(`${nome}: ${lista.length} entradas variadas e de borda`, () => {
      for (const [entrada, saida] of lista) {
        expect(fns[nome](entrada)).toEqual(saida);
      }
    });
  }
  it("adicionarTurnoInteligente nao altera a lista recebida", () => {
    const l = [{ horaInicio: "08:00", horaFim: "18:00" }];
    u.adicionarTurnoInteligente(l);
    expect(l).toEqual([{ horaInicio: "08:00", horaFim: "18:00" }]);
  });
});
