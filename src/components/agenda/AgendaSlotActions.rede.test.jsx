import React, { StrictMode } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { createHash } from "node:crypto";
import fs from "node:fs";
import process from "node:process";
import AgendaSlotActions from "./AgendaSlotActions.jsx";

/**
 * Rede de segurança (caixa-preta) do AgendaSlotActions: grava o que o original renderiza
 * (impressão digital do HTML por cenário) e o que cada botão faz ao clicar.
 * Gerar de novo: REDE_GERAR=1 (grava o JSON em REDE_SAIDA).
 */
const EXPECTED = /*__HASHES__*/ {
  "largo|pendente|agendamento|undefined|h": "e0351c440e2795c4",
  "largo|pendente|agendamento|true|h": "e0351c440e2795c4",
  "largo|pendente|agendamento|true|semh": "309ad1012fec1852",
  "largo|pendente|agendamento|false|h": "22a77649b6b872fc",
  "largo|pendente|bloqueio|undefined|h": "93d47204e537d990",
  "largo|pendente|bloqueio|true|h": "93d47204e537d990",
  "largo|pendente|bloqueio|true|semh": "93d47204e537d990",
  "largo|pendente|bloqueio|false|h": "93d47204e537d990",
  "largo|pendente|undefined|undefined|h": "e0351c440e2795c4",
  "largo|pendente|undefined|true|h": "e0351c440e2795c4",
  "largo|pendente|undefined|true|semh": "309ad1012fec1852",
  "largo|pendente|undefined|false|h": "22a77649b6b872fc",
  "largo|aguardando_confirmacao|agendamento|undefined|h": "e0351c440e2795c4",
  "largo|aguardando_confirmacao|agendamento|true|h": "e0351c440e2795c4",
  "largo|aguardando_confirmacao|agendamento|true|semh": "309ad1012fec1852",
  "largo|aguardando_confirmacao|agendamento|false|h": "22a77649b6b872fc",
  "largo|aguardando_confirmacao|bloqueio|undefined|h": "93d47204e537d990",
  "largo|aguardando_confirmacao|bloqueio|true|h": "93d47204e537d990",
  "largo|aguardando_confirmacao|bloqueio|true|semh": "93d47204e537d990",
  "largo|aguardando_confirmacao|bloqueio|false|h": "93d47204e537d990",
  "largo|aguardando_confirmacao|undefined|undefined|h": "e0351c440e2795c4",
  "largo|aguardando_confirmacao|undefined|true|h": "e0351c440e2795c4",
  "largo|aguardando_confirmacao|undefined|true|semh": "309ad1012fec1852",
  "largo|aguardando_confirmacao|undefined|false|h": "22a77649b6b872fc",
  "largo|confirmado|agendamento|undefined|h": "e0351c440e2795c4",
  "largo|confirmado|agendamento|true|h": "e0351c440e2795c4",
  "largo|confirmado|agendamento|true|semh": "309ad1012fec1852",
  "largo|confirmado|agendamento|false|h": "22a77649b6b872fc",
  "largo|confirmado|bloqueio|undefined|h": "93d47204e537d990",
  "largo|confirmado|bloqueio|true|h": "93d47204e537d990",
  "largo|confirmado|bloqueio|true|semh": "93d47204e537d990",
  "largo|confirmado|bloqueio|false|h": "93d47204e537d990",
  "largo|confirmado|undefined|undefined|h": "e0351c440e2795c4",
  "largo|confirmado|undefined|true|h": "e0351c440e2795c4",
  "largo|confirmado|undefined|true|semh": "309ad1012fec1852",
  "largo|confirmado|undefined|false|h": "22a77649b6b872fc",
  "largo|realizado|agendamento|undefined|h": "14b84dfa85c388b1",
  "largo|realizado|agendamento|true|h": "14b84dfa85c388b1",
  "largo|realizado|agendamento|true|semh": "0d647c20ae2e49a8",
  "largo|realizado|agendamento|false|h": "14b84dfa85c388b1",
  "largo|realizado|bloqueio|undefined|h": "7ddd4082f1f778e2",
  "largo|realizado|bloqueio|true|h": "7ddd4082f1f778e2",
  "largo|realizado|bloqueio|true|semh": "7ddd4082f1f778e2",
  "largo|realizado|bloqueio|false|h": "7ddd4082f1f778e2",
  "largo|realizado|undefined|undefined|h": "14b84dfa85c388b1",
  "largo|realizado|undefined|true|h": "14b84dfa85c388b1",
  "largo|realizado|undefined|true|semh": "0d647c20ae2e49a8",
  "largo|realizado|undefined|false|h": "14b84dfa85c388b1",
  "largo|cancelado|agendamento|undefined|h": "8f201accb7ce9d88",
  "largo|cancelado|agendamento|true|h": "8f201accb7ce9d88",
  "largo|cancelado|agendamento|true|semh": "8f201accb7ce9d88",
  "largo|cancelado|agendamento|false|h": "8f201accb7ce9d88",
  "largo|cancelado|bloqueio|undefined|h": "8f201accb7ce9d88",
  "largo|cancelado|bloqueio|true|h": "8f201accb7ce9d88",
  "largo|cancelado|bloqueio|true|semh": "8f201accb7ce9d88",
  "largo|cancelado|bloqueio|false|h": "8f201accb7ce9d88",
  "largo|cancelado|undefined|undefined|h": "8f201accb7ce9d88",
  "largo|cancelado|undefined|true|h": "8f201accb7ce9d88",
  "largo|cancelado|undefined|true|semh": "8f201accb7ce9d88",
  "largo|cancelado|undefined|false|h": "8f201accb7ce9d88",
  "largo|reagendado|agendamento|undefined|h": "0220173a0c140472",
  "largo|reagendado|agendamento|true|h": "0220173a0c140472",
  "largo|reagendado|agendamento|true|semh": "0220173a0c140472",
  "largo|reagendado|agendamento|false|h": "0220173a0c140472",
  "largo|reagendado|bloqueio|undefined|h": "3a92530b46726f23",
  "largo|reagendado|bloqueio|true|h": "3a92530b46726f23",
  "largo|reagendado|bloqueio|true|semh": "3a92530b46726f23",
  "largo|reagendado|bloqueio|false|h": "3a92530b46726f23",
  "largo|reagendado|undefined|undefined|h": "0220173a0c140472",
  "largo|reagendado|undefined|true|h": "0220173a0c140472",
  "largo|reagendado|undefined|true|semh": "0220173a0c140472",
  "largo|reagendado|undefined|false|h": "0220173a0c140472",
  "largo|outro|agendamento|undefined|h": "6f748b268e36dae5",
  "largo|outro|agendamento|true|h": "6f748b268e36dae5",
  "largo|outro|agendamento|true|semh": "6f748b268e36dae5",
  "largo|outro|agendamento|false|h": "6f748b268e36dae5",
  "largo|outro|bloqueio|undefined|h": "93d47204e537d990",
  "largo|outro|bloqueio|true|h": "93d47204e537d990",
  "largo|outro|bloqueio|true|semh": "93d47204e537d990",
  "largo|outro|bloqueio|false|h": "93d47204e537d990",
  "largo|outro|undefined|undefined|h": "6f748b268e36dae5",
  "largo|outro|undefined|true|h": "6f748b268e36dae5",
  "largo|outro|undefined|true|semh": "6f748b268e36dae5",
  "largo|outro|undefined|false|h": "6f748b268e36dae5",
  "largo|undefined|agendamento|undefined|h": "6f748b268e36dae5",
  "largo|undefined|agendamento|true|h": "6f748b268e36dae5",
  "largo|undefined|agendamento|true|semh": "6f748b268e36dae5",
  "largo|undefined|agendamento|false|h": "6f748b268e36dae5",
  "largo|undefined|bloqueio|undefined|h": "93d47204e537d990",
  "largo|undefined|bloqueio|true|h": "93d47204e537d990",
  "largo|undefined|bloqueio|true|semh": "93d47204e537d990",
  "largo|undefined|bloqueio|false|h": "93d47204e537d990",
  "largo|undefined|undefined|undefined|h": "6f748b268e36dae5",
  "largo|undefined|undefined|true|h": "6f748b268e36dae5",
  "largo|undefined|undefined|true|semh": "6f748b268e36dae5",
  "largo|undefined|undefined|false|h": "6f748b268e36dae5",
  "compacto|pendente|agendamento|undefined|h": "689904f8384104c1",
  "compacto|pendente|agendamento|true|h": "689904f8384104c1",
  "compacto|pendente|agendamento|true|semh": "7a01848502faa205",
  "compacto|pendente|agendamento|false|h": "6df373c89af3cb31",
  "compacto|pendente|bloqueio|undefined|h": "ab967dbeb06022ea",
  "compacto|pendente|bloqueio|true|h": "ab967dbeb06022ea",
  "compacto|pendente|bloqueio|true|semh": "ab967dbeb06022ea",
  "compacto|pendente|bloqueio|false|h": "ab967dbeb06022ea",
  "compacto|pendente|undefined|undefined|h": "689904f8384104c1",
  "compacto|pendente|undefined|true|h": "689904f8384104c1",
  "compacto|pendente|undefined|true|semh": "7a01848502faa205",
  "compacto|pendente|undefined|false|h": "6df373c89af3cb31",
  "compacto|aguardando_confirmacao|agendamento|undefined|h": "689904f8384104c1",
  "compacto|aguardando_confirmacao|agendamento|true|h": "689904f8384104c1",
  "compacto|aguardando_confirmacao|agendamento|true|semh": "7a01848502faa205",
  "compacto|aguardando_confirmacao|agendamento|false|h": "6df373c89af3cb31",
  "compacto|aguardando_confirmacao|bloqueio|undefined|h": "ab967dbeb06022ea",
  "compacto|aguardando_confirmacao|bloqueio|true|h": "ab967dbeb06022ea",
  "compacto|aguardando_confirmacao|bloqueio|true|semh": "ab967dbeb06022ea",
  "compacto|aguardando_confirmacao|bloqueio|false|h": "ab967dbeb06022ea",
  "compacto|aguardando_confirmacao|undefined|undefined|h": "689904f8384104c1",
  "compacto|aguardando_confirmacao|undefined|true|h": "689904f8384104c1",
  "compacto|aguardando_confirmacao|undefined|true|semh": "7a01848502faa205",
  "compacto|aguardando_confirmacao|undefined|false|h": "6df373c89af3cb31",
  "compacto|confirmado|agendamento|undefined|h": "689904f8384104c1",
  "compacto|confirmado|agendamento|true|h": "689904f8384104c1",
  "compacto|confirmado|agendamento|true|semh": "7a01848502faa205",
  "compacto|confirmado|agendamento|false|h": "6df373c89af3cb31",
  "compacto|confirmado|bloqueio|undefined|h": "ab967dbeb06022ea",
  "compacto|confirmado|bloqueio|true|h": "ab967dbeb06022ea",
  "compacto|confirmado|bloqueio|true|semh": "ab967dbeb06022ea",
  "compacto|confirmado|bloqueio|false|h": "ab967dbeb06022ea",
  "compacto|confirmado|undefined|undefined|h": "689904f8384104c1",
  "compacto|confirmado|undefined|true|h": "689904f8384104c1",
  "compacto|confirmado|undefined|true|semh": "7a01848502faa205",
  "compacto|confirmado|undefined|false|h": "6df373c89af3cb31",
  "compacto|realizado|agendamento|undefined|h": "885040b60ae2231f",
  "compacto|realizado|agendamento|true|h": "885040b60ae2231f",
  "compacto|realizado|agendamento|true|semh": "7eb806ddbfd1db0d",
  "compacto|realizado|agendamento|false|h": "885040b60ae2231f",
  "compacto|realizado|bloqueio|undefined|h": "ab967dbeb06022ea",
  "compacto|realizado|bloqueio|true|h": "ab967dbeb06022ea",
  "compacto|realizado|bloqueio|true|semh": "ab967dbeb06022ea",
  "compacto|realizado|bloqueio|false|h": "ab967dbeb06022ea",
  "compacto|realizado|undefined|undefined|h": "885040b60ae2231f",
  "compacto|realizado|undefined|true|h": "885040b60ae2231f",
  "compacto|realizado|undefined|true|semh": "7eb806ddbfd1db0d",
  "compacto|realizado|undefined|false|h": "885040b60ae2231f",
  "compacto|cancelado|agendamento|undefined|h": "7eb806ddbfd1db0d",
  "compacto|cancelado|agendamento|true|h": "7eb806ddbfd1db0d",
  "compacto|cancelado|agendamento|true|semh": "7eb806ddbfd1db0d",
  "compacto|cancelado|agendamento|false|h": "7eb806ddbfd1db0d",
  "compacto|cancelado|bloqueio|undefined|h": "7eb806ddbfd1db0d",
  "compacto|cancelado|bloqueio|true|h": "7eb806ddbfd1db0d",
  "compacto|cancelado|bloqueio|true|semh": "7eb806ddbfd1db0d",
  "compacto|cancelado|bloqueio|false|h": "7eb806ddbfd1db0d",
  "compacto|cancelado|undefined|undefined|h": "7eb806ddbfd1db0d",
  "compacto|cancelado|undefined|true|h": "7eb806ddbfd1db0d",
  "compacto|cancelado|undefined|true|semh": "7eb806ddbfd1db0d",
  "compacto|cancelado|undefined|false|h": "7eb806ddbfd1db0d",
  "compacto|reagendado|agendamento|undefined|h": "7eb806ddbfd1db0d",
  "compacto|reagendado|agendamento|true|h": "7eb806ddbfd1db0d",
  "compacto|reagendado|agendamento|true|semh": "7eb806ddbfd1db0d",
  "compacto|reagendado|agendamento|false|h": "7eb806ddbfd1db0d",
  "compacto|reagendado|bloqueio|undefined|h": "7eb806ddbfd1db0d",
  "compacto|reagendado|bloqueio|true|h": "7eb806ddbfd1db0d",
  "compacto|reagendado|bloqueio|true|semh": "7eb806ddbfd1db0d",
  "compacto|reagendado|bloqueio|false|h": "7eb806ddbfd1db0d",
  "compacto|reagendado|undefined|undefined|h": "7eb806ddbfd1db0d",
  "compacto|reagendado|undefined|true|h": "7eb806ddbfd1db0d",
  "compacto|reagendado|undefined|true|semh": "7eb806ddbfd1db0d",
  "compacto|reagendado|undefined|false|h": "7eb806ddbfd1db0d",
  "compacto|outro|agendamento|undefined|h": "7eb806ddbfd1db0d",
  "compacto|outro|agendamento|true|h": "7eb806ddbfd1db0d",
  "compacto|outro|agendamento|true|semh": "7eb806ddbfd1db0d",
  "compacto|outro|agendamento|false|h": "7eb806ddbfd1db0d",
  "compacto|outro|bloqueio|undefined|h": "ab967dbeb06022ea",
  "compacto|outro|bloqueio|true|h": "ab967dbeb06022ea",
  "compacto|outro|bloqueio|true|semh": "ab967dbeb06022ea",
  "compacto|outro|bloqueio|false|h": "ab967dbeb06022ea",
  "compacto|outro|undefined|undefined|h": "7eb806ddbfd1db0d",
  "compacto|outro|undefined|true|h": "7eb806ddbfd1db0d",
  "compacto|outro|undefined|true|semh": "7eb806ddbfd1db0d",
  "compacto|outro|undefined|false|h": "7eb806ddbfd1db0d",
  "compacto|undefined|agendamento|undefined|h": "7eb806ddbfd1db0d",
  "compacto|undefined|agendamento|true|h": "7eb806ddbfd1db0d",
  "compacto|undefined|agendamento|true|semh": "7eb806ddbfd1db0d",
  "compacto|undefined|agendamento|false|h": "7eb806ddbfd1db0d",
  "compacto|undefined|bloqueio|undefined|h": "ab967dbeb06022ea",
  "compacto|undefined|bloqueio|true|h": "ab967dbeb06022ea",
  "compacto|undefined|bloqueio|true|semh": "ab967dbeb06022ea",
  "compacto|undefined|bloqueio|false|h": "ab967dbeb06022ea",
  "compacto|undefined|undefined|undefined|h": "7eb806ddbfd1db0d",
  "compacto|undefined|undefined|true|h": "7eb806ddbfd1db0d",
  "compacto|undefined|undefined|true|semh": "7eb806ddbfd1db0d",
  "compacto|undefined|undefined|false|h": "7eb806ddbfd1db0d",
  "painel|pendente|agendamento|undefined|h": "e0351c440e2795c4",
  "painel|pendente|agendamento|true|h": "e0351c440e2795c4",
  "painel|pendente|agendamento|true|semh": "309ad1012fec1852",
  "painel|pendente|agendamento|false|h": "22a77649b6b872fc",
  "painel|pendente|bloqueio|undefined|h": "049f756bd780c712",
  "painel|pendente|bloqueio|true|h": "049f756bd780c712",
  "painel|pendente|bloqueio|true|semh": "049f756bd780c712",
  "painel|pendente|bloqueio|false|h": "049f756bd780c712",
  "painel|pendente|undefined|undefined|h": "e0351c440e2795c4",
  "painel|pendente|undefined|true|h": "e0351c440e2795c4",
  "painel|pendente|undefined|true|semh": "309ad1012fec1852",
  "painel|pendente|undefined|false|h": "22a77649b6b872fc",
  "painel|aguardando_confirmacao|agendamento|undefined|h": "e0351c440e2795c4",
  "painel|aguardando_confirmacao|agendamento|true|h": "e0351c440e2795c4",
  "painel|aguardando_confirmacao|agendamento|true|semh": "309ad1012fec1852",
  "painel|aguardando_confirmacao|agendamento|false|h": "22a77649b6b872fc",
  "painel|aguardando_confirmacao|bloqueio|undefined|h": "049f756bd780c712",
  "painel|aguardando_confirmacao|bloqueio|true|h": "049f756bd780c712",
  "painel|aguardando_confirmacao|bloqueio|true|semh": "049f756bd780c712",
  "painel|aguardando_confirmacao|bloqueio|false|h": "049f756bd780c712",
  "painel|aguardando_confirmacao|undefined|undefined|h": "e0351c440e2795c4",
  "painel|aguardando_confirmacao|undefined|true|h": "e0351c440e2795c4",
  "painel|aguardando_confirmacao|undefined|true|semh": "309ad1012fec1852",
  "painel|aguardando_confirmacao|undefined|false|h": "22a77649b6b872fc",
  "painel|confirmado|agendamento|undefined|h": "e0351c440e2795c4",
  "painel|confirmado|agendamento|true|h": "e0351c440e2795c4",
  "painel|confirmado|agendamento|true|semh": "309ad1012fec1852",
  "painel|confirmado|agendamento|false|h": "22a77649b6b872fc",
  "painel|confirmado|bloqueio|undefined|h": "049f756bd780c712",
  "painel|confirmado|bloqueio|true|h": "049f756bd780c712",
  "painel|confirmado|bloqueio|true|semh": "049f756bd780c712",
  "painel|confirmado|bloqueio|false|h": "049f756bd780c712",
  "painel|confirmado|undefined|undefined|h": "e0351c440e2795c4",
  "painel|confirmado|undefined|true|h": "e0351c440e2795c4",
  "painel|confirmado|undefined|true|semh": "309ad1012fec1852",
  "painel|confirmado|undefined|false|h": "22a77649b6b872fc",
  "painel|realizado|agendamento|undefined|h": "66d2d92ad81f80c5",
  "painel|realizado|agendamento|true|h": "66d2d92ad81f80c5",
  "painel|realizado|agendamento|true|semh": "6f748b268e36dae5",
  "painel|realizado|agendamento|false|h": "66d2d92ad81f80c5",
  "painel|realizado|bloqueio|undefined|h": "049f756bd780c712",
  "painel|realizado|bloqueio|true|h": "049f756bd780c712",
  "painel|realizado|bloqueio|true|semh": "049f756bd780c712",
  "painel|realizado|bloqueio|false|h": "049f756bd780c712",
  "painel|realizado|undefined|undefined|h": "66d2d92ad81f80c5",
  "painel|realizado|undefined|true|h": "66d2d92ad81f80c5",
  "painel|realizado|undefined|true|semh": "6f748b268e36dae5",
  "painel|realizado|undefined|false|h": "66d2d92ad81f80c5",
  "painel|cancelado|agendamento|undefined|h": "6f748b268e36dae5",
  "painel|cancelado|agendamento|true|h": "6f748b268e36dae5",
  "painel|cancelado|agendamento|true|semh": "6f748b268e36dae5",
  "painel|cancelado|agendamento|false|h": "6f748b268e36dae5",
  "painel|cancelado|bloqueio|undefined|h": "6f748b268e36dae5",
  "painel|cancelado|bloqueio|true|h": "6f748b268e36dae5",
  "painel|cancelado|bloqueio|true|semh": "6f748b268e36dae5",
  "painel|cancelado|bloqueio|false|h": "6f748b268e36dae5",
  "painel|cancelado|undefined|undefined|h": "6f748b268e36dae5",
  "painel|cancelado|undefined|true|h": "6f748b268e36dae5",
  "painel|cancelado|undefined|true|semh": "6f748b268e36dae5",
  "painel|cancelado|undefined|false|h": "6f748b268e36dae5",
  "painel|reagendado|agendamento|undefined|h": "6f748b268e36dae5",
  "painel|reagendado|agendamento|true|h": "6f748b268e36dae5",
  "painel|reagendado|agendamento|true|semh": "6f748b268e36dae5",
  "painel|reagendado|agendamento|false|h": "6f748b268e36dae5",
  "painel|reagendado|bloqueio|undefined|h": "6f748b268e36dae5",
  "painel|reagendado|bloqueio|true|h": "6f748b268e36dae5",
  "painel|reagendado|bloqueio|true|semh": "6f748b268e36dae5",
  "painel|reagendado|bloqueio|false|h": "6f748b268e36dae5",
  "painel|reagendado|undefined|undefined|h": "6f748b268e36dae5",
  "painel|reagendado|undefined|true|h": "6f748b268e36dae5",
  "painel|reagendado|undefined|true|semh": "6f748b268e36dae5",
  "painel|reagendado|undefined|false|h": "6f748b268e36dae5",
  "painel|outro|agendamento|undefined|h": "6f748b268e36dae5",
  "painel|outro|agendamento|true|h": "6f748b268e36dae5",
  "painel|outro|agendamento|true|semh": "6f748b268e36dae5",
  "painel|outro|agendamento|false|h": "6f748b268e36dae5",
  "painel|outro|bloqueio|undefined|h": "049f756bd780c712",
  "painel|outro|bloqueio|true|h": "049f756bd780c712",
  "painel|outro|bloqueio|true|semh": "049f756bd780c712",
  "painel|outro|bloqueio|false|h": "049f756bd780c712",
  "painel|outro|undefined|undefined|h": "6f748b268e36dae5",
  "painel|outro|undefined|true|h": "6f748b268e36dae5",
  "painel|outro|undefined|true|semh": "6f748b268e36dae5",
  "painel|outro|undefined|false|h": "6f748b268e36dae5",
  "painel|undefined|agendamento|undefined|h": "6f748b268e36dae5",
  "painel|undefined|agendamento|true|h": "6f748b268e36dae5",
  "painel|undefined|agendamento|true|semh": "6f748b268e36dae5",
  "painel|undefined|agendamento|false|h": "6f748b268e36dae5",
  "painel|undefined|bloqueio|undefined|h": "049f756bd780c712",
  "painel|undefined|bloqueio|true|h": "049f756bd780c712",
  "painel|undefined|bloqueio|true|semh": "049f756bd780c712",
  "painel|undefined|bloqueio|false|h": "049f756bd780c712",
  "painel|undefined|undefined|undefined|h": "6f748b268e36dae5",
  "painel|undefined|undefined|true|h": "6f748b268e36dae5",
  "painel|undefined|undefined|true|semh": "6f748b268e36dae5",
  "painel|undefined|undefined|false|h": "6f748b268e36dae5",
  "motivo|largo|cancelado|nome": "15cd438c9acf52dd",
  "motivo|largo|confirmado|nome": "309ad1012fec1852",
  "motivo|largo|cancelado|nome-espacos": "8f201accb7ce9d88",
  "motivo|largo|confirmado|nome-espacos": "309ad1012fec1852",
  "motivo|largo|cancelado|codigo": "60d383a615c74de0",
  "motivo|largo|confirmado|codigo": "309ad1012fec1852",
  "motivo|largo|cancelado|codigo-vazio": "8f201accb7ce9d88",
  "motivo|largo|confirmado|codigo-vazio": "309ad1012fec1852",
  "motivo|largo|cancelado|nome+codigo": "89165593f401f8db",
  "motivo|largo|confirmado|nome+codigo": "309ad1012fec1852",
  "motivo|largo|cancelado|noshow-codigo": "0f5c8a74365dc257",
  "motivo|largo|confirmado|noshow-codigo": "309ad1012fec1852",
  "motivo|largo|cancelado|noshow-codigo-caixa": "0f5c8a74365dc257",
  "motivo|largo|confirmado|noshow-codigo-caixa": "309ad1012fec1852",
  "motivo|largo|cancelado|noshow-obs": "0f5c8a74365dc257",
  "motivo|largo|confirmado|noshow-obs": "309ad1012fec1852",
  "motivo|largo|cancelado|noshow-obs-raw": "0f5c8a74365dc257",
  "motivo|largo|confirmado|noshow-obs-raw": "309ad1012fec1852",
  "motivo|largo|cancelado|noshow-obs-agend": "0f5c8a74365dc257",
  "motivo|largo|confirmado|noshow-obs-agend": "309ad1012fec1852",
  "motivo|largo|cancelado|noshow+nome": "0f5c8a74365dc257",
  "motivo|largo|confirmado|noshow+nome": "309ad1012fec1852",
  "motivo|largo|cancelado|raw-camel": "0f39e97f09610c87",
  "motivo|largo|confirmado|raw-camel": "309ad1012fec1852",
  "motivo|largo|cancelado|raw-snake": "0c98d8f7231c8968",
  "motivo|largo|confirmado|raw-snake": "309ad1012fec1852",
  "motivo|largo|cancelado|raw-slot-vence": "704966691ee675bd",
  "motivo|largo|confirmado|raw-slot-vence": "309ad1012fec1852",
  "motivo|largo|cancelado|linha-vence-raw": "c1c9494e2c89fbb7",
  "motivo|largo|confirmado|linha-vence-raw": "309ad1012fec1852",
  "motivo|largo|cancelado|nada": "8f201accb7ce9d88",
  "motivo|largo|confirmado|nada": "309ad1012fec1852",
  "disabled|largo|true": "77473940e10307e6",
  "disabled|largo|false": "e0351c440e2795c4",
  "sem-onMarcarRealizado|largo|confirmado|agendamento": "e0351c440e2795c4",
  "sem-onMarcarRealizado|largo|realizado|agendamento": "14b84dfa85c388b1",
  "sem-onMarcarRealizado|largo|confirmado|bloqueio": "93d47204e537d990",
  "sem-onMarcarNaoCompareceu|largo|confirmado|agendamento": "bdf4a84a717ca653",
  "sem-onMarcarNaoCompareceu|largo|realizado|agendamento": "14b84dfa85c388b1",
  "sem-onMarcarNaoCompareceu|largo|confirmado|bloqueio": "93d47204e537d990",
  "sem-onReagendar|largo|confirmado|agendamento": "b8692c696e407a23",
  "sem-onReagendar|largo|realizado|agendamento": "0d647c20ae2e49a8",
  "sem-onReagendar|largo|confirmado|bloqueio": "93d47204e537d990",
  "sem-onCancelar|largo|confirmado|agendamento": "c1471a3da599a1df",
  "sem-onCancelar|largo|realizado|agendamento": "14b84dfa85c388b1",
  "sem-onCancelar|largo|confirmado|bloqueio": "93d47204e537d990",
  "sem-onEnviarWhatsApp|largo|confirmado|agendamento": "e0351c440e2795c4",
  "sem-onEnviarWhatsApp|largo|realizado|agendamento": "14b84dfa85c388b1",
  "sem-onEnviarWhatsApp|largo|confirmado|bloqueio": "93d47204e537d990",
  "sem-onEnviarAnamnese|largo|confirmado|agendamento": "e0351c440e2795c4",
  "sem-onEnviarAnamnese|largo|realizado|agendamento": "14b84dfa85c388b1",
  "sem-onEnviarAnamnese|largo|confirmado|bloqueio": "93d47204e537d990",
  "sem-onRemoverBloqueio|largo|confirmado|agendamento": "e0351c440e2795c4",
  "sem-onRemoverBloqueio|largo|realizado|agendamento": "14b84dfa85c388b1",
  "sem-onRemoverBloqueio|largo|confirmado|bloqueio": "93d47204e537d990",
  "agenda-nula|largo": "6f748b268e36dae5",
  "agenda-ausente|largo": "6f748b268e36dae5",
  "tipo-caixa|largo": "049f756bd780c712",
  "status-realizado-reagendar|largo": "14b84dfa85c388b1",
  "motivo|compacto|cancelado|nome": "34f336ddf06c404b",
  "motivo|compacto|confirmado|nome": "7a01848502faa205",
  "motivo|compacto|cancelado|nome-espacos": "7eb806ddbfd1db0d",
  "motivo|compacto|confirmado|nome-espacos": "7a01848502faa205",
  "motivo|compacto|cancelado|codigo": "0fec5e6e45b1bf43",
  "motivo|compacto|confirmado|codigo": "7a01848502faa205",
  "motivo|compacto|cancelado|codigo-vazio": "7eb806ddbfd1db0d",
  "motivo|compacto|confirmado|codigo-vazio": "7a01848502faa205",
  "motivo|compacto|cancelado|nome+codigo": "adb207469d8101c5",
  "motivo|compacto|confirmado|nome+codigo": "7a01848502faa205",
  "motivo|compacto|cancelado|noshow-codigo": "0d6ba697f21c467c",
  "motivo|compacto|confirmado|noshow-codigo": "7a01848502faa205",
  "motivo|compacto|cancelado|noshow-codigo-caixa": "0d6ba697f21c467c",
  "motivo|compacto|confirmado|noshow-codigo-caixa": "7a01848502faa205",
  "motivo|compacto|cancelado|noshow-obs": "0d6ba697f21c467c",
  "motivo|compacto|confirmado|noshow-obs": "7a01848502faa205",
  "motivo|compacto|cancelado|noshow-obs-raw": "0d6ba697f21c467c",
  "motivo|compacto|confirmado|noshow-obs-raw": "7a01848502faa205",
  "motivo|compacto|cancelado|noshow-obs-agend": "0d6ba697f21c467c",
  "motivo|compacto|confirmado|noshow-obs-agend": "7a01848502faa205",
  "motivo|compacto|cancelado|noshow+nome": "0d6ba697f21c467c",
  "motivo|compacto|confirmado|noshow+nome": "7a01848502faa205",
  "motivo|compacto|cancelado|raw-camel": "789075d95c2e6390",
  "motivo|compacto|confirmado|raw-camel": "7a01848502faa205",
  "motivo|compacto|cancelado|raw-snake": "f1fedffb59a70168",
  "motivo|compacto|confirmado|raw-snake": "7a01848502faa205",
  "motivo|compacto|cancelado|raw-slot-vence": "d53950f34e0a3c8d",
  "motivo|compacto|confirmado|raw-slot-vence": "7a01848502faa205",
  "motivo|compacto|cancelado|linha-vence-raw": "41ffbb05f2dcbb71",
  "motivo|compacto|confirmado|linha-vence-raw": "7a01848502faa205",
  "motivo|compacto|cancelado|nada": "7eb806ddbfd1db0d",
  "motivo|compacto|confirmado|nada": "7a01848502faa205",
  "disabled|compacto|true": "46817a254a2ac208",
  "disabled|compacto|false": "689904f8384104c1",
  "sem-onMarcarRealizado|compacto|confirmado|agendamento": "689904f8384104c1",
  "sem-onMarcarRealizado|compacto|realizado|agendamento": "885040b60ae2231f",
  "sem-onMarcarRealizado|compacto|confirmado|bloqueio": "ab967dbeb06022ea",
  "sem-onMarcarNaoCompareceu|compacto|confirmado|agendamento":
    "16924c902e9cc2cd",
  "sem-onMarcarNaoCompareceu|compacto|realizado|agendamento":
    "885040b60ae2231f",
  "sem-onMarcarNaoCompareceu|compacto|confirmado|bloqueio": "ab967dbeb06022ea",
  "sem-onReagendar|compacto|confirmado|agendamento": "94ad9f31cd703e1d",
  "sem-onReagendar|compacto|realizado|agendamento": "7eb806ddbfd1db0d",
  "sem-onReagendar|compacto|confirmado|bloqueio": "ab967dbeb06022ea",
  "sem-onCancelar|compacto|confirmado|agendamento": "ecce18b9c96b6df8",
  "sem-onCancelar|compacto|realizado|agendamento": "885040b60ae2231f",
  "sem-onCancelar|compacto|confirmado|bloqueio": "ab967dbeb06022ea",
  "sem-onEnviarWhatsApp|compacto|confirmado|agendamento": "689904f8384104c1",
  "sem-onEnviarWhatsApp|compacto|realizado|agendamento": "885040b60ae2231f",
  "sem-onEnviarWhatsApp|compacto|confirmado|bloqueio": "ab967dbeb06022ea",
  "sem-onEnviarAnamnese|compacto|confirmado|agendamento": "689904f8384104c1",
  "sem-onEnviarAnamnese|compacto|realizado|agendamento": "885040b60ae2231f",
  "sem-onEnviarAnamnese|compacto|confirmado|bloqueio": "ab967dbeb06022ea",
  "sem-onRemoverBloqueio|compacto|confirmado|agendamento": "689904f8384104c1",
  "sem-onRemoverBloqueio|compacto|realizado|agendamento": "885040b60ae2231f",
  "sem-onRemoverBloqueio|compacto|confirmado|bloqueio": "ab967dbeb06022ea",
  "agenda-nula|compacto": "7eb806ddbfd1db0d",
  "agenda-ausente|compacto": "7eb806ddbfd1db0d",
  "tipo-caixa|compacto": "ab967dbeb06022ea",
  "status-realizado-reagendar|compacto": "885040b60ae2231f",
  "motivo|painel|cancelado|nome": "3cb97d4894f01ee7",
  "motivo|painel|confirmado|nome": "309ad1012fec1852",
  "motivo|painel|cancelado|nome-espacos": "6f748b268e36dae5",
  "motivo|painel|confirmado|nome-espacos": "309ad1012fec1852",
  "motivo|painel|cancelado|codigo": "611c6c2ce9af9a8a",
  "motivo|painel|confirmado|codigo": "309ad1012fec1852",
  "motivo|painel|cancelado|codigo-vazio": "6f748b268e36dae5",
  "motivo|painel|confirmado|codigo-vazio": "309ad1012fec1852",
  "motivo|painel|cancelado|nome+codigo": "327c30df4351f8f7",
  "motivo|painel|confirmado|nome+codigo": "309ad1012fec1852",
  "motivo|painel|cancelado|noshow-codigo": "881305ed563ac04e",
  "motivo|painel|confirmado|noshow-codigo": "309ad1012fec1852",
  "motivo|painel|cancelado|noshow-codigo-caixa": "881305ed563ac04e",
  "motivo|painel|confirmado|noshow-codigo-caixa": "309ad1012fec1852",
  "motivo|painel|cancelado|noshow-obs": "881305ed563ac04e",
  "motivo|painel|confirmado|noshow-obs": "309ad1012fec1852",
  "motivo|painel|cancelado|noshow-obs-raw": "881305ed563ac04e",
  "motivo|painel|confirmado|noshow-obs-raw": "309ad1012fec1852",
  "motivo|painel|cancelado|noshow-obs-agend": "881305ed563ac04e",
  "motivo|painel|confirmado|noshow-obs-agend": "309ad1012fec1852",
  "motivo|painel|cancelado|noshow+nome": "881305ed563ac04e",
  "motivo|painel|confirmado|noshow+nome": "309ad1012fec1852",
  "motivo|painel|cancelado|raw-camel": "e0809a9606d875eb",
  "motivo|painel|confirmado|raw-camel": "309ad1012fec1852",
  "motivo|painel|cancelado|raw-snake": "57962b1bb73bccb3",
  "motivo|painel|confirmado|raw-snake": "309ad1012fec1852",
  "motivo|painel|cancelado|raw-slot-vence": "cf50ed85676b03b7",
  "motivo|painel|confirmado|raw-slot-vence": "309ad1012fec1852",
  "motivo|painel|cancelado|linha-vence-raw": "d7dee7b7573c1e8a",
  "motivo|painel|confirmado|linha-vence-raw": "309ad1012fec1852",
  "motivo|painel|cancelado|nada": "6f748b268e36dae5",
  "motivo|painel|confirmado|nada": "309ad1012fec1852",
  "disabled|painel|true": "77473940e10307e6",
  "disabled|painel|false": "e0351c440e2795c4",
  "sem-onMarcarRealizado|painel|confirmado|agendamento": "e0351c440e2795c4",
  "sem-onMarcarRealizado|painel|realizado|agendamento": "66d2d92ad81f80c5",
  "sem-onMarcarRealizado|painel|confirmado|bloqueio": "049f756bd780c712",
  "sem-onMarcarNaoCompareceu|painel|confirmado|agendamento": "bdf4a84a717ca653",
  "sem-onMarcarNaoCompareceu|painel|realizado|agendamento": "66d2d92ad81f80c5",
  "sem-onMarcarNaoCompareceu|painel|confirmado|bloqueio": "049f756bd780c712",
  "sem-onReagendar|painel|confirmado|agendamento": "b8692c696e407a23",
  "sem-onReagendar|painel|realizado|agendamento": "6f748b268e36dae5",
  "sem-onReagendar|painel|confirmado|bloqueio": "049f756bd780c712",
  "sem-onCancelar|painel|confirmado|agendamento": "c1471a3da599a1df",
  "sem-onCancelar|painel|realizado|agendamento": "66d2d92ad81f80c5",
  "sem-onCancelar|painel|confirmado|bloqueio": "049f756bd780c712",
  "sem-onEnviarWhatsApp|painel|confirmado|agendamento": "e0351c440e2795c4",
  "sem-onEnviarWhatsApp|painel|realizado|agendamento": "66d2d92ad81f80c5",
  "sem-onEnviarWhatsApp|painel|confirmado|bloqueio": "049f756bd780c712",
  "sem-onEnviarAnamnese|painel|confirmado|agendamento": "e0351c440e2795c4",
  "sem-onEnviarAnamnese|painel|realizado|agendamento": "66d2d92ad81f80c5",
  "sem-onEnviarAnamnese|painel|confirmado|bloqueio": "049f756bd780c712",
  "sem-onRemoverBloqueio|painel|confirmado|agendamento": "e0351c440e2795c4",
  "sem-onRemoverBloqueio|painel|realizado|agendamento": "66d2d92ad81f80c5",
  "sem-onRemoverBloqueio|painel|confirmado|bloqueio": "049f756bd780c712",
  "agenda-nula|painel": "6f748b268e36dae5",
  "agenda-ausente|painel": "6f748b268e36dae5",
  "tipo-caixa|painel": "049f756bd780c712",
  "status-realizado-reagendar|painel": "66d2d92ad81f80c5",
};

