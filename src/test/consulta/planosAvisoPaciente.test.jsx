/**
 * PlanosTab (consulta) real, `api.js` real e backend falso (mesmo arranjo de `planosDuasAbas`).
 * 1. Aviso PACIENTE.* / "recarregar" não descarta o item do rascunho ainda sem id real, nem o duplica com Salvar em voo.
 * 2. GET /termos/resolucao do plano leva o id do item do plano, alinhado por posição com os catálogos.
 * 3. Ordem: a lista do aviso PACIENTE.* pedida antes de uma releitura mais nova e respondida depois não a sobrescreve.
 *
 * Item "ainda não salvo": a tela não cria item local hoje, então ele entra como no `planosDuasAbas`: id que não é
 * UUID vem na primeira leitura (entra no rascunho como item sem id real) e depois some do servidor.
 */
import React from 'react';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlanosTab } from '../../components/planos/PlanosTab.jsx';
import { MENSAGEM_ALTERADO_OUTRO_APARELHO } from '../../components/hooks/useAtendimentoServidor.js';
import { PERMISSOES } from '../../constants/permissoes.js';
import { setOrgId } from '../../services/api';
import { AVISO } from '../../services/avisos/tiposAviso.js';
import { criarAvisosFalsos } from '../avisosFalsos.jsx';
import { INSTANTE_FIXO } from '../fixtures/consultaFixtures.js';
import { criarServidorEncerrarFalso, ORG_ID } from '../encerrar/servidorEncerrarFalso.js';

const { toastFalso } = vi.hoisted(() => ({
  toastFalso: { toast: vi.fn(), success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn(), dismiss: vi.fn() },
}));

vi.mock('../../lib/supabaseClient.js', async () => (await import('../encerrar/servidorEncerrarFalso.js')).supabaseFalso());
vi.mock('../../contexts/useToast.js', () => ({ useToast: () => toastFalso }));
vi.mock('../../contexts/OrgContext', async (importOriginal) => {
  const real = await importOriginal();
  const { PERMISSOES: P } = await import('../../constants/permissoes.js');
  return {
    ...real,
    useOrg: () => ({
      ...real.useOrg(),
      orgId: '11111111-1111-4111-8111-111111111111',
      roleUserId: 'ru-1',
      papel: 'DONO',
      permissoes: Object.values(P),
      fusoHorario: 'America/Sao_Paulo',
      contextStatus: 'ready',
    }),
  };
});

const PACIENTE_ID = 'pac-1';
const PLANO_ID = 'b0000000-0000-4000-8000-000000000001';
const I1 = 'e0000000-0000-4000-8000-000000000001';
const I2 = 'e0000000-0000-4000-8000-000000000002';
const I3 = 'e0000000-0000-4000-8000-000000000003';
const CAT = (n) => `c1000000-0000-4000-8000-00000000000${n}`;
/** Os 5 primeiros viram chips "Rápidos"; os itens usam os de 6 em diante (o nome só aparece no cartão). */
const NOMES = {
  [CAT(1)]: 'Chip1',
  [CAT(2)]: 'Chip2',
  [CAT(3)]: 'Chip3',
  [CAT(4)]: 'Chip4',
  [CAT(5)]: 'Chip5',
  [CAT(6)]: 'Alfa',
  [CAT(7)]: 'Beta',
  [CAT(8)]: 'Gama',
  [CAT(9)]: 'Delta',
};
const CATALOGO = Object.entries(NOMES).map(([id, nomeProcedimento]) => ({
  id,
  nomeProcedimento,
  tipoCodigo: 'procedimento',
  duracaoEstimadaMinutos: 30,
}));

