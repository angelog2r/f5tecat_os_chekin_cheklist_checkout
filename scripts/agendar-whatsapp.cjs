"use strict";
// O agendador só invoca o worker. Nunca registra segredo ou resposta remota.
async function executar({ url, segredo, rede = fetch }) {
  if (
    !/^https:\/\/[a-z0-9]{20}\.supabase\.co\/functions\/v1\/whatsapp-worker$/.test(
      url || "",
    )
  )
    throw new Error("Endereço do worker inválido.");
  if (
    typeof segredo !== "string" ||
    segredo.length < 32 ||
    /[\r\n]/.test(segredo)
  )
    throw new Error("Segredo do worker ausente ou inválido.");
  let resposta;
  try {
    resposta = await rede(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${segredo}` },
      redirect: "error",
      signal: AbortSignal.timeout(240000),
    });
  } catch {
    throw new Error(
      "Worker indisponível; confira a fila antes de qualquer intervenção.",
    );
  }
  if (!resposta.ok)
    throw new Error(
      `Worker retornou HTTP ${resposta.status}; confira a fila antes de qualquer intervenção.`,
    );
  return resposta.status;
}
if (require.main === module) {
  executar({
    url: process.env.F5_WHATSAPP_WORKER_URL,
    segredo: process.env.F5_WHATSAPP_WORKER_SECRET,
  })
    .then(() =>
      console.log("Invocação concluída; aceitação não comprova entrega."),
    )
    .catch((erro) => {
      console.error(erro.message);
      process.exitCode = 1;
    });
}
module.exports = { executar };