const DESENHOS = {
  largo: {},
  compacto: { compact: true },
  painel: { panel: true },
};
const STATUS = [
  "pendente",
  "aguardando_confirmacao",
  "confirmado",
  "realizado",
  "cancelado",
  "reagendado",
  "outro",
  undefined,
];
const TIPOS = ["agendamento", "bloqueio", undefined];
const CANCELAR = [undefined, true, false];

function handlers() {
  return {
    onMarcarRealizado: vi.fn(),
    onMarcarNaoCompareceu: vi.fn(),
    onReagendar: vi.fn(),
    onCancelar: vi.fn(),
    onEnviarWhatsApp: vi.fn(),
    onEnviarAnamnese: vi.fn(),
    onRemoverBloqueio: vi.fn(),
  };
}

const sha = (s) => createHash("sha256").update(s).digest("hex").slice(0, 16);

function html(props) {
  const { container, unmount } = render(<AgendaSlotActions {...props} />);
  const out = container.innerHTML;
  unmount();
  return out;
}

function botoes(container) {
  return Array.from(container.querySelectorAll("button")).map((b) => ({
    type: b.getAttribute("type"),
    title: b.getAttribute("title"),
    aria: b.getAttribute("aria-label"),
    texto: b.textContent,
    disabled: b.disabled,
    classes: b.getAttribute("class"),
    icone:
      (b.querySelector("svg")?.getAttribute("class") || "")
        .split(" ")
        .find((c) => c.startsWith("lucide-") && c !== "lucide") || null,
    iconeAria: b.querySelector("svg")?.getAttribute("aria-hidden") ?? null,
  }));
}