/** Forma do `PlanejamentoItemDetalheDTO` do back: o id do item vem em `planejamentoItemId`, sem campo `id`. */
const itemDto = (planejamentoItemId, cat) => ({
  planejamentoItemId,
  catalogoProcedimentoSaudeId: cat,
  catalogoNome: NOMES[cat] ?? 'Sem catálogo',
  dataPlanejada: null,
  statusItem: 'PLANEJADO',
  valorOrcado: 100,
});
/** Forma que o fake de escrita (PUT) entende: com `id`. */
const item = (id, cat) => ({ ...itemDto(id, cat), id, planejamentoItemId: undefined, planejamentoId: PLANO_ID });
const plano = (itens) => ({
  id: PLANO_ID,
  observacao: 'Obs inicial',
  statusCodigo: 'ativo',
  criadoEm: '2026-09-01T13:00:00.000Z',
  valorTotal: 200,
  itens,
});

let srv;
let estado;
let tela;

/** GET /planejamentos/{id} que, armado, segura a 1a resposta até `liberar()`. `estado.falhasPlano.detalhe` = n: n GETs com 500. */
const portao = { armado: false, n: 0, liberar: () => {}, espera: Promise.resolve() };
async function detalheComPortao() {
  if (estado.falhasPlano?.detalhe > 0) {
    estado.falhasPlano.detalhe -= 1;
    return { status: 500, corpo: { error: 'Erro interno', status: 500 } };
  }
  const instantaneo = JSON.parse(JSON.stringify(estado.planos[0]));
  if (portao.armado) {
    portao.n += 1;
    if (portao.n === 1) await portao.espera;
  }
  return instantaneo;
}

/** GET /planejamentos (lista) que segura as próximas `faltam` respostas, já calculadas, até `liberar()`. */
const portaoLista = { faltam: 0, presas: 0, liberar: () => {}, espera: Promise.resolve() };
async function listaComPortao() {
  const instantaneo = JSON.parse(JSON.stringify(estado.planos));
  if (portaoLista.faltam > 0) {
    portaoLista.faltam -= 1;
    portaoLista.presas += 1;
    await portaoLista.espera;
  }
  return instantaneo;
}

function montar(itens) {
  estado.planos = [plano(itens)];
  const avisos = criarAvisosFalsos();
  const r = render(
    <avisos.Wrapper>
      <PlanosTab
        variant="consulta"
        pacienteId={PACIENTE_ID}
        roleUserId="ru-1"
        pacienteNome="Ana Souza"
        paciente={{ id: PACIENTE_ID, nome: 'Ana Souza' }}
        onVoltar={() => {}}
        onSelectProcedimentoParaConsulta={() => {}}
        onAgendarItem={(lista, onSaved) => onSaved?.({ dataAgendamento: '2026-10-13', resultadosOk: lista })}
        onAgendarRetornoItem={() => {}}
        onConcluirComRetorno={() => {}}
        onPlanoConcluido={() => {}}
      />
    </avisos.Wrapper>,
  );
  tela = { avisos, ...r, q: within(r.container) };
  return tela;
}

const assentar = (ms = 100) => act(async () => new Promise((r) => setTimeout(r, ms)));
const cartoes = () => tela.q.queryAllByLabelText('Selecionar procedimento');
const quantos = (nome) => tela.q.queryAllByText(nome).length;
const leituras = (trecho) => srv.leituras.filter((l) => l.path.startsWith(trecho)).length;
const listas = () => leituras('/api/v1/planejamentos?');
const detalhes = () => leituras(`/api/v1/planejamentos/${PLANO_ID}`);
const resolucoes = () => srv.leituras.filter((l) => l.path.startsWith('/api/v1/termos/resolucao?'));

