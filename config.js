/* ================= CONFIGURAÇÃO CENTRALIZADA ================= */
/* Fonte única de regras de negócio e dados fixos da F5TEC.       */
(function (root) {
  "use strict";

  const CONFIG = Object.freeze({
    // Contato
    numeroWhatsapp: "555197371944",
    pix: "+55 51 99737 1944",
    cnpj: "023.349.620-31",
    telefoneContato: "(51) 9737-1944",
    enderecoEmpresa: "Arroio Seco - CEP 95585-000 - Arroio do Sal",

    // Acesso às abas técnicas: SHA-256 da senha (não guardar a senha em claro).
    senhaAbasHash: "07334386287751ba02a4588c1a0875dbd074a61bd9e6ab7c48d244eacd0c99e0",

    // Armazenamento local
    storageKey: "f5tec_os_history_v1",
    rascunhoKey: "f5tec_os_rascunho_v1",

    // Links
    urlBaseOficial: "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/",

    // Regras financeiras
    taxaDiagnostico: 50,
    valorKm: 1,
    taxaCartaoPadrao: 3.08,
    taxasParcelamento: Object.freeze({
      1: 3.08, 2: 10.74, 3: 12.09, 4: 12.45, 5: 14.76, 6: 15.01,
      7: 16.96, 8: 17.20, 9: 19.55, 10: 20.46, 11: 20.73, 12: 22.02,
      13: 23.13, 14: 24.25, 15: 25.36, 16: 26.48, 17: 27.59, 18: 28.70
    }),

    // Texto padrão da mão de obra na solução recomendada.
    solucaoManutencaoCompleta: "Para funcionamento total e pleno do aparelho, deve-se fazer a manutenção por completa dos itens com falha ou defeito.",

    // Não existe tabela de preços no projeto: peças e serviços são
    // descritos pelo técnico, que informa o valor de cada item.
    // Apenas as taxas oficiais acima são fixas.

    // Status do histórico
    statusOS: Object.freeze([
      { key: "Em Diagnóstico", badge: "EmDiagnostico" },
      { key: "Em Orçamento", badge: "EmOrcamento" },
      { key: "Aprovado", badge: "Aprovado" },
      { key: "Reprovado", badge: "Negada" },
      { key: "Aguardando Peça", badge: "AguardandoPeca" },
      { key: "Em Manutenção", badge: "EmManutencao" },
      { key: "Concluído", badge: "Concluido" }
    ])
  });

  root.F5TEC_CONFIG = CONFIG;
  if (typeof module === "object" && module.exports) module.exports = CONFIG;
})(typeof globalThis !== "undefined" ? globalThis : this);
