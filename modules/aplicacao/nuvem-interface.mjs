import { arquivarOSNuvem } from "../nuvem-arquivamento.mjs?v=26";
import { estado as estadoAplicacao } from "./estado.mjs?v=26";
import { sincronizarBaseNuvem } from "../nuvem-bases.mjs?v=26";
import { criarClienteNuvem } from "../nuvem-api.mjs?v=26";
import {
  contextoNuvem,
  configuracaoLegada,
  escolherCacheNuvem,
  voltarCacheLocal,
  conectarContaNuvem,
  desconectarContaNuvem,
} from "../nuvem-ambiente.mjs?v=26";
import { criarPersistenciaNuvem } from "../nuvem-persistencia.mjs?v=26";
import { criarFilaSombra } from "../nuvem-sombra.mjs?v=26";
import { criarSincronizadorNuvem } from "../nuvem-sincronizacao.mjs?v=26";
import {
  criarBackupCompleto,
  lerBaseCompleta,
  restaurarBaseCompleta,
} from "../backup-completo.mjs?v=26";
import { CFG, sessao } from "./contexto.mjs?v=26";
import { baixarJSON } from "./backup.mjs?v=26";
import { conferirImagensBackup } from "./backup-completo-interface.mjs?v=26";
import { confirmarAcao } from "./dialogos.mjs?v=26";
import { renderizarHistorico } from "./historico-interface.mjs?v=26";

const CHAVE_PUBLICAVEL_PRODUCAO =
  "sb_publishable_w8Ho8CrXH7cgPvpMqBXTQw_Ihcatly2";

