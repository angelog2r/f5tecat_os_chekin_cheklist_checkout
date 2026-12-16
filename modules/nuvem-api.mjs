// Cliente REST sem SDK, sem efeitos no import e sem persistir senha/tokens.
// A autorização é do banco/JWT. Nenhum papel enviado pelo navegador concede acesso.
const RPCS = new Set([
  "f5_criar_empresa",
  "f5_minhas_empresas",
  "f5_definir_membro",
  "f5_reservar_numero",
  "f5_salvar_os",
  "f5_ler_ordens",
  "f5_excluir_os",
  "f5_salvar_base",
  "f5_ler_base",
  "f5_ler_atividade",
  "f5_listar_membros",
  "f5_comentar",
  "f5_criar_link",
  "f5_revogar_links",
  "f5_portal",
  "f5_responder_orcamento",
  "f5_comentar_portal",
  "f5_avaliar",
  "f5_configurar_whatsapp",
  "f5_consentir_whatsapp",
  "f5_ler_whatsapp",
  "f5_ler_config",
  "f5_salvar_config",
  "f5_uso",
  "f5_registrar_foto",
  "f5_fotos_portal",
]);
const PUBLICAS = new Set([
  "f5_portal",
  "f5_responder_orcamento",
  "f5_comentar_portal",
  "f5_avaliar",
  "f5_fotos_portal",
]);
// Lista positiva: nunca exibir message/error_description arbitrários do servidor.
function diagnosticoAuth(dados, status) {
  const mensagens = new Map([
    [
      "invalid_credentials",
      "Email ou senha inválidos. Se a conta ainda não foi criada, solicite o cadastro e confirme o email antes de entrar.",
    ],
    [
      "invalid_grant",
      "Email ou senha inválidos, ou sessão de autenticação expirada.",
    ],
    [
      "email_not_confirmed",
      "O email ainda não foi confirmado. Confira a caixa de entrada e o spam antes de entrar.",
    ],
    [
      "signup_disabled",
      "O cadastro público está desabilitado neste projeto. O administrador precisa revisar a configuração do Auth.",
    ],
    [
      "email_provider_disabled",
      "O login por email está desabilitado neste projeto. Confira a configuração do Auth.",
    ],
    [
      "email_address_not_authorized",
      "O serviço de email recusou este destinatário. Sem SMTP próprio, o provedor padrão restringe os endereços autorizados. O administrador deve conferir o remetente/SMTP; não desative a confirmação de email.",
    ],
    [
      "email_address_invalid",
      "O serviço de autenticação recusou o formato do email. Confira o endereço informado.",
    ],
    [
      "weak_password",
      "A senha não atende à política de segurança do projeto. Use uma senha mais forte; não a envie por chat.",
    ],
    [
      "validation_failed",
      "O Auth recusou os campos de cadastro. Confira o formato do email e os requisitos da senha.",
    ],
    [
      "over_email_send_rate_limit",
      "O limite de envio de emails foi atingido. Aguarde antes de tentar novamente; repetir cliques não libera o envio.",
    ],
    [
      "over_request_rate_limit",
      "O limite de tentativas de autenticação foi atingido. Aguarde antes de tentar novamente.",
    ],
    [
      "captcha_failed",
      "A verificação antirrobô foi recusada. O administrador precisa conferir a configuração de CAPTCHA e o suporte desta tela.",
    ],
    [
      "email_exists",
      "Não foi possível cadastrar com esses dados. Se já possui conta, entre ou utilize o fluxo de recuperação disponibilizado pelo administrador.",
    ],
    [
      "user_already_exists",
      "Não foi possível cadastrar com esses dados. Se já possui conta, entre ou utilize o fluxo de recuperação disponibilizado pelo administrador.",
    ],
    [
      "unexpected_failure",
      "O serviço de autenticação falhou internamente. O administrador deve conferir os logs do Auth e o envio de email/SMTP. Esta resposta não confirma a criação da conta.",
    ],
    [
      "request_timeout",
      "O serviço de autenticação esgotou o tempo de resposta. Confira o estado da conta antes de solicitar outro cadastro.",
    ],
    [
      "bad_jwt",
      "O serviço recusou o token de autenticação. Entre novamente e confira a URL e a chave publicável do projeto.",
    ],
    [
      "invalid_api_key",
      "A chave publicável foi recusada. Confira se a URL e a chave pertencem ao mesmo projeto.",
    ],
  ]);
  const codigo = [dados?.code, dados?.error_code, dados?.error].find(
    (v) => typeof v === "string" && mensagens.has(v),
  );
  const mensagem =
    mensagens.get(codigo) ||
    (status === 429
      ? "O limite de tentativas ou envio de emails foi atingido. Aguarde antes de tentar novamente."
      : status >= 500
        ? "O serviço de autenticação está indisponível ou falhou internamente. O administrador deve conferir os logs do Auth. Esta resposta não confirma a criação da conta."
        : status === 401
          ? "Autenticação recusada. Confira URL/chave publicável e suas credenciais; não envie senha ou tokens por chat."
          : "O serviço de autenticação recusou a solicitação. Confira o email, os requisitos da senha e a configuração do Auth.");
  return {
    mensagem: `${mensagem} (Auth HTTP ${status}${codigo ? "; " + codigo : ""})`,
    codigo: codigo || String(status),
  };
}
export function validarConfiguracaoNuvem(url, chave) {
  const u = new URL(url);
  if (
    u.protocol !== "https:" ||
    !/^[a-z0-9]{20}\.supabase\.co$/.test(u.hostname) ||
    u.port ||
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    u.pathname !== "/"
  )
    throw new Error("Use a URL HTTPS raiz do projeto Supabase.");
  if (
    typeof chave !== "string" ||
    !/^sb_publishable_[a-zA-Z0-9_-]{10,300}$/.test(chave)
  )
    throw new Error(
      "Use somente uma chave publicável sb_publishable_. Chaves secretas/service_role não são aceitas.",
    );
  return { url: u.origin, chave };
}
export function criarClienteNuvem({
  url,
  chave,
  fetch: rede,
  timeout = 20000,
  aoSessao = null,
}) {
  const cfg = validarConfiguracaoNuvem(url, chave);
  if (typeof rede !== "function") throw new Error("Rede indisponível.");
  let sessao = null,
    atualizando = null,
    geracao = 0;
  function guardarSessao(dados, esperada = geracao) {
    if (esperada !== geracao)
      throw new Error("A conta mudou durante a autenticação.");
    if (
      !dados?.user ||
      typeof dados.user.id !== "string" ||
      !/^[a-f0-9-]{36}$/i.test(dados.user.id) ||
      typeof dados.access_token !== "string" ||
      !dados.access_token ||
      typeof dados.refresh_token !== "string" ||
      !dados.refresh_token
    )
      throw new Error("Resposta de login inválida.");
    sessao = {
      acesso: dados.access_token,
      refresh: dados.refresh_token,
      usuario: { id: dados.user.id, email: String(dados.user.email || "") },
    };
    // Sessão persistente do técnico: o chamador decide onde guardar; a senha e
    // a chave secreta nunca entram aqui.
    aoSessao?.({ ...sessao });
    return { ...sessao.usuario };
  }
  async function enviar(
    caminho,
    corpo,
    acesso,
    repetir = false,
    esperada = geracao,
    metodo = "POST",
  ) {
    const controle = new AbortController(),
      timer = setTimeout(() => controle.abort(), timeout);
    let resposta,
      dados = null,
      leituraInvalida = false;
    try {
      resposta = await rede(cfg.url + caminho, {
        method: metodo,
        credentials: "omit",
        redirect: "error",
        headers: {
          apikey: cfg.chave,
          "Content-Type": "application/json",
          ...(acesso ? { Authorization: "Bearer " + acesso } : {}),
        },
        ...(metodo === "GET" ? {} : { body: JSON.stringify(corpo) }),
        signal: controle.signal,
      });
      try {
        if (resposta.status !== 204) dados = await resposta.json();
      } catch {
        if (controle.signal.aborted)
          throw new Error("Tempo esgotado na resposta.");
        leituraInvalida = true;
      }
    } catch {
      throw new Error(
        "Falha de rede ou tempo esgotado. O resultado da gravação pode ser desconhecido; mantenha a fila para repetir com o mesmo identificador.",
      );
    } finally {
      clearTimeout(timer);
    }
    if (acesso && esperada !== geracao)
      throw new Error("A conta mudou durante a operação.");
    if (resposta.status === 401 && acesso && repetir && sessao) {
      atualizando ||= enviar("/auth/v1/token?grant_type=refresh_token", {
        refresh_token: sessao.refresh,
      })
        .then((dados) => guardarSessao(dados, esperada))
        .catch(() => {
          if (geracao === esperada) sessao = null;
          throw new Error(
            "Sessão expirada. Entre novamente; nenhum dado local foi apagado.",
          );
        })
        .finally(() => {
          atualizando = null;
        });
      await atualizando;
      if (!sessao || geracao !== esperada)
        throw new Error("A conta mudou durante a operação.");
      return enviar(caminho, corpo, sessao.acesso, false, esperada, metodo);
    }
    if (resposta.ok && leituraInvalida)
      throw new Error("Resposta da nuvem inválida; confira antes de repetir.");
    if (!resposta.ok) {
      if (caminho.startsWith("/auth/v1/")) {
        const diagnostico = diagnosticoAuth(dados, resposta.status);
        const erro = new Error(diagnostico.mensagem);
        erro.codigo = diagnostico.codigo;
        erro.status = resposta.status;
        throw erro;
      }
      const mensagens = {
        40001:
          "Conflito de revisão. Preserve a edição e atualize os dados; nada será sobrescrito automaticamente.",
        23505:
          "Já existe registro com essa identificação. Confira a migração antes de continuar.",
        42501: "Acesso negado pela nuvem. Confira login, empresa e permissão.",
      };
      const erro = new Error(
        mensagens[dados?.code] ||
          (resposta.status === 401
            ? "Login inválido ou sessão expirada."
            : resposta.status >= 500 || leituraInvalida
              ? "Nuvem pausada ou fora do ar. O trabalho local segue funcionando; tente mais tarde."
              : "A nuvem recusou a operação. Confira campos, permissão e versão do registro."),
      );
      erro.codigo = dados?.code || String(resposta.status);
      throw erro;
    }
    return dados;
  }
  return Object.freeze({
    projeto: cfg.url,
    usuario: () => (sessao ? { ...sessao.usuario } : null),
    // Cópia comprimida para o bucket privado. Blob binário; só a sessão da
    // conta autenticada alcança o bucket — nunca a chave secreta.
    async storageEnviar(caminho, blob) {
      if (!sessao) throw new Error("Entre na conta para copiar fotos à nuvem.");
      let resposta;
      try {
        resposta = await rede(
          cfg.url + "/storage/v1/object/f5-fotos/" + caminho,
          {
            method: "POST",
            credentials: "omit",
            redirect: "error",
            headers: {
              apikey: cfg.chave,
              Authorization: "Bearer " + sessao.acesso,
              "Content-Type": "image/jpeg",
              "x-upsert": "true",
            },
            body: blob,
          },
        );
      } catch {
        throw new Error(
          "Falha de rede no envio da foto. A cópia local está preservada; a fila tentará novamente.",
        );
      }
      if (resposta.status === 401)
        throw new Error(
          "Sessão expirada. Entre novamente; a fila de fotos mantém as pendências.",
        );
      if (!resposta.ok)
        throw new Error(
          "O upload da foto foi recusado (" +
            resposta.status +
            "). A cópia local está preservada.",
        );
      return true;
    },
    async storageAssinar(caminho, expira = 3600) {
      const r = await enviar(
        "/storage/v1/object/sign/f5-fotos/" + caminho,
        { expires_in: expira },
        sessao?.acesso,
        true,
        geracao,
        "POST",
      );
      const relativa = r?.signedURL || r?.signedUrl;
      if (typeof relativa !== "string" || !relativa.startsWith("/"))
        throw new Error("URL assinada inválida da nuvem.");
      return cfg.url + "/storage/v1" + relativa;
    },
    async entrar(email, senha) {
      if (typeof senha !== "string" || !senha.length)
        throw new Error(
          "Digite a senha da sua conta antes de entrar. Nada foi enviado.",
        );
      const esperada = ++geracao;
      sessao = null;
      const resposta = await enviar("/auth/v1/token?grant_type=password", {
        email: String(email).trim(),
        password: senha,
      });
      return guardarSessao(resposta, esperada);
    },
    async cadastrar(email, senha) {
      if (typeof senha !== "string" || Array.from(senha).length < 6)
        throw new Error(
          "Digite uma senha com pelo menos 6 caracteres para solicitar o cadastro. Nada foi enviado.",
        );
      const esperada = ++geracao;
      sessao = null;
      const resultado = await enviar("/auth/v1/signup", {
        email: String(email).trim(),
        password: senha,
      });
      if (esperada !== geracao)
        throw new Error("A conta mudou durante a autenticação.");
      if (resultado?.access_token) guardarSessao(resultado, esperada);
      return { autenticado: Boolean(sessao), confirmarEmail: !sessao };
    },
    async solicitarRecuperacao(email, retorno) {
      const e = String(email).trim();
      if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
        throw new Error("Informe um email válido. Nada foi enviado.");
      let r;
      try {
        r = new URL(retorno);
      } catch {
        throw new Error("Retorno de recuperação inválido.");
      }
      if (
        r.protocol !== "https:" ||
        r.username ||
        r.password ||
        r.port ||
        r.search ||
        r.hash ||
        !r.pathname.endsWith("/conta.html")
      )
        throw new Error("Retorno de recuperação inválido.");
      await enviar(
        "/auth/v1/recover?redirect_to=" + encodeURIComponent(r.href),
        { email: e },
      );
      return { solicitado: true }; // Não confirma se o endereço está cadastrado.
    },
    async usarRecuperacao(acesso, refresh) {
      if (
        ![acesso, refresh].every(
          (v) =>
            typeof v === "string" &&
            v.length > 0 &&
            v.length <= 8192 &&
            /^[A-Za-z0-9_.-]+$/.test(v),
        )
      )
        throw new Error("Link de recuperação inválido.");
      const esperada = ++geracao;
      sessao = null;
      const user = await enviar(
        "/auth/v1/user",
        null,
        acesso,
        false,
        esperada,
        "GET",
      );
      return guardarSessao(
        { user, access_token: acesso, refresh_token: refresh },
        esperada,
      );
    },
    async atualizarSenha(senha) {
      if (!sessao)
        throw new Error("Confirme um link de recuperação válido primeiro.");
      if (typeof senha !== "string" || Array.from(senha).length < 8)
        throw new Error("Use uma nova senha com pelo menos 8 caracteres.");
      await enviar(
        "/auth/v1/user",
        { password: senha },
        sessao.acesso,
        true,
        geracao,
        "PUT",
      );
      ++geracao;
      sessao = null;
      return { atualizada: true };
    },
    async sair() {
      const anterior = sessao;
      ++geracao;
      sessao = null;
      aoSessao?.(null);
      if (anterior) await enviar("/auth/v1/logout", {}, anterior.acesso);
    },
    async rpc(nome, argumentos = {}) {
      if (!RPCS.has(nome))
        throw new Error("Operação de nuvem não permitida por este cliente.");
      if (!PUBLICAS.has(nome) && !sessao)
        throw new Error("Entre na conta antes de usar esta operação.");
      return enviar(
        "/rest/v1/rpc/" + nome,
        argumentos,
        PUBLICAS.has(nome) ? undefined : sessao.acesso,
        !PUBLICAS.has(nome),
      );
    },
  });
}
