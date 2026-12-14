// Somente servidor. Não publicar na lista de arquivos do site.
// Nenhum log de telefone, senha, token ou resposta bruta do provedor.
export function criarWorkerWhatsApp({ env, fetch: rede }) {
  const resposta = (status, texto) => new Response(texto, { status });
  return async function atender(req) {
    if (req.method !== "POST") return resposta(405, "Método não permitido");
    const segredo = env("F5_WHATSAPP_WORKER_SECRET");
    if (
      !segredo ||
      segredo.length < 32 ||
      req.headers.get("Authorization") !== "Bearer " + segredo
    )
      return resposta(401, "Não autorizado");
    if (env("F5_WHATSAPP_ENABLED") !== "CONFIRMADO")
      return resposta(503, "Envio desativado");
    const url = env("SUPABASE_URL"),
      chave = env("SUPABASE_SERVICE_ROLE_KEY"),
      token = env("META_WHATSAPP_TOKEN"),
      numero = env("META_WHATSAPP_PHONE_NUMBER_ID"),
      versao = env("META_GRAPH_VERSION");
    if (
      !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url || "") ||
      !chave ||
      !token ||
      !/^\d{5,30}$/.test(numero || "") ||
      !/^v\d{2}\.0$/.test(versao || "")
    )
      return resposta(503, "Configuração incompleta");
    async function rpc(nome, corpo) {
      const r = await rede(url + "/rest/v1/rpc/" + nome, {
        method: "POST",
        redirect: "error",
        credentials: "omit",
        signal: AbortSignal.timeout(20000),
        headers: {
          apikey: chave,
          Authorization: "Bearer " + chave,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(corpo),
      });
      if (!r.ok) throw new Error("Banco indisponível");
      return r.status === 204 ? null : r.json();
    }
    let fila;
    try {
      fila = await rpc("f5_whatsapp_reservar", {});
    } catch {
      return resposta(503, "Fila indisponível");
    }
    if (!Array.isArray(fila) || fila.length > 10)
      return resposta(503, "Fila inválida");
    let processadas = 0;
    for (const item of fila) {
      let estado = "incerto",
        mensagem = null;
      if (
        !item ||
        !/^[a-f0-9-]{36}$/i.test(item.id || "") ||
        !/^[a-f0-9-]{36}$/i.test(item.lease || "")
      )
        return resposta(503, "Reserva inválida");
      if (
        !/^\+[1-9][0-9]{7,14}$/.test(item.telefone || "") ||
        !/^[a-z0-9_]{1,128}$/.test(item.modelo || "") ||
        !/^[a-z]{2}(_[A-Z]{2})?$/.test(item.idioma || "") ||
        !/^\d{4}-\d{4,10}$/.test(item.numero || "")
      ) {
        estado = "falhou";
      } else {
        try {
          const r = await rede(
            `https://graph.facebook.com/${versao}/${numero}/messages`,
            {
              method: "POST",
              redirect: "error",
              credentials: "omit",
              signal: AbortSignal.timeout(20000),
              headers: {
                Authorization: "Bearer " + token,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                messaging_product: "whatsapp",
                to: item.telefone.slice(1),
                type: "template",
                template: {
                  name: item.modelo,
                  language: { code: item.idioma },
                  components: [
                    {
                      type: "body",
                      parameters: [{ type: "text", text: item.numero }],
                    },
                  ],
                },
              }),
            },
          );
          if (r.ok) {
            const dados = await r.json();
            const id = dados?.messages?.[0]?.id;
            if (typeof id === "string" && /^[A-Za-z0-9_.=-]{1,512}$/.test(id)) {
              estado = "aceito";
              mensagem = id;
            }
          } else if (r.status === 429) estado = "retentar";
          else if (r.status >= 400 && r.status < 500) estado = "falhou";
          // Timeout, 5xx ou resposta 2xx sem ID podem ter enviado: sem retry automático.
        } catch {
          /* Resultado desconhecido: preservar como incerto. */
        }
      }
      try {
        await rpc("f5_whatsapp_finalizar", {
          p_id: item.id,
          p_lease: item.lease,
          p_estado: estado,
          p_mensagem: mensagem,
        });
      } catch {
        return resposta(
          503,
          "Confirmação indisponível; não reenviar manualmente",
        );
      }
      processadas++;
    }
    return resposta(
      200,
      JSON.stringify({
        processadas,
        aviso: "Aceitação pelo provedor não comprova entrega ou leitura.",
      }),
    );
  };
}
