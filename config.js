/* ================= CONFIGURAÇÃO CENTRALIZADA ================= */
/* Fonte única de regras de negócio e dados fixos da F5TEC.       */
(function (root) {
  "use strict";

  const CONFIG = Object.freeze({
    // ================= CONTATO =================
    // E.164 sem "+": 55 (BR) + 51 (DDD) + 9 (celular) + 8 dígitos.
    // Precisa ter 13 dígitos para o wa.me funcionar.
    numeroWhatsapp: "5551997371944",
    pix: "+55 51 99737 1944",
    cnpj: "023.349.620-31",
    telefoneContato: "(51) 99737-1944",
    enderecoEmpresa: "Arroio Seco - CEP 95585-000 - Arroio do Sal",

    // ================= SEGURANÇA =================
    // SHA-256 da senha de acesso às abas técnicas.
    // AVISO: SHA-256 puro NÃO é autenticação forte. O hash está público
    // no bundle e é rápido de quebrar se a senha for curta.
    // Use uma senha longa (12+ caracteres) ou migre para PBKDF2/bcrypt.
    senhaAbasHash: "07334386287751ba02a4588c1a0875dbd074a61bd9e6ab7c48d244eacd0c99e0",

    // ================= ARMAZENAMENTO LOCAL =================
    // O "v1" faz parte do nome da chave: trocar para "v2" força migração limpa.
    storageKey: "f5tec_os_history_v1",
    rascunhoKey: "f5tec_os_rascunho_v1",

    // ================= URLS =================
    // Base para gerar links de checkin (WhatsApp → técnico).
    // Se migrar para domínio próprio, atualizar aqui.
    urlBaseOficial: "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/",

    // ================= REGRAS FINANCEIRAS =================
    taxaDiagnostico: 50,

    // R$ por km rodado. Usado por `atualizarTaxaDeslocamento` (script.js).
    valorKm: 1,

    // Fallback quando a parcela não estiver na tabela (não deve ocorrer 1–18).
    taxaCartaoPadrao: 3.08,

    // Taxas de parcelamento do cartão de crédito (% sobre o total).
    // Referência: operadora padrão da loja. Revisar se mudar de maquininha.
    taxasParcelamento: Object.freeze({
      1: 3.08, 2: 10.74, 3: 12.09, 4: 12.45, 5: 14.76, 6: 15.01,
      7: 16.96, 8: 17.20, 9: 19.55, 10: 20.46, 11: 20.73, 12: 22.02,
      13: 23.13, 14: 24.25, 15: 25.36, 16: 26.48, 17: 27.59, 18: 28.70
    }),

    // ================= TEXTOS DE NEGÓCIO =================
    solucaoManutencaoCompleta: "Para funcionamento total e pleno do aparelho, deve-se fazer a manutenção por completa dos itens com falha ou defeito.",

    // Não existe tabela de preços no projeto: peças e serviços são
    // descritos pelo técnico, que informa o valor de cada item.
    // Apenas as taxas oficiais acima são fixas.

    // ================= STATUS DO HISTÓRICO =================
    // key   → texto exibido no card e nos filtros
    // badge → sufixo da classe CSS `status-<badge>` em style.css
    // Os objetos internos também são congelados para evitar mutação acidental.
    statusOS: Object.freeze([
      Object.freeze({ key: "Em Diagnóstico",  badge: "EmDiagnostico"  }),
      Object.freeze({ key: "Em Orçamento",    badge: "EmOrcamento"    }),
      Object.freeze({ key: "Aprovado",        badge: "Aprovado"       }),
      Object.freeze({ key: "Reprovado",       badge: "Reprovado"      }),
      Object.freeze({ key: "Aguardando Peça", badge: "AguardandoPeca" }),
      Object.freeze({ key: "Em Manutenção",   badge: "EmManutencao"   }),
      Object.freeze({ key: "Concluído",       badge: "Concluido"      })
    ])
  });

  root.F5TEC_CONFIG = CONFIG;
  if (typeof module === "object" && module.exports) module.exports = CONFIG;
})(typeof globalThis !== "undefined" ? globalThis : this);