const cenarios = [];
for (const [nd, extra] of Object.entries(DESENHOS)) {
  for (const status of STATUS) {
    for (const tipo of TIPOS) {
      for (const canCancelar of CANCELAR) {
        for (const comH of [true, false]) {
          if (!comH && canCancelar !== true) continue;
          const props = { agenda: { status, tipo }, ...extra };
          if (canCancelar !== undefined) props.canCancelar = canCancelar;
          cenarios.push({
            key: `${nd}|${status}|${tipo}|${canCancelar}|${comH ? "h" : "semh"}`,
            props,
            comH,
          });
        }
      }
    }
  }
}

const motivos = {
  nome: { motivoCancelamentoNome: "Paciente desistiu" },
  "nome-espacos": { motivoCancelamentoNome: "   " },
  codigo: { motivoCancelamentoCodigo: " outro_motivo " },
  "codigo-vazio": { motivoCancelamentoCodigo: "   " },
  "nome+codigo": {
    motivoCancelamentoNome: "Nome X",
    motivoCancelamentoCodigo: "cod_y",
  },
  "noshow-codigo": { motivoCancelamentoCodigo: "paciente_nao_compareceu" },
  "noshow-codigo-caixa": {
    motivoCancelamentoCodigo: " PACIENTE_NAO_COMPARECEU ",
  },
  "noshow-obs": { observacao: "[Não compareceu] sem aviso" },
  "noshow-obs-raw": { rawSlot: { observacao: "[Não compareceu]" } },
  "noshow-obs-agend": { rawAgendamento: { observacao: " [Não compareceu]" } },
  "noshow+nome": {
    motivoCancelamentoNome: "Nome Z",
    observacao: "[Não compareceu]",
  },
  "raw-camel": {
    rawSlot: {
      motivoCancelamentoNome: "Raw camel",
      motivoCancelamentoCodigo: "rc",
    },
  },
  "raw-snake": {
    rawAgendamento: {
      motivo_cancelamento_nome: "Raw snake",
      motivo_cancelamento_codigo: "rs",
    },
  },
  "raw-slot-vence": {
    rawSlot: { motivoCancelamentoNome: "Do slot" },
    rawAgendamento: { motivoCancelamentoNome: "Do agendamento" },
  },
  "linha-vence-raw": {
    motivoCancelamentoNome: "Da linha",
    rawSlot: { motivoCancelamentoNome: "Do slot" },
  },
  nada: {},
};
for (const [nd, extra] of Object.entries(DESENHOS)) {
  for (const [nm, row] of Object.entries(motivos)) {
    for (const status of ["cancelado", "confirmado"]) {
      cenarios.push({
        key: `motivo|${nd}|${status}|${nm}`,
        props: {
          agenda: { status, tipo: "agendamento", ...row },
          canCancelar: true,
          ...extra,
        },
        comH: false,
      });
    }
  }
  for (const disabled of [true, false]) {
    cenarios.push({
      key: `disabled|${nd}|${disabled}`,
      props: {
        agenda: { status: "confirmado", tipo: "agendamento" },
        canCancelar: true,
        disabled,
        ...extra,
      },
      comH: true,
    });
  }
  for (const falta of Object.keys(handlers())) {
    for (const [st, tp] of [
      ["confirmado", "agendamento"],
      ["realizado", "agendamento"],
      ["confirmado", "bloqueio"],
    ]) {
      cenarios.push({
        key: `sem-${falta}|${nd}|${st}|${tp}`,
        props: {
          agenda: { status: st, tipo: tp },
          canCancelar: true,
          ...extra,
        },
        comH: true,
        falta,
      });
    }
  }
  cenarios.push({
    key: `agenda-nula|${nd}`,
    props: { agenda: null, ...extra },
    comH: true,
  });
  cenarios.push({
    key: `agenda-ausente|${nd}`,
    props: { ...extra },
    comH: true,
  });
  cenarios.push({
    key: `tipo-caixa|${nd}`,
    props: {
      agenda: { status: "confirmado", tipo: "BLOQUEIO" },
      canCancelar: true,
      ...extra,
    },
    comH: true,
  });
  cenarios.push({
    key: `status-realizado-reagendar|${nd}`,
    props: {
      agenda: { status: "realizado", tipo: "agendamento" },
      canCancelar: true,
      ...extra,
    },
    comH: true,
  });
}

