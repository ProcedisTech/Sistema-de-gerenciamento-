import { describe, it, expect } from 'vitest';
import { PERMISSOES } from './permissoes.js';
import { isPermissaoValida } from './permissoes.js';

// Lista positiva: os 63 códigos ativos de V181__catalogo_60_permissoes_canonicas.sql:133-221.
const CODIGOS_ATIVOS = new Set([
  'AGENDA_VER',
  'AGENDA_MULTI_VER',
  'AGENDA_PROPRIA_VER',
  'AGENDA_CRIAR',
  'AGENDA_EDITAR',
  'AGENDA_TROCAR_PROFISSIONAL',
  'AGENDA_EXCLUIR',
  'AGENDA_BLOQUEIO_GERENCIAR',
  'AGENDA_FORA_DISP_ENCAIXAR',
  'AGENDA_APARECER',
  'PACIENTE_VER',
  'PACIENTE_CRIAR',
  'PACIENTE_EDITAR',
  'PACIENTE_INATIVAR',
  'PRONTUARIO_VER',
  'PRONTUARIO_EDITAR',
  'PACIENTE_GALERIA_VER',
  'PACIENTE_ORCAMENTO_VER',
  'PACIENTE_ORCAMENTO_EDITAR',
  'PDF_EXPORTAR',
  'DOC_MODELO_VER',
  'DOC_MODELO_EDITAR',
  'TERMO_MODELO_EXCLUIR',
  'ATENDIMENTO_TERMOS_VER',
  'ATENDIMENTO_TERMO_COLETAR',
  'PACIENTE_DOCUMENTO_VER',
  'ANAMNESE_MODELO_VER',
  'ANAMNESE_MODELO_CRIAR',
  'ANAMNESE_MODELO_EDITAR',
  'ANAMNESE_MODELO_EXCLUIR',
  'ATENDIMENTO_ANAMNESE_VER',
  'ATENDIMENTO_ANAMNESE_PREENCHER',
  'PACIENTE_ANAMNESE_VER',
  'ATENDIMENTO_REALIZAR',
  'ATENDIMENTO_AVALIACAO_VER',
  'ATENDIMENTO_AVALIACAO_GERENCIAR',
  'ATENDIMENTO_PLANEJAMENTO_VER',
  'ATENDIMENTO_PLANEJAMENTO_GERENCIAR',
  'ATENDIMENTO_PROCEDIMENTO_VER',
  'ATENDIMENTO_PROCEDIMENTO_EXECUTAR',
  'ATENDIMENTO_RETORNO_VER',
  'ATENDIMENTO_RETORNO_GERENCIAR',
  'CLINICA_CATALOGO_VER',
  'CLINICA_CATALOGO_CRIAR',
  'CLINICA_CATALOGO_EDITAR',
  'CLINICA_CATALOGO_EXCLUIR',
  'CLINICA_DADOS_VER',
  'CLINICA_DADOS_EDITAR',
  'CLINICA_HORARIOS_VER',
  'CLINICA_HORARIOS_EDITAR',
  'CLINICA_PRECOS_VER',
  'CLINICA_PRECOS_EDITAR',
  'ACESSO_CONFIGURACOES_VER',
  'ACESSO_COLABORADORES_CRIAR',
  'ACESSO_COLABORADORES_EDITAR',
  'ACESSO_COLABORADORES_INATIVAR',
  'ACESSO_PERFIL_CRIAR',
  'ACESSO_PERFIL_EDITAR',
  'ACESSO_PERFIL_EXCLUIR',
  'ACESSO_PERMISSOES_ATRIBUIR',
  'NOTIFICACAO_VER',
  'MSG_TEMPLATE_GERENCIAR',
  'AUDITORIA_VER',
]);

describe('permissoes.js - protecao contra codigo inativo ou ausente', () => {
  it('a lista positiva tem 63 codigos', () => {
    expect(CODIGOS_ATIVOS.size).toBe(63);
  });

  it('todo valor de PERMISSOES e um codigo ativo da V181', () => {
    const fora = Object.entries(PERMISSOES)
      .filter(([, valor]) => !CODIGOS_ATIVOS.has(valor))
      .map(([nome, valor]) => `${nome} -> ${valor}`);
    expect(fora).toEqual([]);
  });
});

// Contagens saem do conjunto atual (D9): nenhum número fixo além do que a lista positiva já declara.
describe('permissoes.js - canônicos e apelidos calculados', () => {
  const canonicos = Object.entries(PERMISSOES).filter(([nome, valor]) => nome === valor).map(([nome]) => nome);
  const apelidos = Object.entries(PERMISSOES).filter(([nome, valor]) => nome !== valor);

  it('os códigos canônicos (chave igual ao valor) são exatamente a lista positiva', () => {
    expect([...canonicos].sort()).toEqual([...CODIGOS_ATIVOS].sort());
    expect(canonicos.length).toBe(CODIGOS_ATIVOS.size);
  });

  it('todo apelido aponta para um canônico e nunca é ele mesmo um valor', () => {
    expect(apelidos.length).toBe(Object.keys(PERMISSOES).length - CODIGOS_ATIVOS.size);
    for (const [nome, valor] of apelidos) {
      expect(CODIGOS_ATIVOS.has(valor), nome).toBe(true);
      expect(CODIGOS_ATIVOS.has(nome), nome).toBe(false);
    }
  });

  it('os valores distintos de PERMISSOES são os canônicos, sem sobra nem falta', () => {
    expect(new Set(Object.values(PERMISSOES))).toEqual(CODIGOS_ATIVOS);
  });

  it('isPermissaoValida aceita os canônicos e recusa apelido, texto solto e vazio', () => {
    for (const codigo of CODIGOS_ATIVOS) expect(isPermissaoValida(codigo), codigo).toBe(true);
    for (const [nome] of apelidos) expect(isPermissaoValida(nome), nome).toBe(false);
    for (const x of ['', 'XYZ', undefined, null]) expect(isPermissaoValida(x)).toBe(false);
  });
});
