import React, { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom';
import { limparAmbienteSnapshot, prepararAmbienteSnapshot, assentar } from '../../test/snapshotConsulta.jsx';
import {
  assinaturaExternaApi,
  organizacaoApi,
  perfilApi,
  termoAssinaturaApi,
  termosApi,
} from '../../services/api.js';
import { Step3Termos } from './Step4LGPD.jsx';

const gerarPdfSpy = vi.hoisted(() => vi.fn());
const toastMock = vi.hoisted(() => ({
  info: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
}));

vi.mock('../../services/api.js', async (importOriginal) => {
  const { apiVazia } = await import('../../test/snapshotConsulta.jsx');
  return {
    ...apiVazia(await importOriginal()),
    authHeadersForFetch: vi.fn(async () => ({
      Authorization: 'Bearer teste',
      'X-Org-Id': 'org-1',
    })),
  };
});

vi.mock('../../contexts/OrgContext', async (importOriginal) => {
  const { orgComTodasPermissoes } = await import('../../test/snapshotConsulta.jsx');
  const { PERMISSOES } = await import('../../constants/permissoes.js');
  return orgComTodasPermissoes(await importOriginal(), Object.values(PERMISSOES));
});

vi.mock('../../contexts/useToast.js', () => ({ useToast: () => toastMock }));
vi.mock('../../utils/pdfGenerator.js', () => ({ generateTermoPdf: gerarPdfSpy }));

const noop = () => {};
const PNG_PROF = 'data:image/png;base64,iVBORw0KGgo=';
const termo = {
  id: 't1',
  titulo: 'Termo TCLE Toxina',
  conteudo: '<p>Declaro ciência.</p>',
  ativo: true,
  autoAssinarProfissional: true,
};
const termoExtra = {
  id: 't2',
  titulo: 'Termo Fotográfico',
  conteudo: '<p>Autorizo imagem.</p>',
  ativo: true,
  autoAssinarProfissional: true,
};

function Harness({ extra = {}, profInicial = PNG_PROF, pendentesInicial = ['t1'] }) {
  const [assinados, setAssinados] = useState([]);
  const [pendentes, setPendentes] = useState(pendentesInicial);
  const [profUrl, setProfUrl] = useState(profInicial);
  const [patUrl, setPatUrl] = useState('');
  return (
    <Step3Termos
      setTermoLido={noop}
      termoAssinaturaDataUrl={patUrl}
      setTermoAssinaturaDataUrl={setPatUrl}
      setTermoAssinado={noop}
      profissionalAssinaturaDataUrl={profUrl}
      setProfissionalAssinaturaDataUrl={setProfUrl}
      setStep4Errors={noop}
      termosAssinados={assinados}
      setTermosAssinados={setAssinados}
      termosPendentesIds={pendentes}
      setTermosPendentesIds={setPendentes}
      termoTitulo=""
      termoConteudo=""
      onTermoChange={noop}
      onAssinaturaSalva={noop}
      pacienteId="pac-1"
      procedimentoFeitoId={null}
      roleUserId="ru-1"
      pacienteCtx={{ nome: 'Ana Maria', cpf: '123', telefone: '11999998888' }}
      clinicaCtx={{ nome: 'Clínica Procedi', cnpj: '1', endereco: 'Rua A', telefone: '113333' }}
      profissionalCtx={{ nome: 'Dra. Ana', cpf: '1', telefone: '119' }}
      onConcluir={noop}
      catalogoIds={[]}
      exigirFilaVinculo={false}
      atendimentoId="at-1"
      {...extra}
    />
  );
}

function stubCanvas() {
  const ctx = {
    setTransform: noop,
    clearRect: noop,
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    stroke: noop,
    drawImage: noop,
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,iVBORw0KGgo=');
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
}

describe('Cards 04 e 05 — Step3Termos (Step4LGPD)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prepararAmbienteSnapshot();
    stubCanvas();
    gerarPdfSpy.mockResolvedValue(undefined);
    termosApi.list.mockResolvedValue([termo]);
    termosApi.resolver.mockResolvedValue(null);
    organizacaoApi.getMinhas.mockResolvedValue([]);
    perfilApi.buscarAssinatura.mockResolvedValue({ assinaturaPadrao: PNG_PROF });
    perfilApi.salvarAssinatura.mockResolvedValue({});
    termoAssinaturaApi.criar.mockResolvedValue({ id: 'ta-1', termoId: 't1', statusCodigo: 'PENDENTE' });
    termoAssinaturaApi.concluirPresencial.mockResolvedValue({
      id: 'ta-1',
      termoId: 't1',
      statusCodigo: 'ASSINADO',
      assinaturaProfissional: PNG_PROF,
      assinaturaPaciente: PNG_PROF,
      conteudoSnapshot: '<p>Declaro ciência.</p>',
    });
    termoAssinaturaApi.listarPorPaciente.mockResolvedValue([]);
    assinaturaExternaApi.cancelarEnvioExterno.mockResolvedValue({});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    limparAmbienteSnapshot();
  });

  it('A-04 e V-46: usa perfilApi.buscarAssinatura e perfilApi.salvarAssinatura sem fetch manual sem auth', async () => {
    termosApi.list.mockResolvedValue([{ ...termo, autoAssinarProfissional: false }]);
    perfilApi.buscarAssinatura.mockResolvedValue({ assinaturaPadrao: null });
    render(<Harness profInicial="" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Ler e Assinar' }));
    await assentar();

    fireEvent.click(screen.getByRole('button', { name: /Assinar como Profissional/i }));
    const canvas = document.querySelector('canvas');
    fireEvent.pointerDown(canvas, { clientX: 5, clientY: 5 });
    fireEvent.pointerMove(canvas, { clientX: 30, clientY: 30 });
    fireEvent.pointerUp(canvas);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Confirmar assinatura' }));
    });
    await assentar();

    expect(perfilApi.buscarAssinatura).toHaveBeenCalledTimes(1);
    const btnSalvar = await screen.findByRole('button', { name: 'Sim, salvar' });
    await act(async () => {
      fireEvent.click(btnSalvar);
    });
    await assentar();

    expect(perfilApi.salvarAssinatura).toHaveBeenCalledWith(PNG_PROF);
    expect(toastMock.success).toHaveBeenCalledWith('Assinatura padrão salva com sucesso.');
    expect(fetch).not.toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/perfil/assinatura'),
      expect.anything(),
    );
  });

  it('V-48 e V-05: filtra métodos da clínica, fecha escolha ao criar sessão e mostra toast quando criar falha', async () => {
    organizacaoApi.getMinhas.mockResolvedValue([
      {
        id: 'org-1',
        permiteAssinaturaTablet: true,
        permiteAssinaturaQrCode: false,
        permiteAssinaturaLink: true,
      },
    ]);

    render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: 'Ler e Assinar' }));
    await assentar();

    fireEvent.click(screen.getByRole('button', { name: 'Solicitar Assinatura' }));
    expect(screen.getByText('Neste Dispositivo')).toBeInTheDocument();
    expect(screen.getByText('Link via WhatsApp / SMS')).toBeInTheDocument();
    expect(screen.queryByText('QR Code (Celular do Paciente)')).toBeNull();

    // Erro ao criar mantém escolha aberta e dispara toast
    termoAssinaturaApi.criar.mockRejectedValueOnce(new Error('Falha de rede'));
    await act(async () => {
      fireEvent.click(screen.getByText('Link via WhatsApp / SMS'));
    });
    expect(toastMock.error).toHaveBeenCalledWith('Falha de rede');
    expect(screen.getByText('Como o paciente vai assinar?')).toBeInTheDocument();

    // Sucesso fecha escolha e abre Aguardando Paciente
    fetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          sessaoId: 'sess-wpp',
          urlPublica: 'https://procedi.app/assinar/sess-wpp',
          otpCode: '112233',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    fetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ status: 'PENDENTE' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await act(async () => {
      fireEvent.click(screen.getByText('Link via WhatsApp / SMS'));
    });
    await assentar();

    expect(screen.queryByText('Como o paciente vai assinar?')).toBeNull();
    expect(await screen.findByText('Aguardando Paciente')).toBeInTheDocument();
  });

  it('V-49 e V-50: Tentar outro método reabre escolha e concluir assinatura fecha o modal Aguardando Paciente', async () => {
    fetch.mockImplementation((url) => {
      if (String(url).includes('/gerar')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ sessaoId: 'sess-1', urlPublica: 'https://procedi.app/assinar/sess-1' }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ status: 'PENDENTE' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    });

    render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: 'Ler e Assinar' }));
    await assentar();

    fireEvent.click(screen.getByRole('button', { name: 'Solicitar Assinatura' }));
    await act(async () => {
      fireEvent.click(screen.getByText('Link via WhatsApp / SMS'));
    });
    await screen.findByText('Aguardando Paciente');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Tentar outro método' }));
    });
    expect(assinaturaExternaApi.cancelarEnvioExterno).toHaveBeenCalledWith('ta-1');
    expect(screen.queryByText('Aguardando Paciente')).toBeNull();
    expect(screen.getByText('Como o paciente vai assinar?')).toBeInTheDocument();

    // V-50: reabre Aguardando e conclui via verificar status
    await act(async () => {
      fireEvent.click(screen.getByText('Link via WhatsApp / SMS'));
    });
    await screen.findByText('Aguardando Paciente');

    termoAssinaturaApi.buscar.mockResolvedValueOnce({
      id: 'ta-1',
      termoId: 't1',
      statusCodigo: 'ASSINADO',
      assinaturaPaciente: PNG_PROF,
      assinaturaProfissional: PNG_PROF,
      conteudoSnapshot: '<p>Declaro ciência.</p>',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    await assentar();

    // Simula clique em Atualizar status (Verificar assinatura remota) após conclusão
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Atualizar status (Verificar assinatura remota)' }));
    });
    await assentar();
    expect(screen.queryByText('Aguardando Paciente')).toBeNull();
    expect(screen.getByText('Assinado e salvo com sucesso.')).toBeInTheDocument();
  });

  it('V-51 e V-07: concluirPresencial envia assinaturaProfissional e recusa com backendAssinaturaId grava RECUSADO', async () => {
    const termosHub = [
      {
        termoId: 't1',
        titulo: 'Termo TCLE Toxina',
        termoAssinaturaId: 'ta-pendente-1',
        statusAssinatura: 'PENDENTE',
        escolhido: true,
      },
    ];
    const { unmount } = render(<Harness extra={{ termosDaConsulta: termosHub }} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Ler e Assinar' }));
    await assentar();

    // V-07: recusa com backendAssinaturaId chama concluirPresencial com pacienteRecusou: true
    fireEvent.click(await screen.findByRole('button', { name: 'Recusar a assinar' }));
    termoAssinaturaApi.concluirPresencial.mockResolvedValueOnce({
      id: 'ta-pendente-1',
      termoId: 't1',
      statusCodigo: 'RECUSADO',
      recusadoEm: '2026-12-02T15:00:00Z',
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Sim, registrar recusa' }));
    });
    await assentar();

    expect(termoAssinaturaApi.concluirPresencial).toHaveBeenCalledWith(
      'ta-pendente-1',
      expect.objectContaining({
        pacienteRecusou: true,
        assinaturaProfissional: PNG_PROF,
        metodoCodigo: 'DISPOSITIVO_CLINICA',
      }),
    );
    unmount();

    // V-51: Tablet com PENDENTE envia assinaturaProfissional
    const termosHub2 = [
      {
        termoId: 't1',
        titulo: 'Termo TCLE Toxina',
        termoAssinaturaId: 'ta-pendente-2',
        statusAssinatura: 'PENDENTE',
        escolhido: true,
      },
    ];
    render(<Harness extra={{ termosDaConsulta: termosHub2 }} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Ler e Assinar' }));
    await assentar();

    fireEvent.click(await screen.findByRole('button', { name: 'Solicitar Assinatura' }));
    fireEvent.click(screen.getByText('Neste Dispositivo'));
    const canvas = document.querySelector('canvas');
    fireEvent.pointerDown(canvas, { clientX: 5, clientY: 5 });
    fireEvent.pointerMove(canvas, { clientX: 25, clientY: 25 });
    fireEvent.pointerUp(canvas);
    const confirmar = await screen.findByRole('button', { name: 'Confirmar assinatura' });
    await waitFor(() => expect(confirmar).toBeEnabled());
    await act(async () => {
      fireEvent.click(confirmar);
    });
    await assentar();

    expect(termoAssinaturaApi.concluirPresencial).toHaveBeenCalledWith(
      'ta-pendente-2',
      expect.objectContaining({
        assinaturaPaciente: PNG_PROF,
        assinaturaProfissional: PNG_PROF,
        metodoCodigo: 'DISPOSITIVO_CLINICA',
      }),
    );
  });

  it('V-47 e V-78: Ver PDF hidrata termo enxuto do hub e toast aparece em erro no termo em branco', async () => {
    termosApi.list.mockResolvedValue([termo, termoExtra]);
    const termosHub = [
      {
        termoId: 't1',
        titulo: 'Termo TCLE Toxina',
        termoAssinaturaId: 'ta-ass-hub',
        statusAssinatura: 'ASSINADO',
        escolhido: true,
      },
      {
        termoId: 't2',
        titulo: 'Termo Fotográfico',
        termoAssinaturaId: null,
        statusAssinatura: null,
        escolhido: true,
      },
    ];
    termoAssinaturaApi.buscar.mockResolvedValueOnce({
      id: 'ta-ass-hub',
      termoId: 't1',
      termoTitulo: 'Termo TCLE Toxina',
      statusCodigo: 'ASSINADO',
      conteudoSnapshot: '<p>Conteúdo completo</p>',
      assinaturaPaciente: PNG_PROF,
      assinaturaProfissional: PNG_PROF,
      ipAddress: '198.51.100.88',
    });

    render(<Harness pendentesInicial={['t2']} extra={{ termosDaConsulta: termosHub }} />);
    await assentar();

    const verPdf = await screen.findByRole('button', { name: 'Ver PDF' });
    await act(async () => {
      fireEvent.click(verPdf);
    });
    await assentar();

    expect(termoAssinaturaApi.buscar).toHaveBeenCalledWith('ta-ass-hub');
    expect(gerarPdfSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        titulo: 'Termo TCLE Toxina',
        conteudo: '<p>Conteúdo completo</p>',
        assinaturaPaciente: PNG_PROF,
        assinaturaProfissional: PNG_PROF,
      }),
    );

    // V-78: exportar termo em branco falha e dispara toast.error
    gerarPdfSpy.mockRejectedValueOnce(new Error('Falha PDF'));
    fireEvent.click(await screen.findByRole('button', { name: 'Ler e Assinar' }));
    await assentar();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Exportar PDF em branco' }));
    });
    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith(
        'Não foi possível gerar o PDF do termo em branco. Tente novamente.',
      ),
    );
  });
});