describe("AgendaSlotActions — rede: impressão digital por cenário", () => {
  it("tem cenários", () => {
    expect(cenarios.length).toBeGreaterThan(300);
  });

  const gerado = {};
  for (const c of cenarios) {
    it(`cenário ${c.key}`, () => {
      const props = { ...c.props, ...(c.comH ? handlers() : {}) };
      if (c.falta) delete props[c.falta];
      const h = html(props);
      gerado[c.key] = sha(h);
      if (process.env.REDE_GERAR) return;
      expect(sha(h), c.key).toBe(EXPECTED[c.key]);
    });
  }

  it("grava (só no modo gerar)", () => {
    if (!process.env.REDE_GERAR) return;
    fs.writeFileSync(process.env.REDE_SAIDA, JSON.stringify(gerado, null, 1));
  });
});

describe("AgendaSlotActions — rede: botões (ordem, título, aria-label, texto, classes)", () => {
  const TEAL = "bg-teal-50 text-teal-800 hover:bg-teal-100";
  const todos = () => ({ ...handlers(), canCancelar: true });

  it("largo, confirmado, canCancelar: ordem e atributos", () => {
    const { container } = render(
      <AgendaSlotActions
        agenda={{ status: "confirmado", tipo: "agendamento" }}
        {...todos()}
      />,
    );
    const b = botoes(container);
    expect(b.map((x) => x.title)).toEqual([
      "Marcar não compareceu (no-show)",
      "Enviar confirmação via WhatsApp",
      "Enviar link da Anamnese via WhatsApp",
      "Reagendar",
      "Cancelar agendamento",
    ]);
    expect(b.map((x) => x.texto)).toEqual([
      "Não compareceu",
      "WhatsApp",
      "Anamnese",
      "Reagendar",
      "Cancelar",
    ]);
    expect(
      b.every(
        (x) => x.type === "button" && x.aria === null && x.disabled === false,
      ),
    ).toBe(true);
    expect(b[2].classes).toContain(TEAL);
    expect(b[2].classes).toContain("px-2 py-1 text-xs font-medium");
    expect(b.map((x) => x.icone)).toEqual([
      "lucide-user-x",
      "lucide-message-circle",
      "lucide-file-text",
      "lucide-calendar",
      "lucide-circle-x",
    ]);
    expect(container.firstChild.className).toBe("flex flex-col gap-1.5");
  });

  it("compacto, confirmado, canCancelar: aria-label igual ao título, sem texto, ícones aria-hidden", () => {
    const { container } = render(
      <AgendaSlotActions
        compact
        agenda={{ status: "confirmado", tipo: "agendamento" }}
        {...todos()}
      />,
    );
    const b = botoes(container);
    expect(b.map((x) => x.aria)).toEqual([
      "Marcar não compareceu (no-show)",
      "Enviar confirmação via WhatsApp",
      "Enviar link da Anamnese via WhatsApp",
      "Reagendar",
      "Cancelar agendamento",
    ]);
    expect(b.map((x) => x.title)).toEqual(b.map((x) => x.aria));
    expect(b.every((x) => x.texto === "" && x.iconeAria === "true")).toBe(true);
    expect(b[2].classes).toContain(TEAL);
    expect(b[2].classes).toContain("p-1.5");
    expect(container.firstChild.className).toBe(
      "flex flex-wrap items-center gap-1",
    );
  });

  it("painel, confirmado, canCancelar: mesmos botões do largo, com o wrapper de painel", () => {
    const { container } = render(
      <AgendaSlotActions
        panel
        agenda={{ status: "confirmado", tipo: "agendamento" }}
        {...todos()}
      />,
    );
    const b = botoes(container);
    expect(b.map((x) => x.texto)).toEqual([
      "Não compareceu",
      "WhatsApp",
      "Anamnese",
      "Reagendar",
      "Cancelar",
    ]);
    expect(b.every((x) => x.aria === null)).toBe(true);
    expect(container.firstChild.className).toBe("flex flex-col gap-1.5");
  });

  it("compacto vence painel quando os dois vêm ligados? (grava o que o original faz)", () => {
    const { container } = render(
      <AgendaSlotActions
        panel
        compact
        agenda={{ status: "confirmado", tipo: "agendamento" }}
        {...todos()}
      />,
    );
    const b = botoes(container);
    // painel é testado antes de compacto no original: sai o desenho de painel (com texto, sem aria-label)
    expect(b.every((x) => x.aria === null && x.texto !== "")).toBe(true);
  });

  it("canCancelar omitido: vale como permitido (Cancelar e Não compareceu aparecem com os callbacks)", () => {
    for (const extra of [{}, { compact: true }, { panel: true }]) {
      const { container, unmount } = render(
        <AgendaSlotActions
          agenda={{ status: "confirmado", tipo: "agendamento" }}
          {...handlers()}
          {...extra}
        />,
      );
      expect(botoes(container).map((x) => x.title)).toEqual([
        "Marcar não compareceu (no-show)",
        "Enviar confirmação via WhatsApp",
        "Enviar link da Anamnese via WhatsApp",
        "Reagendar",
        "Cancelar agendamento",
      ]);
      unmount();
    }
  });

  it("sem callbacks nenhum: só WhatsApp e Anamnese (os outros dependem do callback)", () => {
    const { container } = render(
      <AgendaSlotActions
        agenda={{ status: "confirmado", tipo: "agendamento" }}
        canCancelar
      />,
    );
    expect(botoes(container).map((x) => x.texto)).toEqual([
      "WhatsApp",
      "Anamnese",
    ]);
  });

  it("canCancelar={false}: Cancelar e Não compareceu somem nos três desenhos; o resto fica", () => {
    for (const extra of [{}, { compact: true }, { panel: true }]) {
      const { container, unmount } = render(
        <AgendaSlotActions
          canCancelar={false}
          agenda={{ status: "pendente", tipo: "agendamento" }}
          {...handlers()}
          {...extra}
        />,
      );
      expect(botoes(container).map((x) => x.title)).toEqual([
        "Enviar confirmação via WhatsApp",
        "Enviar link da Anamnese via WhatsApp",
        "Reagendar",
      ]);
      unmount();
    }
  });

  it("Anamnese só nos status pendente, aguardando_confirmacao e confirmado", () => {
    for (const st of ["pendente", "aguardando_confirmacao", "confirmado"]) {
      for (const extra of [{}, { compact: true }, { panel: true }]) {
        const { container, unmount } = render(
          <AgendaSlotActions
            agenda={{ status: st, tipo: "agendamento" }}
            canCancelar
            {...handlers()}
            {...extra}
          />,
        );
        expect(
          botoes(container).some(
            (x) => x.title === "Enviar link da Anamnese via WhatsApp",
          ),
          `${st}`,
        ).toBe(true);
        unmount();
      }
    }
    for (const st of [
      "realizado",
      "cancelado",
      "reagendado",
      "outro",
      undefined,
    ]) {
      for (const tipo of ["agendamento", "bloqueio"]) {
        const { container, unmount } = render(
          <AgendaSlotActions
            agenda={{ status: st, tipo }}
            canCancelar
            {...handlers()}
          />,
        );
        expect(
          botoes(container).some(
            (x) => x.title === "Enviar link da Anamnese via WhatsApp",
          ),
        ).toBe(false);
        unmount();
      }
    }
  });

  it("Anamnese aparece mesmo sem o callback (o botão não depende do handler)", () => {
    const { container } = render(
      <AgendaSlotActions
        agenda={{ status: "confirmado", tipo: "agendamento" }}
      />,
    );
    expect(botoes(container).map((x) => x.texto)).toEqual([
      "WhatsApp",
      "Anamnese",
    ]);
  });

  it("Reagendar depende do callback; Realizado nunca aparece (visibilidade manda)", () => {
    const { container } = render(
      <AgendaSlotActions
        agenda={{ status: "realizado", tipo: "agendamento" }}
        canCancelar
        onReagendar={vi.fn()}
      />,
    );
    expect(botoes(container).map((x) => x.texto)).toEqual(["Reagendar"]);
    const sem = render(
      <AgendaSlotActions
        agenda={{ status: "realizado", tipo: "agendamento" }}
        canCancelar
      />,
    );
    expect(botoes(sem.container)).toEqual([]);
  });

  it('bloqueio: só "Remover bloqueio" (largo, compacto e painel), com texto de horário bloqueado no largo', () => {
    const l = render(
      <AgendaSlotActions
        agenda={{ status: "confirmado", tipo: "bloqueio" }}
        canCancelar
        {...handlers()}
      />,
    );
    expect(botoes(l.container).map((x) => x.texto)).toEqual([
      "Remover bloqueio",
    ]);
    expect(l.container.textContent).toContain("Horário bloqueado");
    l.unmount();
    const c = render(
      <AgendaSlotActions
        compact
        agenda={{ status: "confirmado", tipo: "bloqueio" }}
        canCancelar
        {...handlers()}
      />,
    );
    expect(botoes(c.container).map((x) => x.aria)).toEqual([
      "Remover bloqueio",
    ]);
    c.unmount();
    const p = render(
      <AgendaSlotActions
        panel
        agenda={{ status: "confirmado", tipo: "bloqueio" }}
        canCancelar
        {...handlers()}
      />,
    );
    expect(botoes(p.container).map((x) => x.title)).toEqual([
      "Remover bloqueio",
    ]);
    expect(p.container.textContent).not.toContain("Horário bloqueado");
  });

  it("textos de estado no desenho largo", () => {
    const r = (status, extra = {}) => {
      const { container, unmount } = render(
        <AgendaSlotActions
          agenda={{ status, tipo: "agendamento", ...extra }}
        />,
      );
      const t = container.textContent;
      unmount();
      return t;
    };
    expect(r("realizado")).toBe("Atendimento finalizado");
    expect(r("cancelado")).toBe("Cancelado");
    expect(r("cancelado", { observacao: "[Não compareceu]" })).toContain(
      "Cancelado — no-show",
    );
    expect(r("reagendado")).toBe("Reagendado");
    expect(
      r("cancelado", { motivoCancelamentoNome: "Mudou de ideia" }),
    ).toContain("Motivo: Mudou de ideia");
    expect(r("cancelado", { motivoCancelamentoCodigo: " cod " })).toContain(
      "Motivo: cod",
    );
    expect(r("cancelado", { observacao: "[Não compareceu]" })).toContain(
      "Motivo: Não compareceu (no-show)",
    );
  });

  it("motivo no compacto (botão de info com title e aria-label) e no painel (selo com title)", () => {
    const { container } = render(
      <AgendaSlotActions
        compact
        agenda={{
          status: "cancelado",
          tipo: "agendamento",
          motivoCancelamentoNome: "Viagem",
        }}
      />,
    );
    const b = botoes(container);
    expect(b).toHaveLength(1);
    expect(b[0].title).toBe("Motivo: Viagem");
    expect(b[0].aria).toBe("Motivo: Viagem");
    expect(b[0].icone).toBe("lucide-info");
    expect(b[0].iconeAria).toBe("true");
    const p = render(
      <AgendaSlotActions
        panel
        agenda={{
          status: "cancelado",
          tipo: "agendamento",
          motivoCancelamentoNome: "Viagem",
        }}
      />,
    );
    const sel = p.container.querySelector("span[title]");
    expect(sel.getAttribute("title")).toBe("Motivo: Viagem");
    expect(sel.textContent).toBe("Viagem");
    expect(sel.className).toContain("truncate");
  });
});

