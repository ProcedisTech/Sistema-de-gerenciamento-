import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import '@testing-library/jest-dom';
import { AguardandoPacienteModal } from './AguardandoPacienteModal.jsx';
import { montarMensagemWhatsapp } from './aguardandoPacienteHelpers.js';
import { criarAvisosFalsos } from '../../test/avisosFalsos.jsx';
import { AVISO } from '../../services/avisos/tiposAviso.js';

vi.mock('../../config/apiEnv', () => ({
  resolveApiUrl: (path) => path,
}));

vi.mock('../../services/api', () => ({
  authHeadersForFetch: vi.fn().mockResolvedValue({}),
}));

describe('AguardandoPacienteModal', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllTimers();
  });

  it('re-render do pai repassando novo objeto literal NÃO dispara chamada nova (fetch continua com exatamente 1 chamada)', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          sessaoId: 'sess-123',
          urlAssinatura: 'https://procedi.app/assinar/sess-123',
        }),
    });

    const { rerender } = render(
      <AguardandoPacienteModal
        open={true}
        onClose={vi.fn()}
        escolha={{ metodoCodigo: 'DISPOSITIVO_PROPRIO_LOCAL', canalCodigo: null }}
        sessaoExternaPayload={{
          termoAssinaturaId: 'termo-abc',
          telefonePaciente: '11999998888',
        }}
        onAssinaturaConcluida={vi.fn()}
      />
    );

    await waitFor(() => {
      const gerarCalls = fetch.mock.calls.filter(([url]) =>
        String(url).includes('/api/v1/assinaturas/externa/gerar')
      );
      expect(gerarCalls.length).toBe(1);
    });

    // Re-render com novo objeto literal (mesmos valores primitivos)
    rerender(
      <AguardandoPacienteModal
        open={true}
        onClose={vi.fn()}
        escolha={{ metodoCodigo: 'DISPOSITIVO_PROPRIO_LOCAL', canalCodigo: null }}
        sessaoExternaPayload={{
          termoAssinaturaId: 'termo-abc',
          telefonePaciente: '11999998888',
        }}
        onAssinaturaConcluida={vi.fn()}
      />
    );

    // Permite eventuais microtasks processarem
    await new Promise((resolve) => setTimeout(resolve, 50));

    const gerarCallsAposRerender = fetch.mock.calls.filter(([url]) =>
      String(url).includes('/api/v1/assinaturas/externa/gerar')
    );
    expect(gerarCallsAposRerender.length).toBe(1);
  });

  it('modal com open=true e termoAssinaturaId nulo não chama nada (0 chamadas)', async () => {
    render(
      <AguardandoPacienteModal
        open={true}
        onClose={vi.fn()}
        escolha={{ metodoCodigo: 'DISPOSITIVO_PROPRIO_LOCAL', canalCodigo: null }}
        sessaoExternaPayload={{
          termoAssinaturaId: null,
          telefonePaciente: '11999998888',
        }}
        onAssinaturaConcluida={vi.fn()}
      />
    );

    await new Promise((resolve) => setTimeout(resolve, 50));

    const gerarCalls = fetch.mock.calls.filter(([url]) =>
      String(url).includes('/api/v1/assinaturas/externa/gerar')
    );
    expect(gerarCalls.length).toBe(0);
  });

  it('callback trocado entre renders é executado na versão nova, via ref, sem re-disparar o effect de geração', async () => {
    vi.useFakeTimers();
    const canal = criarAvisosFalsos();
    let statusAtual = 'PENDENTE';

    fetch.mockImplementation((url) => {
      const urlStr = String(url);
      if (urlStr.includes('/api/v1/assinaturas/externa/gerar')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              sessaoId: 'sess-polling',
              urlAssinatura: 'https://procedi.app/assinar/sess-polling',
            }),
        });
      }
      if (urlStr.includes('/status')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ status: statusAtual }),
        });
      }
      if (urlStr.includes('/termos/assinaturas/')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ statusCodigo: 'ASSINADO' }),
        });
      }
      return Promise.resolve({ ok: false });
    });

    const cb1 = vi.fn();
    const cb2 = vi.fn();

    const { rerender } = render(
      <AguardandoPacienteModal
        open={true}
        onClose={vi.fn()}
        escolha={{ metodoCodigo: 'DISPOSITIVO_PROPRIO_LOCAL', canalCodigo: null }}
        sessaoExternaPayload={{
          termoAssinaturaId: 'termo-123',
          telefonePaciente: '',
        }}
        onAssinaturaConcluida={cb1}
      />,
      { wrapper: canal.Wrapper },
    );

    // Processa a chamada inicial de gerar
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    const gerarCalls = fetch.mock.calls.filter(([url]) =>
      String(url).includes('/api/v1/assinaturas/externa/gerar')
    );
    expect(gerarCalls.length).toBe(1);

    // Troca o callback via re-render do pai
    rerender(
      <AguardandoPacienteModal
        open={true}
        onClose={vi.fn()}
        escolha={{ metodoCodigo: 'DISPOSITIVO_PROPRIO_LOCAL', canalCodigo: null }}
        sessaoExternaPayload={{
          termoAssinaturaId: 'termo-123',
          telefonePaciente: '',
        }}
        onAssinaturaConcluida={cb2}
      />
    );

    // Não deve ter disparado nova chamada para /gerar
    const gerarCallsAposTroca = fetch.mock.calls.filter(([url]) =>
      String(url).includes('/api/v1/assinaturas/externa/gerar')
    );
    expect(gerarCallsAposTroca.length).toBe(1);

    // Paciente assina: o canal avisa a sessão e o modal rebusca o status
    statusAtual = 'CONCLUIDO';
    canal.emitirAviso(AVISO.TERMOS.ASSINATURA_REMOTA_ALTERADA, 'sess-polling');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    // Avança o setTimeout do callback (1500ms)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });

    expect(cb1).not.toHaveBeenCalled();
    expect(cb2).toHaveBeenCalledTimes(1);

    vi.useRealTimers();
  });

  it('fechar e reabrir o modal não exibe dados da sessão anterior — o estado volta ao inicial', async () => {
    let promiseForSecondCall = new Promise(() => {}); // nunca resolve para manter em loading

    let callCount = 0;
    fetch.mockImplementation((url) => {
      if (String(url).includes('/gerar')) {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                sessaoId: 'sess-reset-test',
                urlAssinatura: 'https://procedi.app/assinar/sess-reset',
              }),
          });
        }
        return promiseForSecondCall;
      }
      return Promise.resolve({ ok: false });
    });

    const { rerender } = render(
      <AguardandoPacienteModal
        open={true}
        onClose={vi.fn()}
        escolha={{ metodoCodigo: 'DISPOSITIVO_PROPRIO_LOCAL', canalCodigo: null }}
        sessaoExternaPayload={{
          termoAssinaturaId: 'termo-reset',
          telefonePaciente: '',
        }}
        onAssinaturaConcluida={vi.fn()}
      />
    );

    // Espera a primeira sessão carregar
    await waitFor(() => {
      expect(screen.getByText('Aguardando Paciente')).toBeInTheDocument();
    });

    // Fecha o modal
    rerender(
      <AguardandoPacienteModal
        open={false}
        onClose={vi.fn()}
        escolha={{ metodoCodigo: 'DISPOSITIVO_PROPRIO_LOCAL', canalCodigo: null }}
        sessaoExternaPayload={{
          termoAssinaturaId: 'termo-reset',
          telefonePaciente: '',
        }}
        onAssinaturaConcluida={vi.fn()}
      />
    );

    expect(screen.queryByText('Aguardando Paciente')).not.toBeInTheDocument();

    // Reabre o modal com nova sessão (a segunda requisição está pendente)
    rerender(
      <AguardandoPacienteModal
        open={true}
        onClose={vi.fn()}
        escolha={{ metodoCodigo: 'DISPOSITIVO_PROPRIO_LOCAL', canalCodigo: null }}
        sessaoExternaPayload={{
          termoAssinaturaId: 'termo-reset-2',
          telefonePaciente: '',
        }}
        onAssinaturaConcluida={vi.fn()}
      />
    );

    // O estado anterior (sessaoData com "Aguardando Paciente") foi resetado para loading ("Gerando sessão segura...")
    expect(screen.queryByText('Aguardando Paciente')).not.toBeInTheDocument();
    expect(screen.getByText('Gerando sessão segura...')).toBeInTheDocument();
  });

  it('Cancelar e usar o Tablet chama onCancelar; se falhar, mantém modal e mostra Tentar novamente', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          sessaoId: 'sess-cancel',
          urlPublica: 'https://procedi.app/assinar/sess-cancel',
        }),
    });

    const onCancelar = vi
      .fn()
      .mockRejectedValueOnce(new Error('Falha ao cancelar o envio'))
      .mockResolvedValueOnce(undefined);

    const { userEvent } = await import('@testing-library/user-event');
    const user = userEvent.setup();

    render(
      <AguardandoPacienteModal
        open={true}
        onClose={vi.fn()}
        escolha={{ metodoCodigo: 'DISPOSITIVO_PROPRIO_LOCAL', canalCodigo: null }}
        sessaoExternaPayload={{
          termoAssinaturaId: 'termo-cancel',
          telefonePaciente: '',
        }}
        onAssinaturaConcluida={vi.fn()}
        onCancelar={onCancelar}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Cancelar e usar o Tablet')).toBeInTheDocument();
    });

    await user.click(screen.getByText('Cancelar e usar o Tablet'));

    await waitFor(() => {
      expect(screen.getByText('Falha ao cancelar o envio')).toBeInTheDocument();
    });
    expect(screen.getByText('Tentar novamente')).toBeInTheDocument();
    expect(screen.queryByText('Cancelar e usar o Tablet')).not.toBeInTheDocument();
    expect(onCancelar).toHaveBeenCalledTimes(1);

    await user.click(screen.getByText('Tentar novamente'));
    await waitFor(() => {
      expect(onCancelar).toHaveBeenCalledTimes(2);
    });
  });

  it('ao fechar (open=false) para de consultar o status mesmo com avisos da sessão', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const canal = criarAvisosFalsos();
    const statusCalls = () => fetch.mock.calls.filter(([url]) => String(url).includes('/status')).length;

    fetch.mockImplementation((url) => {
      if (String(url).includes('/gerar')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              sessaoId: 'sess-poll',
              urlPublica: 'https://procedi.app/assinar/sess-poll',
            }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ status: 'PENDENTE' }),
      });
    });

    const { rerender } = render(
      <AguardandoPacienteModal
        open={true}
        onClose={vi.fn()}
        escolha={{ metodoCodigo: 'DISPOSITIVO_PROPRIO_LOCAL', canalCodigo: null }}
        sessaoExternaPayload={{
          termoAssinaturaId: 'termo-poll',
          telefonePaciente: '',
        }}
        onAssinaturaConcluida={vi.fn()}
        onCancelar={vi.fn()}
      />,
      { wrapper: canal.Wrapper },
    );

    await waitFor(() => {
      expect(screen.getByText('Aguardando Paciente')).toBeInTheDocument();
    });
    await waitFor(() => expect(statusCalls()).toBe(1));

    canal.emitirAviso(AVISO.TERMOS.ASSINATURA_REMOTA_ALTERADA, 'outra-sessao');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(statusCalls()).toBe(1);

    canal.emitirAviso(AVISO.TERMOS.ASSINATURA_REMOTA_ALTERADA, 'sess-poll');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(statusCalls()).toBe(2);

    rerender(
      <AguardandoPacienteModal
        open={false}
        onClose={vi.fn()}
        escolha={{ metodoCodigo: 'DISPOSITIVO_PROPRIO_LOCAL', canalCodigo: null }}
        sessaoExternaPayload={{
          termoAssinaturaId: 'termo-poll',
          telefonePaciente: '',
        }}
        onAssinaturaConcluida={vi.fn()}
        onCancelar={vi.fn()}
      />
    );

    canal.emitirAviso(AVISO.TERMOS.ASSINATURA_REMOTA_ALTERADA, 'sess-poll');
    canal.emitirRecarregar();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(statusCalls()).toBe(2);
    vi.useRealTimers();
  });

  it('A-05, V-04, V-30, V-45, V-75: exibe moldura modal, QRCodeSVG no QR e link wa.me/55 com mensagem formatada (A-06/A-07/V-44)', async () => {
    const url = 'https://procedi.app/assinar/11111111-1111-4111-8111-111111111111';
    const texto = montarMensagemWhatsapp(url, '654321');
    expect(texto).toContain('\n' + url + '\n');
    expect(texto).toContain('Código de verificação: 654321');
    expect(texto.startsWith('Olá!')).toBe(true);

    fetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ sessaoId: 's1', urlPublica: url, otpCode: '654321' }),
    });

    const { rerender, container } = render(
      <AguardandoPacienteModal
        open={true}
        onClose={vi.fn()}
        escolha={{ metodoCodigo: 'DISPOSITIVO_PROPRIO_LOCAL', canalCodigo: null }}
        sessaoExternaPayload={{ termoAssinaturaId: 't1', telefonePaciente: '11999998888' }}
        onAssinaturaConcluida={vi.fn()}
        onCancelar={vi.fn()}
      />,
    );

    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
    expect(screen.getByRole('dialog').className).toContain('fixed inset-0');
    expect(container.querySelector('svg')).toBeInTheDocument();

    rerender(
      <AguardandoPacienteModal
        open={true}
        onClose={vi.fn()}
        escolha={{ metodoCodigo: 'DISPOSITIVO_PROPRIO_REMOTO', canalCodigo: 'WHATSAPP' }}
        sessaoExternaPayload={{ termoAssinaturaId: 't1', telefonePaciente: '(11) 99999-8888' }}
        onAssinaturaConcluida={vi.fn()}
        onCancelar={vi.fn()}
        onTrocarMetodo={vi.fn()}
      />,
    );

    const link = await screen.findByRole('link', { name: 'Enviar via WhatsApp' });
    expect(link.getAttribute('href')).toContain('https://wa.me/5511999998888?text=');
    expect(screen.getByText('Link gerado com sucesso!')).toBeInTheDocument();
  });

  it('V-49 e V-76: Tentar outro método chama onTrocarMetodo e status EXPIRADO/erro do /gerar mostram frases corretas', async () => {
    const onTrocarMetodo = vi.fn().mockResolvedValue(undefined);
    const onCancelar = vi.fn();

    fetch.mockImplementation((url) => {
      if (String(url).includes('/gerar')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ sessaoId: 's-exp', urlPublica: 'https://procedi.app/assinar/s-exp' }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ status: 'EXPIRADO' }),
      });
    });

    const { userEvent } = await import('@testing-library/user-event');
    const user = userEvent.setup();

    const { rerender } = render(
      <AguardandoPacienteModal
        open={true}
        onClose={vi.fn()}
        escolha={{ metodoCodigo: 'DISPOSITIVO_PROPRIO_REMOTO', canalCodigo: 'WHATSAPP' }}
        sessaoExternaPayload={{ termoAssinaturaId: 't-exp', telefonePaciente: '11999998888' }}
        onAssinaturaConcluida={vi.fn()}
        onCancelar={onCancelar}
        onTrocarMetodo={onTrocarMetodo}
      />,
    );

    expect(await screen.findByText('Sessão expirada')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tentar outro método' }));
    expect(onTrocarMetodo).toHaveBeenCalledTimes(1);
    expect(onCancelar).not.toHaveBeenCalled();

    fetch.mockResolvedValueOnce({
      ok: false,
      json: () => Promise.resolve({ message: 'Envio de link desabilitado para esta clínica' }),
    });
    rerender(
      <AguardandoPacienteModal
        open={true}
        onClose={vi.fn()}
        escolha={{ metodoCodigo: 'DISPOSITIVO_PROPRIO_REMOTO', canalCodigo: 'WHATSAPP' }}
        sessaoExternaPayload={{ termoAssinaturaId: 't-err', telefonePaciente: '11999998888' }}
        onAssinaturaConcluida={vi.fn()}
        onCancelar={onCancelar}
      />,
    );
    expect(await screen.findByText('Envio de link desabilitado para esta clínica')).toBeInTheDocument();
  });
});