/** Plano com um item local ("Delta"); depois de na tela, o servidor deixa de tê-lo e ganha "Gama". */
async function comItemLocalNaTela() {
  montar([item(I1, CAT(6)), item(I2, CAT(7)), item('local-1', CAT(9))]);
  await waitFor(() => expect(cartoes()).toHaveLength(3), { timeout: 3000 });
  expect(quantos('Delta')).toBe(1);
  await assentar();
  estado.planos[0].itens = estado.planos[0].itens.filter((i) => i.id !== 'local-1');
}
const servidorGanhaGama = (itens) => {
  estado.planos[0].itens = [...itens, item(I3, CAT(8))];
};

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  estado = { dto: null, planos: [], nomesCatalogo: NOMES };
  srv = criarServidorEncerrarFalso({
    permissoes: Object.values(PERMISSOES),
    estado,
    rotas: [
      ['GET', /^\/api\/v1\/clinica\/procedimentos$/, () => CATALOGO],
      ['GET', /^\/api\/v1\/planejamentos\/[^/]+$/, detalheComPortao],
      ['GET', /^\/api\/v1\/planejamentos$/, listaComPortao],
    ],
  });
  portao.armado = false;
  portao.n = 0;
  portao.espera = new Promise((r) => {
    portao.liberar = r;
  });
  portaoLista.faltam = 0;
  portaoLista.presas = 0;
  portaoLista.espera = new Promise((r) => {
    portaoLista.liberar = r;
  });
  vi.stubGlobal('fetch', srv.fetchFalso);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(INSTANTE_FIXO));
  setOrgId(ORG_ID);
});
afterEach(() => {
  tela?.unmount();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setOrgId(null);
});

describe('PlanosTab consulta: aviso do paciente com item ainda não salvo', () => {
  it('PACIENTE.EDITADO: o item local continua e o que veio do servidor atualiza', async () => {
    await comItemLocalNaTela();
    servidorGanhaGama([item(I1, CAT(6))]); // outro aparelho tirou Beta e pôs Gama
    tela.avisos.emitirAviso(AVISO.PACIENTE.EDITADO, PACIENTE_ID);

    await waitFor(() => expect(quantos('Gama')).toBe(1), { timeout: 3000 });
    await assentar();
    expect(quantos('Delta')).toBe(1);
    expect(quantos('Beta')).toBe(0);
    expect(cartoes()).toHaveLength(3);
  });

  it('reconexão do canal ("recarregar"): o item local continua', async () => {
    await comItemLocalNaTela();
    servidorGanhaGama([item(I1, CAT(6)), item(I2, CAT(7))]);
    const [listas0, detalhes0] = [listas(), detalhes()];
    tela.avisos.emitirRecarregar();

    await waitFor(() => expect(quantos('Gama')).toBe(1), { timeout: 3000 });
    await waitFor(() => expect(detalhes()).toBeGreaterThan(detalhes0), { timeout: 3000 });
    await assentar();
    expect(listas()).toBeGreaterThan(listas0);
    expect(quantos('Delta')).toBe(1);
    expect(cartoes()).toHaveLength(4);
  });

  it('aviso do paciente com Salvar em voo: o item enviado não duplica', async () => {
    await comItemLocalNaTela();
    portao.armado = true;
    const caixas = cartoes();
    fireEvent.click(caixas[0]);
    fireEvent.click(caixas[1]);
    fireEvent.click(tela.q.getByRole('button', { name: /Agendar juntos/ }));
    fireEvent.click(tela.q.getByText('Em 7 dias'));
    await waitFor(() => expect(portao.n).toBe(1), { timeout: 3000 }); // PUT feito, GET do Salvar preso
    expect(estado.planos[0].itens.map((i) => i.id)).not.toContain('local-1');
    expect(estado.planos[0].itens).toHaveLength(3);

    servidorGanhaGama(estado.planos[0].itens);
    tela.avisos.emitirAviso(AVISO.PACIENTE.EDITADO, PACIENTE_ID);
    await waitFor(() => expect(quantos('Gama')).toBe(1), { timeout: 3000 });
    await assentar();
    expect(quantos('Delta')).toBe(1);

    portao.liberar();
    await assentar();
  });
});