describe("AgendaSlotActions — rede: cliques e callbacks", () => {
  const CASOS = [
    ["Marcar não compareceu (no-show)", "onMarcarNaoCompareceu"],
    ["Enviar confirmação via WhatsApp", "onEnviarWhatsApp"],
    ["Enviar link da Anamnese via WhatsApp", "onEnviarAnamnese"],
    ["Reagendar", "onReagendar"],
    ["Cancelar agendamento", "onCancelar"],
  ];

  for (const [nd, extra] of Object.entries(DESENHOS)) {
    for (const [titulo, prop] of CASOS) {
      it(`${nd}: clicar em "${titulo}" chama ${prop} uma vez (e só ele), com o evento`, () => {
        const h = handlers();
        render(
          <AgendaSlotActions
            agenda={{ status: "confirmado", tipo: "agendamento" }}
            canCancelar
            {...h}
            {...extra}
          />,
        );
        fireEvent.click(screen.getByTitle(titulo));
        for (const k of Object.keys(h))
          expect(h[k], `${nd}/${prop}/${k}`).toHaveBeenCalledTimes(
            k === prop ? 1 : 0,
          );
        expect(h[prop].mock.calls[0]).toHaveLength(1);
        expect(h[prop].mock.calls[0][0]).toMatchObject({ type: "click" });
        cleanup();
      });

      it(`${nd}: StrictMode, clicar em "${titulo}" conta 1`, () => {
        const h = handlers();
        render(
          <StrictMode>
            <AgendaSlotActions
              agenda={{ status: "confirmado", tipo: "agendamento" }}
              canCancelar
              {...h}
              {...extra}
            />
          </StrictMode>,
        );
        fireEvent.click(screen.getByTitle(titulo));
        expect(h[prop]).toHaveBeenCalledTimes(1);
        cleanup();
      });
    }

    it(`${nd}: Remover bloqueio chama onRemoverBloqueio uma vez (StrictMode)`, () => {
      const h = handlers();
      render(
        <StrictMode>
          <AgendaSlotActions
            agenda={{ status: "confirmado", tipo: "bloqueio" }}
            {...h}
            {...extra}
          />
        </StrictMode>,
      );
      fireEvent.click(screen.getByTitle("Remover bloqueio"));
      expect(h.onRemoverBloqueio).toHaveBeenCalledTimes(1);
      expect(h.onRemoverBloqueio.mock.calls[0][0]).toMatchObject({
        type: "click",
      });
      cleanup();
    });

    it(`${nd}: disabled trava todos os botões e o clique não chama nada`, () => {
      const h = handlers();
      const { container } = render(
        <AgendaSlotActions
          disabled
          agenda={{ status: "confirmado", tipo: "agendamento" }}
          canCancelar
          {...h}
          {...extra}
        />,
      );
      const b = botoes(container);
      expect(b).toHaveLength(5);
      expect(b.every((x) => x.disabled)).toBe(true);
      container.querySelectorAll("button").forEach((el) => fireEvent.click(el));
      for (const k of Object.keys(h)) expect(h[k]).not.toHaveBeenCalled();
      cleanup();
    });

    it(`${nd}: clicar na Anamnese sem callback não quebra`, () => {
      render(
        <AgendaSlotActions
          agenda={{ status: "confirmado", tipo: "agendamento" }}
          {...extra}
        />,
      );
      expect(() =>
        fireEvent.click(
          screen.getByTitle("Enviar link da Anamnese via WhatsApp"),
        ),
      ).not.toThrow();
      cleanup();
    });
  }

  it("clique no botão de motivo (compacto) não chama nenhum callback", () => {
    const h = handlers();
    render(
      <AgendaSlotActions
        compact
        agenda={{
          status: "cancelado",
          tipo: "agendamento",
          motivoCancelamentoNome: "X",
        }}
        {...h}
      />,
    );
    fireEvent.click(screen.getByTitle("Motivo: X"));
    for (const k of Object.keys(h)) expect(h[k]).not.toHaveBeenCalled();
  });
});
