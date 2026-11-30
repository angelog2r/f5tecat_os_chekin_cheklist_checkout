/* ================= CONFIGURAÇÃO CENTRALIZADA ================= */
(function (root) {
  "use strict";

  const CONFIG = Object.freeze({
    // ================= CONTATO =================
    numeroWhatsapp: "5551997371944",
    pix: "+55 51 99737 1944",
    cnpj: "023.349.620-31",
    telefoneContato: "(51) 99737-1944",
    enderecoEmpresa: "Arroio Seco - CEP 95585-000 - Arroio do Sal",

    // ================= SEGURANÇA =================
    senhaAbasHash: "07334386287751ba02a4588c1a0875dbd074a61bd9e6ab7c48d244eacd0c99e0",

    // ================= ARMAZENAMENTO LOCAL =================
    storageKey: "f5tec_os_history_v1",
    rascunhoKey: "f5tec_os_rascunho_v1",

    // ================= URLS =================
    urlBaseOficial: "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/",
    linkAvaliacaoGoogle: "https://search.google.com/local/writereview?placeid=ChIJKU3iRYVrtGsRI8KpM0gRSqg&source=g.page.m._&laa=merchant-review-solicitation",

    // ================= REGRAS FINANCEIRAS =================
    taxaDiagnostico: 50,
    valorKm: 1,

    // Taxa fixa de deslocamento para clientes de Arroio do Sal.
    // Para clientes de outras cidades, aplica-se R$ valorKm por km
    // (considerando IDA e VOLTA — o app dobra automaticamente).
    taxaDeslocamentoArroioDoSal: 30,

    taxaCartaoPadrao: 3.08,

    taxasParcelamento: Object.freeze({
      1: 3.08, 2: 10.74, 3: 12.09, 4: 12.45, 5: 14.76, 6: 15.01,
      7: 16.96, 8: 17.20, 9: 19.55, 10: 20.46, 11: 20.73, 12: 22.02,
      13: 23.13, 14: 24.25, 15: 25.36, 16: 26.48, 17: 27.59, 18: 28.70
    }),

    // ================= TEXTOS DE NEGÓCIO =================
    solucaoManutencaoCompleta: "Para funcionamento total e pleno do aparelho, deve-se fazer a manutenção por completa dos itens com falha ou defeito.",

    // ================= STATUS DO HISTÓRICO =================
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