describe('PlanosTab consulta: ordem entre a lista do aviso do paciente e as releituras', () => {
  async function comDoisItensNaTela() {
    montar([item(I1, CAT(6)), item(I2, CAT(7))]);
    await waitFor(() => expect(cartoes()).toHaveLength(2), { timeout: 3000 });
    await assentar();
  }
  const segurarListas = (n) => {
    portaoLista.faltam = n;
  };
  const esperarPresas = (n) => waitFor(() => expect(portaoLista.presas).toBe(n), { timeout: 3000 });
  const soltarListas = async () => {
    portaoLista.liberar();
    await assentar();
  };
  const esperarDetalheDepoisDe = async (antes) => {
    await waitFor(() => expect(detalhes()).toBeGreaterThan(antes), { timeout: 3000 });
    await assentar();
  };
  const outroAparelhoAdicionaGama = () => {
    estado.planos[0].itens.push(item(I3, CAT(8)));
  };
  const esperarGama = () => waitFor(() => expect(quantos('Gama')).toBe(1), { timeout: 3000 });
  /** Fluxo real da tela: busca no catálogo e clica no resultado (POST do item, GET do detalhe, rascunho). */
  async function adicionarPelaTela(nome) {
    const antes = cartoes().length;
    fireEvent.change(tela.q.getByPlaceholderText(/Buscar procedimento no catálogo/), { target: { value: nome } });
    fireEvent.click(tela.q.getByText(nome).closest('button'));
    await waitFor(() => expect(cartoes()).toHaveLength(antes + 1), { timeout: 3000 });
    await assentar();
  }
  /** Os avisos de uma escrita de plano, na ordem do servidor (`PlanejamentoService.avisarPlano`). */
  const avisarEscritaDoPlano = () => {
    tela.avisos.emitirAviso(AVISO.PLANEJAMENTO.ALTERADO, PACIENTE_ID);
    tela.avisos.emitirAviso(AVISO.PACIENTE.EDITADO, PACIENTE_ID);
  };
  const itemNovoFica = () => {
    expect(quantos('Gama')).toBe(1);
    expect(cartoes()).toHaveLength(3);
  };
  const puts = () => (estado.chamadasPlano || []).filter((c) => c.method === 'PUT');
  /** O "Salvar" da consulta: seleciona os dois primeiros itens e agenda juntos em 7 dias (PUT por diferença). */
  async function agendarEmLote() {
    const [a, b] = cartoes();
    fireEvent.click(a);
    fireEvent.click(b);
    fireEvent.click(tela.q.getByRole('button', { name: /Agendar juntos/ }));
    fireEvent.click(tela.q.getByText('Em 7 dias'));
    await waitFor(() => expect(puts()).toHaveLength(1), { timeout: 3000 });
    await assentar();
  }
  /**
   * "recarregar" degradado com escrita pela tela enquanto a lista do aviso está em voo. Janela conhecida, igual à de
   * antes do mini-lote: o "adicionar" não toma número, então a lista velha pode tirar o item da tela até a próxima
   * releitura. O sumiço não é afirmado; os testes cobram o que precisa valer com ou sem ele.
   */
  async function escritaPelaTelaComListaDoRecarregarEmVoo() {
    await comDoisItensNaTela();
    segurarListas(2);
    const antes = detalhes();
    tela.avisos.emitirRecarregar();
    await esperarPresas(2);
    await esperarDetalheDepoisDe(antes);
    await adicionarPelaTela('Gama');
    await soltarListas();
  }

  it('item adicionado pela tela: a lista antiga do aviso, que volta depois das releituras da escrita, não o derruba', async () => {
    await comDoisItensNaTela();
    segurarListas(1);
    tela.avisos.emitirAviso(AVISO.PACIENTE.EDITADO, PACIENTE_ID);
    await esperarPresas(1); // lista do aviso calculada antes de o item existir

    await adicionarPelaTela('Gama');
    const antes = detalhes();
    avisarEscritaDoPlano();
    await esperarDetalheDepoisDe(antes);
    itemNovoFica();

    await soltarListas();
    itemNovoFica();
  });

  it('item de outro aparelho posto pelo relerRascunho: a lista antiga do aviso, que volta por último, não o derruba', async () => {
    await comDoisItensNaTela();
    segurarListas(1);
    tela.avisos.emitirAviso(AVISO.PACIENTE.EDITADO, PACIENTE_ID);
    await esperarPresas(1);

    outroAparelhoAdicionaGama();
    tela.avisos.emitirAviso(AVISO.PLANEJAMENTO.ALTERADO, PACIENTE_ID);
    await esperarGama();
    await assentar();

    await soltarListas();
    itemNovoFica();
  });

  it('"recarregar": a lista do aviso volta depois de uma releitura mais nova e o item continua', async () => {
    await comDoisItensNaTela();
    segurarListas(2); // no "recarregar" saem duas listas: a do usePlanosPaciente e a do aviso do paciente
    const antes = detalhes();
    tela.avisos.emitirRecarregar();
    await esperarPresas(2);
    await esperarDetalheDepoisDe(antes);

    outroAparelhoAdicionaGama();
    tela.avisos.emitirAviso(AVISO.PLANEJAMENTO.ALTERADO, PACIENTE_ID);
    await esperarGama();
    await assentar();

    await soltarListas();
    itemNovoFica();
  });

  it('"recarregar" com o detalhe falhando: a lista do aviso cobre e "Agendar juntos" não sobrescreve a observação de outro aparelho', async () => {
    await comDoisItensNaTela();
    estado.planos[0].observacao = 'Obs remota';
    outroAparelhoAdicionaGama();
    estado.falhasPlano.detalhe = 1;
    segurarListas(2); // como na rede real, a lista só volta depois de o relerRascunho ter saído
    tela.avisos.emitirRecarregar();
    await esperarPresas(2);
    await waitFor(() => expect(estado.falhasPlano.detalhe).toBe(0), { timeout: 3000 });
    await assentar();
    await soltarListas();

    await agendarEmLote();
    expect(estado.planos[0].observacao).toBe('Obs remota');
    expect(puts()[0].body.observacao).toBe('Obs remota');
    expect(tela.container.querySelector('textarea').value).toBe('Obs remota');
    itemNovoFica();
  });

  it('"recarregar" degradado com escrita pela tela e lista em voo: "Agendar juntos" não apaga o item no servidor', async () => {
    await escritaPelaTelaComListaDoRecarregarEmVoo();
    await agendarEmLote();
    expect(puts()[0].body.removidos).toEqual([]);
    expect(estado.planos[0].itens.map((i) => i.catalogoNome)).toEqual(['Alfa', 'Beta', 'Gama']);
    await esperarGama(); // o detalhe do próprio Salvar deixa a tela igual ao servidor
    itemNovoFica();
  });

  it('"recarregar" degradado com escrita pela tela e lista em voo: o "recarregar" seguinte deixa o item na tela', async () => {
    await escritaPelaTelaComListaDoRecarregarEmVoo();
    tela.avisos.emitirRecarregar();
    await assentar(500);
    itemNovoFica();
  });

  it('sem releitura mais nova no meio, a lista do aviso é aplicada, mesmo com número já tomado antes', async () => {
    await comDoisItensNaTela();
    const antes = detalhes();
    tela.avisos.emitirAviso(AVISO.PLANEJAMENTO.ALTERADO, PACIENTE_ID); // o relerRascunho toma um número
    await esperarDetalheDepoisDe(antes);

    estado.planos[0].itens = [item(I1, CAT(6)), item(I3, CAT(8))]; // outro aparelho tirou Beta e pôs Gama
    segurarListas(1);
    const semNovoDetalhe = detalhes();
    tela.avisos.emitirAviso(AVISO.PACIENTE.EDITADO, PACIENTE_ID);
    await esperarPresas(1);
    expect(quantos('Gama')).toBe(0);

    await soltarListas();
    await esperarGama();
    expect(quantos('Beta')).toBe(0);
    expect(cartoes()).toHaveLength(2);
    expect(detalhes()).toBe(semNovoDetalhe); // quem mudou a tela foi a lista, não um detalhe
  });

  it.each([
    ['PLANEJAMENTO antes (ordem do servidor)', [AVISO.PLANEJAMENTO.ALTERADO, AVISO.PACIENTE.EDITADO]],
    ['PACIENTE antes', [AVISO.PACIENTE.EDITADO, AVISO.PLANEJAMENTO.ALTERADO]],
  ])('observação em foco com os dois avisos juntos, %s: o campo não muda e o remoto entra no blur', async (_n, tipos) => {
    await comDoisItensNaTela();
    const area = tela.container.querySelector('textarea');
    expect(area.value).toBe('Obs inicial');
    fireEvent.focus(area);
    estado.planos[0].observacao = 'Obs remota';
    outroAparelhoAdicionaGama();
    // Como na rede real, o detalhe do relerRascunho ainda está em voo quando o aviso do paciente começa a ler;
    // sem segurá-lo, o servidor falso responde antes do timer seguinte e a ordem não é exercitada.
    portao.armado = true;
    segurarListas(2);
    for (const tipo of tipos) tela.avisos.emitirAviso(tipo, PACIENTE_ID);
    await esperarPresas(2);
    await waitFor(() => expect(portao.n).toBe(1), { timeout: 3000 });
    portao.liberar(); // o detalhe volta primeiro, as listas depois
    await assentar();
    await soltarListas();

    await esperarGama();
    expect(area.value).toBe('Obs inicial');
    expect(toastFalso.info).not.toHaveBeenCalled();

    fireEvent.blur(area);
    await waitFor(() => expect(area.value).toBe('Obs remota'), { timeout: 3000 });
    expect(toastFalso.info).toHaveBeenCalledTimes(1);
    expect(toastFalso.info).toHaveBeenCalledWith(MENSAGEM_ALTERADO_OUTRO_APARELHO);
  });

  it('observação com autosave pendente (sem foco) e os dois avisos juntos: o texto local fica e é gravado', async () => {
    await comDoisItensNaTela();
    const area = tela.container.querySelector('textarea');
    fireEvent.change(area, { target: { value: 'Obs local' } });
    estado.planos[0].observacao = 'Obs remota';
    outroAparelhoAdicionaGama();
    avisarEscritaDoPlano();
    await assentar(450); // avisos aos 300/350 ms, autosave aos 800 ms: ainda pendente
    expect(puts()).toHaveLength(0);
    itemNovoFica();
    expect(area.value).toBe('Obs local');

    await waitFor(() => expect(puts()).toHaveLength(1), { timeout: 3000 });
    expect(estado.planos[0].observacao).toBe('Obs local');
    fireEvent.focus(area);
    fireEvent.blur(area);
    await assentar();
    expect(area.value).toBe('Obs local');
    expect(toastFalso.info).not.toHaveBeenCalled();
  });
});

