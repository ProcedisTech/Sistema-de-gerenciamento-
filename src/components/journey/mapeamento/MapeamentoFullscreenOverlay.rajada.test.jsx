import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { MapeamentoFullscreenOverlay } from './MapeamentoFullscreenOverlay.jsx';

vi.mock('../../../contexts/useToast.js', () => ({ useToast: () => ({ showToast: () => {} }) }));

class Barreira extends React.Component {
  state = { erro: null };
  static getDerivedStateFromError(erro) {
    return { erro };
  }
  render() {
    return this.state.erro ? <p data-erro>{String(this.state.erro.message)}</p> : this.props.children;
  }
}

// Espelha o MapaAplicacaoPanel: overlay fechado, SEM photos e SEM procedimentosIniciais.
function Pai() {
  const [texto, setTexto] = useState('');
  const usados = useMemo(() => [{ id: 'cat-1', nome: 'Botox', corHex: '#3b82f6' }], []);
  return (
    <div>
      <input data-desc value={texto} onChange={(e) => setTexto(e.target.value)} />
      <MapeamentoFullscreenOverlay open={false} scope="procedure" procedimentosUsados={usados} />
    </div>
  );
}

describe('MapeamentoFullscreenOverlay: rajada de digitação com overlay fechado', () => {
  afterEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    document.body.innerHTML = '';
  });

  it('60 letras seguidas não derrubam a tela com "Maximum update depth exceeded"', async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
    window.matchMedia ??= () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    });
    const erros = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...a) => erros.push(a.map(String).join(' ')));
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    root.render(
      <Barreira>
        <Pai />
      </Barreira>,
    );
    await new Promise((r) => setTimeout(r, 50));

    const input = host.querySelector('[data-desc]');
    if (!input) throw new Error(`montagem falhou: ${host.innerHTML} | ${erros.join(' | ').slice(0, 600)}`);
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    let valor = '';
    for (let i = 0; i < 60; i += 1) {
      valor += 'a';
      setter.call(input, valor);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await new Promise((r) => setTimeout(r, 100));

    const textoErros = erros.join('\n');
    spy.mockRestore();
    expect(host.querySelector('[data-erro]')).toBeNull();
    expect(textoErros).not.toMatch(/Maximum update depth/i);
    expect(host.querySelector('[data-desc]').value).toBe(valor);
    root.unmount();
  });
});
