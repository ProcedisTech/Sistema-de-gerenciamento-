import { describe, it, expect } from "vitest";
import fs from "node:fs";
import process from "node:process";
import { normalizeDisponibilidade } from "./normalizeDisponibilidade.js";

/**
 * Rede de seguranca (caixa-preta) do normalizeDisponibilidade: entradas fixas e a saida
 * exata do original. Gerar de novo: REDE_GERAR=1 (grava o JSON em REDE_SAIDA).
 */
const EXPECTED = /*__SAIDAS__*/ {
  "padrao|nulo": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|indef": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|vazio": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|texto": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|numero": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|zero": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|verdadeiro": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|falso": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|lista_vazia": [],
  "padrao|lista_mista": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "padrao|lista_espacos": [],
  "padrao|lista_ativo_truthy": [
    { horaInicio: "a", horaFim: "b", ativo: 0 },
    { horaInicio: "a", horaFim: "b", ativo: null },
  ],
  "padrao|lista_sem_dia": [{ horaInicio: "08:00", horaFim: "09:00" }],
  "padrao|hora_numero": [],
  "padrao|seguir_true_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "padrao|seguir_true_grade_vazia": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|seguir_true_sem_grade": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|seguir_true_tudo_vazio": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|seguir_false_turno": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "padrao|seguir_false_sem_turno_valido": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "padrao|seguir_false_sem_nada": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|seguir_false_grade_invalida": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|sem_flag_turnos_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "padrao|sem_flag_grade_vazia": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|sem_flag_grade_invalida": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "padrao|sem_flag_so_turnos": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|flag_texto": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "padrao|flag_nula": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "padrao|turnos_nao_lista": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "padrao|turnos_nulo": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|grade_objeto": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|so_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "padrao|extra": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|data": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "padrao|funcao": [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
    { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  ],
  "vazia|nulo": [],
  "vazia|indef": [],
  "vazia|vazio": [],
  "vazia|texto": [],
  "vazia|numero": [],
  "vazia|zero": [],
  "vazia|verdadeiro": [],
  "vazia|falso": [],
  "vazia|lista_vazia": [],
  "vazia|lista_mista": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "vazia|lista_espacos": [],
  "vazia|lista_ativo_truthy": [
    { horaInicio: "a", horaFim: "b", ativo: 0 },
    { horaInicio: "a", horaFim: "b", ativo: null },
  ],
  "vazia|lista_sem_dia": [{ horaInicio: "08:00", horaFim: "09:00" }],
  "vazia|hora_numero": [],
  "vazia|seguir_true_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "vazia|seguir_true_grade_vazia": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "vazia|seguir_true_sem_grade": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "vazia|seguir_true_tudo_vazio": [],
  "vazia|seguir_false_turno": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "vazia|seguir_false_sem_turno_valido": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "vazia|seguir_false_sem_nada": [],
  "vazia|seguir_false_grade_invalida": [],
  "vazia|sem_flag_turnos_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "vazia|sem_flag_grade_vazia": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "vazia|sem_flag_grade_invalida": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "vazia|sem_flag_so_turnos": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "vazia|flag_texto": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "vazia|flag_nula": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "vazia|turnos_nao_lista": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "vazia|turnos_nulo": [],
  "vazia|grade_objeto": [],
  "vazia|so_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "vazia|extra": [],
  "vazia|data": [],
  "vazia|funcao": [],
  "nula|nulo": [],
  "nula|indef": [],
  "nula|vazio": [],
  "nula|texto": [],
  "nula|numero": [],
  "nula|zero": [],
  "nula|verdadeiro": [],
  "nula|falso": [],
  "nula|lista_vazia": [],
  "nula|lista_mista": [{ diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" }],
  "nula|lista_espacos": [],
  "nula|lista_ativo_truthy": [
    { horaInicio: "a", horaFim: "b", ativo: 0 },
    { horaInicio: "a", horaFim: "b", ativo: null },
  ],
  "nula|lista_sem_dia": [{ horaInicio: "08:00", horaFim: "09:00" }],
  "nula|hora_numero": [],
  "nula|seguir_true_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "nula|seguir_true_grade_vazia": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "nula|seguir_true_sem_grade": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "nula|seguir_true_tudo_vazio": [],
  "nula|seguir_false_turno": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "nula|seguir_false_sem_turno_valido": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "nula|seguir_false_sem_nada": [],
  "nula|seguir_false_grade_invalida": [],
  "nula|sem_flag_turnos_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "nula|sem_flag_grade_vazia": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "nula|sem_flag_grade_invalida": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "nula|sem_flag_so_turnos": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "nula|flag_texto": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "nula|flag_nula": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "nula|turnos_nao_lista": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "nula|turnos_nulo": [],
  "nula|grade_objeto": [],
  "nula|so_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "nula|extra": [],
  "nula|data": [],
  "nula|funcao": [],
  "texto|nulo": [],
  "texto|indef": [],
  "texto|vazio": [],
  "texto|texto": [],
  "texto|numero": [],
  "texto|zero": [],
  "texto|verdadeiro": [],
  "texto|falso": [],
  "texto|lista_vazia": [],
  "texto|lista_mista": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "texto|lista_espacos": [],
  "texto|lista_ativo_truthy": [
    { horaInicio: "a", horaFim: "b", ativo: 0 },
    { horaInicio: "a", horaFim: "b", ativo: null },
  ],
  "texto|lista_sem_dia": [{ horaInicio: "08:00", horaFim: "09:00" }],
  "texto|hora_numero": [],
  "texto|seguir_true_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "texto|seguir_true_grade_vazia": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "texto|seguir_true_sem_grade": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "texto|seguir_true_tudo_vazio": [],
  "texto|seguir_false_turno": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "texto|seguir_false_sem_turno_valido": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "texto|seguir_false_sem_nada": [],
  "texto|seguir_false_grade_invalida": [],
  "texto|sem_flag_turnos_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "texto|sem_flag_grade_vazia": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "texto|sem_flag_grade_invalida": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "texto|sem_flag_so_turnos": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "texto|flag_texto": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "texto|flag_nula": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "texto|turnos_nao_lista": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "texto|turnos_nulo": [],
  "texto|grade_objeto": [],
  "texto|so_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "texto|extra": [],
  "texto|data": [],
  "texto|funcao": [],
  "objeto|nulo": [],
  "objeto|indef": [],
  "objeto|vazio": [],
  "objeto|texto": [],
  "objeto|numero": [],
  "objeto|zero": [],
  "objeto|verdadeiro": [],
  "objeto|falso": [],
  "objeto|lista_vazia": [],
  "objeto|lista_mista": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "objeto|lista_espacos": [],
  "objeto|lista_ativo_truthy": [
    { horaInicio: "a", horaFim: "b", ativo: 0 },
    { horaInicio: "a", horaFim: "b", ativo: null },
  ],
  "objeto|lista_sem_dia": [{ horaInicio: "08:00", horaFim: "09:00" }],
  "objeto|hora_numero": [],
  "objeto|seguir_true_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "objeto|seguir_true_grade_vazia": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "objeto|seguir_true_sem_grade": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "objeto|seguir_true_tudo_vazio": [],
  "objeto|seguir_false_turno": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "objeto|seguir_false_sem_turno_valido": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "objeto|seguir_false_sem_nada": [],
  "objeto|seguir_false_grade_invalida": [],
  "objeto|sem_flag_turnos_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "objeto|sem_flag_grade_vazia": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "objeto|sem_flag_grade_invalida": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "objeto|sem_flag_so_turnos": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "objeto|flag_texto": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "objeto|flag_nula": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "objeto|turnos_nao_lista": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "objeto|turnos_nulo": [],
  "objeto|grade_objeto": [],
  "objeto|so_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "objeto|extra": [],
  "objeto|data": [],
  "objeto|funcao": [],
  "so_validos|nulo": [{ diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" }],
  "so_validos|indef": [{ diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" }],
  "so_validos|vazio": [{ diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" }],
  "so_validos|texto": [{ diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" }],
  "so_validos|numero": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "so_validos|zero": [{ diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" }],
  "so_validos|verdadeiro": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "so_validos|falso": [{ diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" }],
  "so_validos|lista_vazia": [],
  "so_validos|lista_mista": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "so_validos|lista_espacos": [],
  "so_validos|lista_ativo_truthy": [
    { horaInicio: "a", horaFim: "b", ativo: 0 },
    { horaInicio: "a", horaFim: "b", ativo: null },
  ],
  "so_validos|lista_sem_dia": [{ horaInicio: "08:00", horaFim: "09:00" }],
  "so_validos|hora_numero": [],
  "so_validos|seguir_true_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "so_validos|seguir_true_grade_vazia": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "so_validos|seguir_true_sem_grade": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "so_validos|seguir_true_tudo_vazio": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "so_validos|seguir_false_turno": [
    { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
  ],
  "so_validos|seguir_false_sem_turno_valido": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "so_validos|seguir_false_sem_nada": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "so_validos|seguir_false_grade_invalida": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "so_validos|sem_flag_turnos_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "so_validos|sem_flag_grade_vazia": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "so_validos|sem_flag_grade_invalida": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "so_validos|sem_flag_so_turnos": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "so_validos|flag_texto": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "so_validos|flag_nula": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "so_validos|turnos_nao_lista": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "so_validos|turnos_nulo": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "so_validos|grade_objeto": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "so_validos|so_grade": [
    { diaSemana: 7, horaInicio: "07:00", horaFim: "11:00", ativo: true },
  ],
  "so_validos|extra": [{ diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" }],
  "so_validos|data": [{ diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" }],
  "so_validos|funcao": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "sem-segundo-arg|indef": [],
  "sem-segundo-arg|lista": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "sem-segundo-arg|envelope": [
    { diaSemana: 2, horaInicio: "10:00", horaFim: "12:00" },
  ],
  "segundo-arg-undefined": [],
  aridade: 1,
  "ident|item": true,
  "ident|lista-nova": true,
  "ident|env-item": true,
  pura: true,
};

const t = (d, i, f, ativo) => {
  const o = { diaSemana: d, horaInicio: i, horaFim: f };
  if (ativo !== undefined) o.ativo = ativo;
  return o;
};
const CLINICA = [
  t(1, "08:00", "18:00", true),
  t(2, "08:00", "18:00"),
  t(3, "08:00", "18:00", false),
  t(4, "", "18:00", true),
  t(5, "08:00", "   ", true),
  t(6, "08:00", null),
  null,
  "texto",
  42,
];
const TURNOS = [
  t(3, "09:00", "13:00", true),
  t(4, "14:00", "17:00", false),
  t(5, "14:00", "", true),
  null,
];
const GRADE = [t(7, "07:00", "11:00", true), t(1, "", "", true)];
const VALIDO = t(2, "10:00", "12:00");

const ENTRADAS = {
  nulo: null,
  indef: undefined,
  vazio: {},
  texto: "lixo",
  numero: 42,
  zero: 0,
  verdadeiro: true,
  falso: false,
  lista_vazia: [],
  lista_mista: [
    VALIDO,
    t(1, "08:00", "12:00", false),
    t(3, "08:00"),
    null,
    undefined,
    "x",
    1,
  ],
  lista_espacos: [t(1, " ", "12:00"), t(2, "08:00", "\t")],
  lista_ativo_truthy: [
    { horaInicio: "a", horaFim: "b", ativo: 0 },
    { horaInicio: "a", horaFim: "b", ativo: null },
  ],
  lista_sem_dia: [{ horaInicio: "08:00", horaFim: "09:00" }],
  hora_numero: [{ horaInicio: 8, horaFim: 9 }],
  seguir_true_grade: {
    seguirHorarioClinica: true,
    turnos: TURNOS,
    gradeClinica: GRADE,
  },
  seguir_true_grade_vazia: {
    seguirHorarioClinica: true,
    turnos: TURNOS,
    gradeClinica: [],
  },
  seguir_true_sem_grade: { seguirHorarioClinica: true, turnos: TURNOS },
  seguir_true_tudo_vazio: {
    seguirHorarioClinica: true,
    turnos: [],
    gradeClinica: [],
  },
  seguir_false_turno: {
    seguirHorarioClinica: false,
    turnos: TURNOS,
    gradeClinica: GRADE,
  },
  seguir_false_sem_turno_valido: {
    seguirHorarioClinica: false,
    turnos: [t(1, "", "")],
    gradeClinica: GRADE,
  },
  seguir_false_sem_nada: {
    seguirHorarioClinica: false,
    turnos: [],
    gradeClinica: [],
  },
  seguir_false_grade_invalida: {
    seguirHorarioClinica: false,
    turnos: [],
    gradeClinica: [t(1, "", "")],
  },
  sem_flag_turnos_grade: { turnos: TURNOS, gradeClinica: GRADE },
  sem_flag_grade_vazia: { turnos: TURNOS, gradeClinica: [] },
  sem_flag_grade_invalida: {
    turnos: [VALIDO],
    gradeClinica: [t(1, "", "12:00", true)],
  },
  sem_flag_so_turnos: { turnos: [VALIDO] },
  flag_texto: {
    seguirHorarioClinica: "false",
    turnos: [VALIDO],
    gradeClinica: GRADE,
  },
  flag_nula: {
    seguirHorarioClinica: null,
    turnos: [VALIDO],
    gradeClinica: GRADE,
  },
  turnos_nao_lista: {
    seguirHorarioClinica: false,
    turnos: "x",
    gradeClinica: GRADE,
  },
  turnos_nulo: { turnos: null, gradeClinica: null },
  grade_objeto: { gradeClinica: { 0: VALIDO, length: 1 } },
  so_grade: { gradeClinica: GRADE },
  extra: { foo: 1 },
  // objetos especiais que sao "object" para typeof
  data: new Date(0),
  funcao: () => 1,
};
const CLINICAS = {
  padrao: CLINICA,
  vazia: [],
  nula: null,
  texto: "x",
  objeto: { 0: VALIDO },
  so_validos: [VALIDO],
};

const ser = (v) =>
  JSON.parse(JSON.stringify(v, (k, x) => (x === undefined ? "__undef__" : x)));

function calcular() {
  const out = {};
  for (const [kc, clin] of Object.entries(CLINICAS)) {
    for (const [ke, ent] of Object.entries(ENTRADAS)) {
      out[`${kc}|${ke}`] = ser(normalizeDisponibilidade(ent, clin));
    }
  }
  out["sem-segundo-arg|indef"] = ser(normalizeDisponibilidade(undefined));
  out["sem-segundo-arg|lista"] = ser(normalizeDisponibilidade([VALIDO]));
  out["sem-segundo-arg|envelope"] = ser(
    normalizeDisponibilidade({ turnos: [VALIDO] }),
  );
  out["segundo-arg-undefined"] = ser(normalizeDisponibilidade(null, undefined));
  out["aridade"] = normalizeDisponibilidade.length;
  // identidade: itens aceitos sao as mesmas referencias; a lista de saida e nova
  const lista = [VALIDO];
  const r = normalizeDisponibilidade(lista, []);
  out["ident|item"] = r[0] === VALIDO;
  out["ident|lista-nova"] = r !== lista;
  const env = { turnos: [VALIDO] };
  const r2 = normalizeDisponibilidade(env, []);
  out["ident|env-item"] = r2[0] === VALIDO;
  // nao altera a entrada
  const copia = JSON.stringify(ENTRADAS.seguir_false_turno);
  normalizeDisponibilidade(ENTRADAS.seguir_false_turno, CLINICA);
  out["pura"] = JSON.stringify(ENTRADAS.seguir_false_turno) === copia;
  return out;
}

const SAIDAS = calcular();

describe("normalizeDisponibilidade (rede do original)", () => {
  it("grava as saidas quando pedido", () => {
    if (process.env.REDE_GERAR)
      fs.writeFileSync(process.env.REDE_SAIDA, JSON.stringify(SAIDAS, null, 2));
    expect(true).toBe(true);
  });
  it("mesmas chaves de cenario", () => {
    if (process.env.REDE_GERAR) return;
    expect(Object.keys(SAIDAS).sort()).toEqual(Object.keys(EXPECTED).sort());
  });
  for (const chave of Object.keys(EXPECTED)) {
    it(chave, () => {
      expect(SAIDAS[chave]).toEqual(EXPECTED[chave]);
    });
  }
});
