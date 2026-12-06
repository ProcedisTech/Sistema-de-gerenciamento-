import React from 'react';
import { BarraSalvarConfig } from '../configuracoes/BarraSalvarConfig.jsx';

// Barra da ficha (06/12): a mesma barra do perfil de acesso, presa na janela, só Cancelar e Salvar.
// Cancelar sai da ficha; com alteração, quem chama abre o "Sair sem salvar?".
export function AnamneseDocSaveBar({ dirty, saving, editavel, onSave, onCancel }) {
  return (
    <BarraSalvarConfig
      sujo={dirty}
      salvando={saving}
      podeSalvar={editavel}
      rotuloSalvar="Salvar ficha"
      onSalvar={onSave}
      onCancelar={onCancel}
      cancelarSempreAtivo
      testId="anamnese-barra-salvar"
    />
  );
}
