function fixture(status = "Check-out Concluído") {
  const foto = "data:image/jpeg;base64,YWJj";
  return {
    numero: "2026-0001",
    status,
    criadoEm: "2026-11-01T10:00:00Z",
    atualizadoEm: "2026-11-03T10:00:00Z",
    cliente: {
      nome: "Cliente sintético",
      cpf: "0",
      telefone: "(51) 99999-0000",
      telefoneAdicional: "",
    },
    aparelho: {
      marca: "Marca",
      modelo: "Modelo",
      cor: "Preto",
      tipo: "Smartphone",
    },
    diagnostico: { statusReparo: "Cancelamento", solucaoCustom: "Sem reparo" },
    pagamento: { forma: "PIX", total: 50 },
    registros: [],
    workflow: { confirmacaoRecebimentoExplicita: true, aparelhoRecebido: true },
    checkout: {
      financeiroAprovado: true,
      laudoSaidaEnviado: true,
      aparelhoTestado: false,
      confirmacaoAparelhoTestado: "Não",
      servicosRealizados: "Devolução sem reparo",
      tipoEntregaFinal: "Retirada na loja",
      dataHoraAgendamento: "2027-01-15T10:00",
      respostaAgendamentoEntrega: "Sim",
    },
    checklist: {
      out: Object.fromEntries(
        Array.from({ length: 25 }, (_, i) => [`out_${i}`, "Defeito"]),
      ),
    },
    fotos: {
      checkout: [foto],
      indices: { checkout: { fotoSaida1: 0, fotoSaida2: 0, fotoSaida7: 0 } },
    },
  };
}
module.exports = { fixture };