export function prepararNuvem(root) {
  const d = root.document,
    area = d.getElementById("nuvemLocal");
  if (!area) return;
  // Uso real: a aba Equipe acompanha o desbloqueio local da Área técnica;
  // sem desbloqueio permanece invisível para o cliente (sem parâmetro de URL).
  const disponibilidade = () => {
    const permitida = sessao.obterEstado().abasProtegidasDesbloqueadas;
    area.hidden = !permitida;
    area.inert = !permitida;
    const aba = d.getElementById("btnModoEquipe");
    if (aba) aba.hidden = !permitida;
  };
  d.addEventListener("f5tec:acesso-local", () => {
    disponibilidade();
    atualizarIndicadorSombra();
  });
  disponibilidade();
  const el = (id) => d.getElementById("nuvem" + id);
  let api = null,
    empresas = [],
    ocupado = false,
    conectada = false;
  const aviso = (s) => {
    el("Aviso").textContent = s;
  };
  function estado() {
    const usuario = api?.usuario();
    el("Identidade").textContent = usuario
      ? `Conectado como ${usuario.email}.`
      : "Você ainda não entrou.";
    el("LoginForm").hidden = Boolean(usuario);
    el("Sair").hidden = !usuario;
    el("AcoesEquipe").hidden = !usuario;
    if (conectada && usuario?.id !== contextoNuvem?.usuario) {
      conectada = false;
      desconectarContaNuvem();
    }
    el("Arquivar").disabled =
      !conectada || contextoNuvem?.papel !== "administrador";
    el("Contexto").textContent = contextoNuvem
      ? `Cache isolado de nuvem: empresa ${contextoNuvem.empresa} · papel ${contextoNuvem.papel}. A sessão do técnico é lembrada neste dispositivo e encerrada pelo botão de sair; o cache não é criptografado.`
      : "Base local original. Entrar na conta não envia, importa ou apaga esta base. Para sincronizar, selecione um cache isolado.";
    for (const id of ["Sincronizar", "Migrar", "SincronizarBases"])
      el(id).disabled = !conectada;
    if (contextoNuvem?.papel === "tecnico")
      d.getElementById("financeiroLocal").hidden = true;
    if (contextoNuvem && contextoNuvem.papel !== "administrador") {
      for (const id of [
        "catalogoSalvar",
        "catalogoImportar",
        "finManualSalvar",
        "finImportar",
        "finExportar",
      ])
        if (d.getElementById(id)) d.getElementById(id).disabled = true;
    }
  }
  async function executar(acao) {
    if (ocupado) return;
    ocupado = true;
    for (const b of area.querySelectorAll("button")) b.disabled = true;
    try {
      await acao();
    } catch (e) {
      aviso(e.message);
    } finally {
      ocupado = false;
      for (const b of area.querySelectorAll("button")) b.disabled = false;
      estado();
    }
  }
  async function carregarEmpresas() {
    const lista = await api.rpc("f5_minhas_empresas");
    if (
      !Array.isArray(lista) ||
      lista.some(
        (e) =>
          typeof e.nome !== "string" ||
          !["administrador", "tecnico", "atendente"].includes(e.papel),
      )
    )
      throw new Error("Lista de empresas inválida.");
    empresas = lista;
    el("Empresa").replaceChildren();
    for (const e of empresas) {
      const o = d.createElement("option");
      o.value = e.id;
      o.textContent = e.nome + " · " + e.papel;
      el("Empresa").append(o);
    }
    if (contextoNuvem) el("Empresa").value = contextoNuvem.empresa;
    const e = empresas.find((e) => e.id === contextoNuvem?.empresa);
    conectada = false;
    if (
      e &&
      api.usuario()?.id === contextoNuvem.usuario &&
      e.papel === contextoNuvem.papel
    ) {
      conectarContaNuvem(api, e);
      conectada = true;
    }
    aviso(
      conectada
        ? "Você entrou e o acesso à empresa foi confirmado."
        : empresas.length
          ? "Login feito. Escolha sua empresa para abrir o espaço da equipe. Seu histórico local continua preservado."
          : "Login feito, mas sua conta ainda não está ligada a uma empresa. Peça ao administrador para adicionar você.",
    );
    try {
      retomarSombraSeAplicavel();
    } catch {
      /* Sem retomada automática, a cópia fica para ativação manual. */
    }
  }
  el("URL").value =
    contextoNuvem?.url || "https://ddkyxrzepniotaqhnqra.supabase.co";
  el("Chave").value = contextoNuvem?.chave || CHAVE_PUBLICAVEL_PRODUCAO;
  // Sessão persistente do técnico: só os tokens da conta ficam guardados, e
  // podem ser apagados pelo botão de sair. Senha e chave secreta nunca.
  // Chaves da base original (sem o sufixo do cache isolado): sessão e cópia em
  // segundo plano pertencem à conta/empresa neste dispositivo e continuam
  // válidas ao recarregar e ao trocar entre base local e cache isolado.
  const chaveSessao = (configuracaoLegada ?? CFG).storageKey + ":nuvem-sessao",
    chaveSombra = (configuracaoLegada ?? CFG).storageKey + ":nuvem-sombra-cfg";
  function guardarSessaoLocal(sessaoAtual) {
    try {
      if (sessaoAtual)
        root.localStorage.setItem(
          chaveSessao,
          JSON.stringify({
            url: el("URL").value.trim(),
            chave: el("Chave").value.trim(),
            acesso: sessaoAtual.acesso,
            refresh: sessaoAtual.refresh,
          }),
        );
      else root.localStorage.removeItem(chaveSessao);
    } catch {
      /* Sem armazenamento persistente, vale apenas a sessão da página. */
    }
  }
  function novoCliente() {
    return criarClienteNuvem({
      url: el("URL").value.trim(),
      chave: el("Chave").value.trim(),
      fetch: root.fetch.bind(root),
      aoSessao: guardarSessaoLocal,
    });
  }
  function lerCredenciais() {
    const campoEmail = el("Email"),
      email = campoEmail.value.trim(),
      campoSenha = el("Senha"),
      senha = campoSenha.value; // Preservar exatamente; não aparar nem normalizar senha.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      campoEmail.focus();
      throw new Error("Digite um e-mail válido para entrar.");
    }
    if (!senha) {
      campoSenha.focus();
      throw new Error("Digite sua senha para entrar.");
    }
    return { email, senha };
  }
  function erroDeEntrada(erro) {
    if (
      erro.codigo === "invalid_credentials" ||
      erro.codigo === "invalid_grant"
    )
      return new Error(
        "E-mail ou senha não conferem. Confira os dados e tente de novo.",
      );
    if (erro.codigo === "email_not_confirmed")
      return new Error(
        "Confirme seu e-mail pelo link enviado e tente entrar de novo.",
      );
    if (erro.codigo === "over_request_rate_limit")
      return new Error(
        "Muitas tentativas seguidas. Aguarde um pouco e tente de novo.",
      );
    if (/Falha de rede|Tempo esgotado/i.test(erro.message))
      return new Error(
        "Não foi possível conectar agora. Confira a internet e tente de novo.",
      );
    return new Error(
      "Não foi possível entrar. Confira seu e-mail e sua senha e tente de novo.",
    );
  }
  el("LoginForm").addEventListener("submit", (evento) => {
    evento.preventDefault();
    executar(async () => {
      const credenciais = lerCredenciais();
      desconectarContaNuvem();
      conectada = false;
      empresas = [];
      el("Empresa").replaceChildren();
      api = novoCliente();
      try {
        await api.entrar(credenciais.email, credenciais.senha);
      } catch (erro) {
        throw erroDeEntrada(erro);
      }
      el("Senha").value = "";
      await carregarEmpresas();
    });
  });
  // Cadastro público desligado: a conta do técnico é criada pelo administrador
  // no painel do projeto (ver docs/supabase-roteiro-angelo.md).
  el("CriarEmpresa").addEventListener("click", () =>
    executar(async () => {
      if (!api?.usuario()) throw new Error("Entre primeiro.");
      await api.rpc("f5_criar_empresa", {
        p_nome: el("NomeEmpresa").value.trim(),
      });
      await carregarEmpresas();
    }),
  );
  el("Ativar").addEventListener("click", () =>
    executar(async () => {
      const e = empresas.find((e) => e.id === el("Empresa").value);
      if (!e || !api?.usuario())
        throw new Error("Entre e selecione uma empresa.");
      if (
        !(await confirmarAcao(
          "Abrir cache separado desta conta/empresa/papel? A base local original e seus rascunhos não serão substituídos. A página recarregará e a sessão continua guardada neste aparelho até você clicar em Sair; a senha nunca é guardada.",
          "Cache isolado de nuvem",
          "Abrir cache",
          "Cancelar",
        ))
      )
        return;
      escolherCacheNuvem(root, {
        empresa: e.id,
        usuario: api.usuario().id,
        papel: e.papel,
        url: el("URL").value.trim(),
        chave: el("Chave").value.trim(),
      });
      root.location.reload();
    }),
  );
  el("Sair").addEventListener("click", () =>
    executar(async () => {
      conectada = false;
      desconectarContaNuvem();
      try {
        await api?.sair();
      } finally {
        api = null;
        // Sair encerra a cópia em segundo plano neste aparelho, mas guarda a
        // configuração para que ela volte sozinha num novo login da mesma conta.
        pararSombra();
        el("Link").value = "";
        el("Atividade").replaceChildren();
        el("Membros").replaceChildren();
        el("Senha").value = "";
        aviso(
          "Sessão encerrada neste aparelho. O cache e as pendências continuam no navegador para não perder edições. Use perfil de navegador protegido; não é armazenamento criptografado.",
        );
      }
    }),
  );
  el("VoltarLocal").addEventListener("click", () =>
    executar(async () => {
      if (
        !(await confirmarAcao(
          "Voltar à base local original? Isso não envia nem apaga pendências do cache de nuvem; sincronize ou exporte antes se necessário.",
          "Base local",
          "Voltar à base local",
          "Cancelar",
        ))
      )
        return;
      desconectarContaNuvem();
      try {
        await api?.sair();
      } finally {
        pararSombra();
        voltarCacheLocal(root);
        root.location.reload();
      }
    }),
  );
  el("Migrar").addEventListener("click", () =>
    executar(async () => {
      if (!conectada || contextoNuvem?.papel !== "administrador")
        throw new Error(
          "A cópia inicial exige administrador conectado no cache isolado.",
        );
      if (!root.navigator.locks?.request)
        throw new Error("Use navegador com Web Locks em HTTPS.");
      const destino = lerBaseCompleta(root.localStorage, CFG.storageKey);
      if (destino.some((v) => v !== null && v !== "[]" && v !== "{}"))
        throw new Error(
          "Cache de destino já contém dados. Não será sobrescrito pela migração.",
        );
      const origem = lerBaseCompleta(
          root.localStorage,
          configuracaoLegada.storageKey,
        ),
        backup = await criarBackupCompleto(origem, CFG.versao);
      await conferirImagensBackup(root, backup.payload);
      if (
        !(await confirmarAcao(
          `Copiar ${backup.payload.ordens.length} OS salvas, catálogo e manuais para este cache separado? O arquivo completo será baixado antes. A origem fica intacta. Isso ainda não envia dados à nuvem; a sincronização de OS/fotos é outra ação. Catálogo/manuais só são enviados pela ação separada de bases.`,
          "Cópia inicial com retorno",
          "Copiar para cache",
          "Cancelar",
        ))
      )
        return;
      await root.navigator.locks.request(CFG.storageKey, () => {
        if (
          JSON.stringify(
            lerBaseCompleta(root.localStorage, configuracaoLegada.storageKey),
          ) !== JSON.stringify(origem)
        )
          throw new Error("A origem mudou; operação cancelada.");
        baixarJSON(backup, "f5tec_antes_migracao_nuvem.json");
        restaurarBaseCompleta(
          root.localStorage,
          CFG.storageKey,
          backup.payload,
          destino,
        );
      });
      aviso(
        "Cópia local criada sem apagar a origem. Recarregue e entre antes de sincronizar OS/fotos. Use a ação separada para sincronizar catálogo e manuais.",
      );
      el("Recarregar").hidden = false;
    }),
  );
  el("Sincronizar").addEventListener("click", () =>
    executar(async () => {
      if (!conectada || !contextoNuvem || !api)
        throw new Error("Entre na conta deste cache.");
      if (!root.navigator.locks?.request)
        throw new Error("Use navegador com Web Locks em HTTPS.");
      const p = criarPersistenciaNuvem(root.localStorage, CFG.storageKey);
      const s = criarSincronizadorNuvem({
        ...p,
        api,
        empresa: contextoNuvem.empresa,
        papel: contextoNuvem.papel,
        novoId: () => root.crypto.randomUUID(),
      });
      const resultado = await root.navigator.locks.request(CFG.storageKey, () =>
        s.sincronizar(),
      );
      renderizarHistorico();
      aviso(
        `${resultado.ordens} OS conferidas no cache; ${resultado.enviadas} envios nesta rodada. Fotos/documentos pertencem às OS. Catálogo e lançamentos manuais não foram enviados por esta ação. Reabra a OS pelo histórico antes de editar uma cópia atualizada.`,
      );
    }),
  );
  el("Recarregar").addEventListener("click", () => root.location.reload());
  el("SincronizarBases").addEventListener("click", () =>
    executar(async () => {
      exigirConexao();
      if (!root.navigator.locks?.request)
        throw new Error("Use Web Locks em HTTPS.");
      const tipos =
        contextoNuvem.papel === "administrador"
          ? ["catalogo", "manuais", "clientes"]
          : ["catalogo", "clientes"];
      const resultados = [];
      for (const tipo of tipos)
        resultados.push(
          await root.navigator.locks.request(CFG.storageKey, () =>
            sincronizarBaseNuvem({
              storage: root.localStorage,
              base: CFG.storageKey,
              tipo,
              api,
              empresa: contextoNuvem.empresa,
              papel: contextoNuvem.papel,
              novoId: () => root.crypto.randomUUID(),
            }),
          ),
        );
      root.dispatchEvent(new root.Event("f5tec:bases-atualizadas"));
      aviso(
        resultados
          .map(
            (r) =>
              `${r.tipo}: ${r.itens} itens conferidos${r.enviou ? ", envio confirmado" : ""}`,
          )
          .join(" · ") +
          ". Cada base tem sua revisão; divergências não são mescladas por nome.",
      );
    }),
  );
  function exigirConexao() {
    if (!conectada || !api || !contextoNuvem)
      throw new Error("Entre no cache desta conta e empresa.");
  }
  function osSelecionada() {
    exigirConexao();
    const numero = el("OS").value.trim(),
      p = criarPersistenciaNuvem(root.localStorage, CFG.storageKey),
      s = p.lerEstado();
    const base = s?.bases?.[numero];
    if (!base)
      throw new Error(
        "Informe o número de uma OS sincronizada neste cache. Sincronize antes de gerar link ou conversar.",
      );
    return base;
  }
  async function atividade() {
    const base = osSelecionada(),
      r = await api.rpc("f5_ler_atividade", {
        p_empresa: contextoNuvem.empresa,
        p_os: base.id,
      });
    el("Atividade").replaceChildren();
    for (const c of r.comentarios) {
      const li = d.createElement("li");
      li.textContent = `${c.visibilidade} · ${c.autor} · ${c.data} — ${c.texto}`;
      el("Atividade").append(li);
    }
    for (const r1 of r.respostas) {
      const li = d.createElement("li");
      li.textContent = `Resposta de orçamento · revisão ${r1.revisao} (${r1.revisao === base.revisao ? "mesma revisão do cache" : "versão diferente; confira"}) · ${r1.decisao} · ${r1.nome} · ${r1.data}. Não é pagamento nem altera a etapa automaticamente.`;
      el("Atividade").append(li);
    }
    if (r.avaliacao) {
      const li = d.createElement("li");
      li.textContent = `Avaliação ${r.avaliacao.nota}/5 · ${r.avaliacao.texto}`;
      el("Atividade").append(li);
    }
  }
  el("LerAtividade").addEventListener("click", () =>
    executar(async () => {
      await atividade();
      aviso(
        "Atividade consultada. Comentários internos não são unidos ao documento destinado ao cliente.",
      );
    }),
  );
  el("Comentar").addEventListener("click", () =>
    executar(async () => {
      const base = osSelecionada();
      await api.rpc("f5_comentar", {
        p_empresa: contextoNuvem.empresa,
        p_os: base.id,
        p_texto: el("Comentario").value.trim(),
        p_interno: el("Visibilidade").value !== "publico",
      });
      el("Comentario").value = "";
      await atividade();
      aviso(
        "Mensagem registrada. Em falha após envio, consulte antes de repetir.",
      );
    }),
  );
  async function consultarWhatsApp() {
    const base = osSelecionada();
    const r = await api.rpc("f5_ler_whatsapp", {
      p_empresa: contextoNuvem.empresa,
      p_os: base.id,
    });
    const c = r.consentimento;
    const estados = {
      pendente: "Na fila, não enviado",
      em_envio: "Reservado; resultado ainda não confirmado",
      aceito: "Aceito pela Meta, sem comprovação de entrega/leitura",
      incerto: "Resultado desconhecido: não reenviar automaticamente",
      falhou: "Falhou ou foi recusado; revisar antes de nova ação",
      cancelado: "Cancelado; não enviado por esta fila",
    };
    el("WAEstado").textContent =
      `Automação da empresa: ${r.ativo ? "habilitada no banco; worker depende de ativação separada" : "desativada"}. Consentimento: ${c?.ativo ? "autorizado" : "não autorizado"}${c ? " · " + c.telefone : ""}. Fila: ${r.fila ? estados[r.fila.estado] || "estado não reconhecido; revisar" : "sem aviso"}.`;
  }
  el("WAConsultar").addEventListener("click", () =>
    executar(consultarWhatsApp),
  );
  el("WASalvar").addEventListener("click", () =>
    executar(async () => {
      const base = osSelecionada();
      const telefone = el("WATelefone").value.trim(),
        referencia = el("WAReferencia").value.trim();
      if (!/^\+[1-9][0-9]{7,14}$/.test(telefone) || !referencia)
        throw new Error(
          "Informe telefone internacional e referência da autorização/revogação.",
        );
      if (
        !(await confirmarAcao(
          el("WAConsentido").checked
            ? "Registrar a autorização explícita deste cliente para aviso de OS pronta neste telefone? Isto não ativa o envio."
            : "Revogar a autorização deste telefone? Avisos pendentes serão cancelados; envio já iniciado pode não ser interrompido.",
          "Consentimento WhatsApp",
          "Registrar",
          "Cancelar",
        ))
      )
        return;
      await api.rpc("f5_consentir_whatsapp", {
        p_empresa: contextoNuvem.empresa,
        p_os: base.id,
        p_telefone: telefone,
        p_ativo: el("WAConsentido").checked,
        p_referencia: referencia,
      });
      await consultarWhatsApp();
      aviso(
        "Consentimento registrado no servidor. Isto não comprova envio de mensagem.",
      );
    }),
  );
  el("CriarLink").addEventListener("click", () =>
    executar(async () => {
      const base = osSelecionada();
      if (!["administrador", "atendente"].includes(contextoNuvem.papel))
        throw new Error("Geração de link exige administrador ou atendente.");
      const token = await api.rpc("f5_criar_link", {
        p_empresa: contextoNuvem.empresa,
        p_os: base.id,
        p_valores: el("Valores").checked,
        p_dias: Number(el("Dias").value),
      });
      if (!/^[a-f0-9]{64}$/.test(token || ""))
        throw new Error("Token inválido; não compartilhe este resultado.");
      const link = new URL(
        "portal.html",
        new URL("../", new URL("../", import.meta.url)),
      );
      link.search = "";
      link.hash = new URLSearchParams({
        projeto: contextoNuvem.url,
        chave: contextoNuvem.chave,
        token,
      }).toString();
      el("Link").value = link.href;
      aviso(
        "Link privado gerado. Quem o possui pode acessar esta OS; só o hash do token fica salvo no banco. Copie antes de sair. Não compartilhe o cache da equipe.",
      );
    }),
  );
  el("RevogarLinks").addEventListener("click", () =>
    executar(async () => {
      const base = osSelecionada();
      if (
        !(await confirmarAcao(
          "Invalidar todos os links desta OS, inclusive os já enviados ao cliente?",
          "Revogar links",
          "Revogar",
          "Cancelar",
        ))
      )
        return;
      await api.rpc("f5_revogar_links", {
        p_empresa: contextoNuvem.empresa,
        p_os: base.id,
      });
      el("Link").value = "";
      aviso("Links anteriores revogados no backend.");
    }),
  );
  el("Arquivar").addEventListener("click", () =>
    executar(async () => {
      exigirConexao();
      osSelecionada();
      const numero = el("OS").value.trim();
      if (estadoAplicacao.osSessaoNumero === numero)
        throw new Error(
          "Feche o atendimento aberto antes de arquivar a mesma OS. Não descarte rascunhos sem salvar/exportar.",
        );
      if (!root.navigator.locks?.request)
        throw new Error("Arquivamento exige Web Locks em HTTPS.");
      const resultado = await root.navigator.locks.request(CFG.storageKey, () =>
        arquivarOSNuvem({
          api,
          empresa: contextoNuvem.empresa,
          papel: contextoNuvem.papel,
          numero,
          persistencia: criarPersistenciaNuvem(
            root.localStorage,
            CFG.storageKey,
          ),
          proteger: async () => {
            const backup = await criarBackupCompleto(
              lerBaseCompleta(root.localStorage, CFG.storageKey),
              CFG.versao,
            );
            await conferirImagensBackup(root, backup.payload);
            if (
              !(await confirmarAcao(
                `Arquivar ${numero} na nuvem e retirar a cópia deste cache? O backup completo será baixado antes. Links desta OS serão revogados. O backend recusa qualquer histórico financeiro; não é exclusão de pagamentos nem exclusão automática de outros dispositivos.`,
                "Arquivar OS na nuvem",
                "Arquivar com backup",
                "Cancelar",
              ))
            )
              return false;
            baixarJSON(backup, "f5tec_antes_arquivar_os_nuvem.json");
            return true;
          },
        }),
      );
      if (resultado.cancelado) {
        aviso("Arquivamento cancelado; nada foi apagado.");
        return;
      }
      renderizarHistorico();
      el("Link").value = "";
      el("Atividade").replaceChildren();
      aviso(
        "OS arquivada no backend, links revogados e cópia retirada deste cache. Outros caches não são apagados silenciosamente: preservam a cópia e sinalizam o arquivamento ao sincronizar.",
      );
    }),
  );
  async function listarMembros() {
    exigirConexao();
    const membros = await api.rpc("f5_listar_membros", {
      p_empresa: contextoNuvem.empresa,
    });
    el("Membros").replaceChildren();
    for (const m of membros) {
      const li = d.createElement("li");
      li.textContent = `${m.usuario} · ${m.papel} · ${m.ativo ? "ativo" : "inativo"}`;
      el("Membros").append(li);
    }
  }
  el("ListarMembros").addEventListener("click", () => executar(listarMembros));
  el("SalvarMembro").addEventListener("click", () =>
    executar(async () => {
      exigirConexao();
      await api.rpc("f5_definir_membro", {
        p_empresa: contextoNuvem.empresa,
        p_usuario: el("UsuarioMembro").value.trim(),
        p_papel: el("PapelMembro").value,
        p_ativo: el("MembroAtivo").checked,
      });
      await listarMembros();
      aviso(
        "Papel atualizado pelo backend. Mudança não remove arquivos já copiados. Reentre se alterou a própria conta.",
      );
    }),
  );
  // ---- Modo sombra: a base local continua sendo a verdade; a nuvem recebe
  // cópias em segundo plano, com fila persistente e repetição automática. ----
  let filaSombra = null;
  function atualizarIndicadorSombra() {
    const ativa = Boolean(filaSombra),
      info =
        ativa && sessao.obterEstado().abasProtegidasDesbloqueadas
          ? filaSombra.indicador()
          : null;
    // O painel mostra o estado ativo de forma permanente (para o técnico poder
    // confirmar que a cópia continua ativa após recarregar); o aviso discreto
    // do rodapé só aparece com pendência ou falha real.
    const painel = el("SombraEstado");
    if (painel) {
      painel.hidden = !ativa;
      painel.textContent = ativa
        ? "Cópia em segundo plano ativa para esta empresa neste aparelho." +
          (info ? " " + info.texto : "")
        : "";
      painel.setAttribute("role", "status");
    }
    const avisoRodape = d.getElementById("nuvemSombraAviso");
    if (avisoRodape) {
      avisoRodape.hidden = !info;
      avisoRodape.textContent = info ? info.texto : "";
      avisoRodape.setAttribute("role", "status");
    }
    const parar = el("SombraParar");
    if (parar) parar.hidden = !ativa;
    const ativar = el("SombraAtivar");
    if (ativar) ativar.hidden = ativa;
  }
  // Retomada silenciosa da cópia em segundo plano salva: mesma conta/empresa/
  // papel neste dispositivo, sem novo clique. Nunca reativa cópia de outra
  // empresa/papel, nem depois de sair da conta (que limpa a sessão aqui).
  function retomarSombraSeAplicavel() {
    if (filaSombra) return;
    const usuario = api?.usuario();
    if (!usuario) return;
    let cfg = null;
    try {
      cfg = JSON.parse(root.localStorage.getItem(chaveSombra) || "null");
    } catch {
      cfg = null;
    }
    if (!cfg || cfg.usuario !== usuario.id) return;
    if (!empresas.some((x) => x.id === cfg.empresa && x.papel === cfg.papel))
      return;
    if (
      contextoNuvem &&
      (contextoNuvem.empresa !== cfg.empresa ||
        contextoNuvem.papel !== cfg.papel ||
        contextoNuvem.usuario !== cfg.usuario)
    )
      return;
    ativarSombra(cfg);
  }
  let timerIndicadorSombra = null;
  function pararSombra() {
    filaSombra?.parar();
    filaSombra = null;
    if (timerIndicadorSombra !== null) {
      root.clearInterval(timerIndicadorSombra);
      timerIndicadorSombra = null;
    }
    atualizarIndicadorSombra();
  }
  function ativarSombra(cfg) {
    filaSombra = criarFilaSombra({
      storage: root.localStorage,
      base: CFG.storageKey,
      api,
      empresa: cfg.empresa,
      papel: cfg.papel,
      novoId: () => root.crypto.randomUUID(),
      locks: root.navigator.locks,
    });
    filaSombra.iniciar();
    atualizarIndicadorSombra();
    timerIndicadorSombra = root.setInterval(atualizarIndicadorSombra, 20000);
  }
  d.addEventListener("f5tec:os-salva", (ev) => {
    if (!filaSombra) return;
    try {
      Promise.resolve(filaSombra.enfileirar(ev.detail?.os))
        .then(atualizarIndicadorSombra)
        .catch((e) => {
          aviso(e.message);
          atualizarIndicadorSombra();
        });
    } catch (e) {
      aviso(e.message);
      atualizarIndicadorSombra();
    }
  });
  el("SombraAtivar").addEventListener("click", () =>
    executar(async () => {
      const e = empresas.find((x) => x.id === el("Empresa").value);
      if (!api?.usuario() || !e)
        throw new Error(
          "Entre na conta e selecione uma empresa para ativar a cópia em segundo plano.",
        );
      const cfg = {
        empresa: e.id,
        usuario: api.usuario().id,
        papel: e.papel,
      };
      try {
        root.localStorage.setItem(chaveSombra, JSON.stringify(cfg));
      } catch {
        throw new Error("Armazenamento local indisponível para a fila sombra.");
      }
      pararSombra();
      ativarSombra(cfg);
      aviso(
        "Cópia em segundo plano ativa para esta empresa. O salvamento local não muda; quando houver conexão, as cópias seguem para a nuvem. O painel mostra que está ativa; o aviso do rodapé só aparece com pendência ou falha real.",
      );
    }),
  );
  el("SombraParar").addEventListener("click", () =>
    executar(async () => {
      pararSombra();
      try {
        root.localStorage.removeItem(chaveSombra);
      } catch {
        /* sem armazenamento persistente */
      }
      aviso(
        "Cópia em segundo plano parada. As pendências ficam guardadas até a próxima ativação; nada local foi apagado.",
      );
    }),
  );
  el("Uso").addEventListener("click", () =>
    executar(async () => {
      const e = empresas.find((x) => x.id === el("Empresa").value);
      if (!api?.usuario() || !e)
        throw new Error("Entre na conta e selecione uma empresa.");
      const u = await api.rpc("f5_uso", { p_empresa: e.id });
      const cfgs = await api.rpc("f5_ler_config", { p_empresa: e.id });
      const mb = (n) => (Number(n || 0) / 1048576).toFixed(1) + " MB";
      el("UsoEstado").textContent =
        `Banco: ${mb(u.bancoBytes)} de ${mb(u.limites.bancoBytes)} · Fotos: ${mb(u.fotos.bytes)} de ${mb(u.limites.fotosBytes)} (${u.fotos.objetos} objetos) · Pendências da fila: ${filaSombra?.pendencias() ?? 0} · Configurações na nuvem: ${Object.keys(cfgs || {}).join(", ") || "nenhuma"}. ` +
        (u.alertas?.length
          ? u.alertas.join(" ")
          : "Dentro dos limites do plano FREE.");
    }),
  );
  // Restauração silenciosa da sessão do técnico ao abrir a página.
  (async () => {
    try {
      const raw = root.localStorage.getItem(chaveSessao);
      if (!raw) return;
      const s = JSON.parse(raw);
      if (!s?.acesso || !s?.refresh || !s?.url || !s?.chave) return;
      el("URL").value = s.url;
      el("Chave").value = s.chave;
      api = novoCliente();
      await api.usarRecuperacao(s.acesso, s.refresh);
      await carregarEmpresas();
      // A cópia em segundo plano salva é retomada sozinha em carregarEmpresas.
      atualizarIndicadorSombra();
      estado();
    } catch {
      /* Sessão expirada ou nuvem fora do ar: o login manual continua e nada local se perde. */
      estado();
    }
  })();
  atualizarIndicadorSombra();
  estado();
}