describe('PlanosTab: resolução de termos do plano leva o id do item do plano', () => {
  it('ids alinhados por posição com os catálogos; id sem UUID vira "null"; item sem catálogo sai das duas listas', async () => {
    montar([
      itemDto(I1, CAT(6)),
      itemDto(I2, null),
      itemDto('local-1', CAT(9)),
      itemDto(I3, CAT(8)),
    ]);
    await waitFor(() => expect(resolucoes().length).toBeGreaterThan(0), { timeout: 3000 });
    const query = new URLSearchParams(resolucoes().at(-1).path.split('?')[1]);
    expect(query.getAll('catalogoProcedimentoSaudeIds')).toEqual([CAT(6), CAT(9), CAT(8)]);
    expect(query.get('planejamentoItemIds')).toBe(`${I1},null,${I3}`);
  });

  it('nenhum item com id real: não leva planejamentoItemIds', async () => {
    montar([itemDto('local-1', CAT(9))]);
    await waitFor(() => expect(resolucoes().length).toBeGreaterThan(0), { timeout: 3000 });
    const query = new URLSearchParams(resolucoes().at(-1).path.split('?')[1]);
    expect(query.getAll('catalogoProcedimentoSaudeIds')).toEqual([CAT(9)]);
    expect(query.has('planejamentoItemIds')).toBe(false);
  });
});
