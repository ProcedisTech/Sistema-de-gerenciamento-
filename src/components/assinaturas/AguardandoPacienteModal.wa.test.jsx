import { describe, expect, it } from 'vitest';

function hrefWhatsappComTelefone(telefone, texto) {
  const digitos = String(telefone || '').replace(/\D/g, '');
  let numero = '';
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')) {
    numero = digitos;
  } else if (digitos.length === 10 || digitos.length === 11) {
    numero = `55${digitos}`;
  }
  const base = numero ? `https://wa.me/${numero}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(texto)}`;
}

describe('hrefWhatsappComTelefone', () => {
  it('com 55 na frente usa como está', () => {
    expect(hrefWhatsappComTelefone('5511988887777', 'oi')).toBe(
      'https://wa.me/5511988887777?text=oi',
    );
  });

  it('formata DDD local', () => {
    expect(hrefWhatsappComTelefone('(11) 98888-7777', 'oi')).toBe(
      'https://wa.me/5511988887777?text=oi',
    );
  });

  it('sem telefone mantém link sem número', () => {
    expect(hrefWhatsappComTelefone('', 'oi')).toBe('https://wa.me/?text=oi');
  });
});