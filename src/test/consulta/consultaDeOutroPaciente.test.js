import { describe, expect, it } from 'vitest';
import { ehConsultaDeOutroPaciente } from '../../components/consulta/consultaDeOutroPaciente.js';

describe('ehConsultaDeOutroPaciente', () => {
  it('é verdadeiro só quando há consulta e o paciente da tela é outro', () => {
    expect(ehConsultaDeOutroPaciente({ pacienteId: 'A' }, { id: 'B' })).toBe(true);
    expect(ehConsultaDeOutroPaciente({ pacienteId: 'A' }, { id: 'A' })).toBe(false);
    expect(ehConsultaDeOutroPaciente({ pacienteId: 7 }, { id: '7' })).toBe(false);
    expect(ehConsultaDeOutroPaciente(null, { id: 'B' })).toBe(false);
    expect(ehConsultaDeOutroPaciente({ pacienteId: 'A' }, null)).toBe(false);
    expect(ehConsultaDeOutroPaciente({ pacienteId: 'A' }, {})).toBe(false);
  });
});
