// Modo sombra: cópia da base local para a nuvem em segundo plano.
// A base local é sempre a verdade: autosave imediato como sempre; a nuvem
// recebe cópias por uma fila persistente com repetição automática. Se a nuvem
// pausar, cair ou faltar internet, o envio é tentado novamente em segundo
// plano. O indicador só aparece com pendência real ou falha confirmada; a
// integridade da base local não pode ser presumida a partir desse indicador.
import {
  carimboNuvem,
  criarSincronizadorNuvem,
  dadosParaNuvem,
  validarEstadoNuvem,
} from "./nuvem-sincronizacao.mjs?v=26";
import { validarHistorico } from "../utils.mjs?v=26";
import { exigirSemRecuperacaoPendente } from "./transacao-local.mjs?v=26";
import {
  comprimirFotoNuvem,
  hashBytesFoto,
  montarCaminhoFotoNuvem,
} from "./fotos-nuvem.mjs?v=26";

const uuid = (s) =>
  typeof s === "string" &&
  /^[a-f0-9]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

const chavesSombra = (base) => [
  base,
  base + ":nuvem-sombra",
  base + ":sequencias",
];

export function recuperarJournalSombra(storage, base) {
  const chave = base + ":nuvem-sombra-journal",
    raw = storage.getItem(chave);
  if (raw === null) return false;
  const j = JSON.parse(raw);
  if (
    j?.versao !== 1 ||
    !Array.isArray(j.antes) ||
    j.antes.length !== 3 ||
    j.antes.some((v) => v !== null && typeof v !== "string")
  )
    throw new Error("Journal do modo sombra inválido. Preserve os originais.");
  chavesSombra(base).forEach((k, i) => {
    if (j.antes[i] === null) storage.removeItem(k);
    else storage.setItem(k, j.antes[i]);
  });
  storage.removeItem(chave);
  return true;
}

// Persistência do modo sombra sobre a base LOCAL (sem cache isolado):
// histórico completo + metadados de revisão + contador de numeração.
export function criarPersistenciaSombra(storage, base) {
  function lerLocal() {
    exigirSemRecuperacaoPendente(storage, base);
    return validarHistorico(JSON.parse(storage.getItem(base) || "[]"));
  }
  return Object.freeze({
    lerLocal,
    lerEstado() {
      exigirSemRecuperacaoPendente(storage, base);
      const raw = storage.getItem(base + ":nuvem-sombra");
      return raw === null ? null : validarEstadoNuvem(JSON.parse(raw));
    },
    gravarEstado(s) {
      exigirSemRecuperacaoPendente(storage, base);
      storage.setItem(
        base + ":nuvem-sombra",
        JSON.stringify(validarEstadoNuvem(s)),
      );
    },
    async aplicarLocal(dados, s, esperado) {
      exigirSemRecuperacaoPendente(storage, base);
      const antes = chavesSombra(base).map((k) => storage.getItem(k)),
        raw = antes[0];
      if (
        (await carimboNuvem(validarHistorico(JSON.parse(raw || "[]")))) !==
          esperado ||
        storage.getItem(base) !== raw
      )
        throw new Error(
          "A base local mudou antes da aplicação. Cópia atual preservada.",
        );
      const validos = validarHistorico(dados),
        estado = validarEstadoNuvem(s),
        seq = JSON.parse(antes[2] || "{}");
      if (
        !seq ||
        Array.isArray(seq) ||
        typeof seq !== "object" ||
        Object.entries(seq).some(
          ([ano, n]) =>
            !/^\d{4}$/.test(ano) ||
            !Number.isSafeInteger(n) ||
            n < 0 ||
            n > 9999999999,
        )
      )
        throw new Error("Contador local inválido.");
      for (const os of [...validos, ...JSON.parse(raw || "[]")]) {
        const [ano, n] = os.numero.split("-");
        seq[ano] = Math.max(seq[ano] || 0, Number(n));
      }
      if (chavesSombra(base).some((k, i) => storage.getItem(k) !== antes[i]))
        throw new Error("Base mudou em outra aba. Nada foi aplicado.");
      const journal = base + ":nuvem-sombra-journal";
      if (storage.getItem(journal) !== null)
        throw new Error(
          "Existe uma aplicação interrompida; recarregue para recuperar.",
        );
      exigirSemRecuperacaoPendente(storage, base);
      storage.setItem(journal, JSON.stringify({ versao: 1, antes }));
      try {
        chavesSombra(base).forEach((k, i) => {
          const valor = [
            JSON.stringify(validos),
            JSON.stringify(estado),
            JSON.stringify(seq),
          ][i];
          storage.setItem(k, valor);
        });
        storage.removeItem(journal);
      } catch {
        try {
          recuperarJournalSombra(storage, base);
        } catch {
          throw new Error(
            "Aplicação interrompida. Recarregue para recuperar; journal preservado.",
          );
        }
        throw new Error(
          "Falha de gravação. Base anterior recuperada; originais preservados.",
        );
      }
    },
  });
}

export function validarFilaFotos(raw) {
  if (raw === null) return { versao: 1, pendentes: [], enviadas: {} };
  const f = JSON.parse(raw);
  if (
    f?.versao !== 1 ||
    !Array.isArray(f.pendentes) ||
    f.pendentes.length > 5000 ||
    f.pendentes.some((n) => !/^\d{4}-\d{4,10}$/.test(n)) ||
    !f.enviadas ||
    typeof f.enviadas !== "object" ||
    Array.isArray(f.enviadas) ||
    Object.keys(f.enviadas).some((k) => !/^[0-9a-f]{64}$/.test(k))
  )
    throw new Error("Fila de fotos inválida. Preserve os originais.");
  return {
    versao: 1,
    pendentes: [...f.pendentes],
    enviadas: { ...f.enviadas },
  };
}

function fotosDataURL(os) {
  const achadas = [];
  const andar = (v) => {
    if (typeof v === "string" && v.startsWith("data:image/")) achadas.push(v);
    else if (Array.isArray(v)) v.forEach(andar);
    else if (v && typeof v === "object") Object.values(v).forEach(andar);
  };
  andar(os?.fotos);
  return achadas;
}

export function criarFilaSombra({
  storage,
  base,
  api,
  empresa,
  papel,
  novoId,
  crypto = globalThis.crypto,
  comprimir = comprimirFotoNuvem,
  calcularCarimbo = carimboNuvem,
  locks,
}) {
  if (!uuid(empresa)) throw new Error("Empresa de nuvem inválida.");
  if (!["administrador", "tecnico", "atendente"].includes(papel))
    throw new Error("Papel de nuvem inválido.");
  const persistencia = criarPersistenciaSombra(storage, base);
  const comTrava = (acao) =>
    locks?.request ? locks.request(base, acao) : Promise.resolve().then(acao);
  const chaveEstado = base + ":nuvem-sombra";
  // Marcador somente de alerta, sem conteúdo da OS. Não é uma fila nem uma
  // trava e nunca é removido automaticamente por uma sincronização posterior.
  const chaveAlertaInclusao = base + ":nuvem-sombra-alerta-inclusao";
  let estadoEsperado;
  function exigirEstadoInalterado() {
    if (storage.getItem(chaveEstado) !== estadoEsperado)
      throw new Error(
        "Fila da cópia mudou durante a sincronização. Os dados locais e a fila atual foram preservados; tente sincronizar novamente.",
      );
  }
  const sincronizador = criarSincronizadorNuvem({
    api,
    empresa,
    papel,
    ...persistencia,
    lerEstado() {
      return comTrava(() => {
        const resultado = persistencia.lerEstado();
        estadoEsperado = storage.getItem(chaveEstado);
        return resultado;
      });
    },
    gravarEstado(estado) {
      return comTrava(() => {
        exigirEstadoInalterado();
        persistencia.gravarEstado(estado);
        estadoEsperado = storage.getItem(chaveEstado);
      });
    },
    aplicarLocal(...args) {
      return comTrava(() => {
        exigirEstadoInalterado();
        return persistencia.aplicarLocal(...args);
      });
    },
    novoId,
    preservarEnviosEmAndamento: true,
  });
  const lerFila = () =>
    validarFilaFotos(storage.getItem(base + ":nuvem-fotos"));
  const gravarFila = (f) =>
    storage.setItem(base + ":nuvem-fotos", JSON.stringify(f));
  let ultimoErro = null,
    inclusaoFalhou = false,
    timer = null,
    aoOnline = null,
    ocupado = false,
    ultimaInclusao = Promise.resolve(),
    alertaNaoPersistido = false,
    consultaAlertaFalhou = false;

  function registrarFalhaInclusao() {
    inclusaoFalhou = true;
    consultaAlertaFalhou = false;
    try {
      storage.setItem(chaveAlertaInclusao, "pendente");
    } catch {
      // Quota/permissão pode impedir o marcador. Ainda alertamos nesta página,
      // sem prometer que o aviso sobreviverá a uma recarga.
      alertaNaoPersistido = true;
    }
  }
  function existeAlertaInclusao() {
    if (inclusaoFalhou) return true;
    try {
      if (storage.getItem(chaveAlertaInclusao) !== null) inclusaoFalhou = true;
    } catch {
      inclusaoFalhou = true;
      consultaAlertaFalhou = true;
    }
    return inclusaoFalhou;
  }

  function enfileirar(os) {
    let valido, dados;
    try {
      [valido] = validarHistorico([os]);
      dados = dadosParaNuvem(valido, papel);
    } catch (erro) {
      registrarFalhaInclusao();
      throw erro;
    }
    const numero = dados.numero;
    const inclusao = ultimaInclusao.then(async () => {
      const hash = await calcularCarimbo(dados);
      // A leitura e a escrita ficam juntas sob a trava do histórico. O cálculo
      // e o envio de rede não a seguram nem atrasam o salvamento local.
      await comTrava(() => {
        const estado = validarEstadoNuvem(
          persistencia.lerEstado() || undefined,
        );
        const conhecida = estado.bases[numero];
        const entrada = {
          operacao: novoId(),
          id: conhecida?.id || null,
          revisao: conhecida?.revisao || 0,
          hash,
          dados,
        };
        // Uma operação marcada pode já ter sido aceita pela nuvem: guardá-la
        // com seu identificador permite repetir a confirmação após uma falha.
        const fila = estado.fila.filter(
          (m) => m.dados.numero !== numero || m.emEnvio,
        );
        fila.push(entrada);
        const usuario = api.usuario()?.id;
        persistencia.gravarEstado({
          ...estado,
          ...(estado.contexto || !uuid(usuario)
            ? {}
            : {
                contexto: {
                  empresa,
                  usuario,
                  papel,
                  projeto: api.projeto,
                },
              }),
          fila,
        });
      });
      const fotos = lerFila();
      if (fotosDataURL(valido).length && !fotos.pendentes.includes(numero)) {
        fotos.pendentes.push(numero);
        gravarFila(fotos);
      }
    });
    // Sincronizar outras entradas não prova que a inclusão falhada foi refeita.
    // O marcador conserva o alerta quando possível, não os dados da pendência.
    const inclusaoMonitorada = inclusao.catch((erro) => {
      registrarFalhaInclusao();
      throw erro;
    });
    ultimaInclusao = inclusaoMonitorada.catch(() => {});
    return inclusaoMonitorada;
  }

  async function processarFotos() {
    const fotos = lerFila();
    if (!fotos.pendentes.length) return 0;
    if (typeof api.storageEnviar !== "function") return 0;
    const estado = validarEstadoNuvem(persistencia.lerEstado() || undefined);
    const locais = persistencia.lerLocal();
    let enviadas = 0;
    for (const numero of [...fotos.pendentes]) {
      const os = locais.find((o) => o.numero === numero),
        baseOS = estado.bases[numero];
      if (!os || !baseOS?.id) continue;
      let falhou = false;
      for (const dataURL of fotosDataURL(os)) {
        const resumo = await hashBytesFoto(
          new TextEncoder().encode(dataURL),
          crypto,
        );
        if (fotos.enviadas[resumo]) continue;
        try {
          const { blob, largura, altura } = await comprimir(dataURL, {
            createImageBitmap: globalThis.createImageBitmap,
            criarCanvasBlob: async (bitmap, w, h, q) => {
              const canvas = document.createElement("canvas");
              canvas.width = w;
              canvas.height = h;
              canvas.getContext("2d").drawImage(bitmap, 0, 0, w, h);
              return new Promise((ok) => canvas.toBlob(ok, "image/jpeg", q));
            },
          });
          const caminho = montarCaminhoFotoNuvem(empresa, baseOS.id, resumo);
          await api.storageEnviar(caminho, blob);
          await api.rpc("f5_registrar_foto", {
            p_empresa: empresa,
            p_os: baseOS.id,
            p_caminho: caminho,
            p_bytes: blob.size,
            p_largura: largura,
            p_altura: altura,
          });
          fotos.enviadas[resumo] = true;
          gravarFila(fotos);
          enviadas++;
        } catch (e) {
          ultimoErro = e.message;
          falhou = true;
          break;
        }
      }
      if (!falhou) {
        fotos.pendentes = fotos.pendentes.filter((n) => n !== numero);
        gravarFila(fotos);
      }
    }
    return enviadas;
  }

  async function rodar() {
    if (ocupado) return { ok: true, adiado: true };
    ocupado = true;
    try {
      const resultado = await sincronizador.sincronizar();
      await processarFotos();
      // Falha real (rede/storage) só sai do indicador quando não resta nada.
      if (pendencias() === 0) ultimoErro = null;
      return { ok: true, ...resultado };
    } catch (e) {
      ultimoErro = e.message;
      return { ok: false, erro: e.message };
    } finally {
      ocupado = false;
    }
  }

  function pendencias() {
    try {
      const estado = validarEstadoNuvem(persistencia.lerEstado() || undefined),
        fotos = lerFila();
      return estado.fila.length + fotos.pendentes.length;
    } catch (e) {
      if (String(e.message).includes("operação interrompida"))
        ultimoErro = e.message;
      return 0;
    }
  }

  return Object.freeze({
    enfileirar,
    pendencias,
    sincronizarAgora: rodar,
    processarFotos,
    // O indicador só aparece com pendência real ou falha confirmada.
    indicador() {
      const n = pendencias();
      if (existeAlertaInclusao())
        return {
          tipo: "falha",
          texto: consultaAlertaFalhou
            ? "Nuvem: não foi possível consultar o alerta de inclusão. Não é possível confirmar se houve uma falha anterior. Preserve a base local e procure suporte."
            : "Nuvem: não foi possível confirmar a inclusão completa de uma cópia. A cópia desse atendimento não está garantida. Preserve a base local e procure suporte." +
              (alertaNaoPersistido
                ? " Não foi possível guardar o alerta; ele pode desaparecer ao recarregar."
                : ""),
        };
      if (ultimoErro)
        return {
          tipo: "falha",
          texto: `Nuvem: última cópia falhou — ${String(ultimoErro).split("\n")[0].slice(0, 120)} Preserve a base local e procure suporte se o aviso persistir.`,
        };
      if (n > 0)
        return {
          tipo: "pendente",
          texto: `Nuvem: ${n} ${n === 1 ? "cópia pendente" : "cópias pendentes"} em segundo plano.`,
        };
      return null;
    },
    iniciar(intervalo = 45000) {
      if (timer !== null) return;
      const disparar = () => {
        if (pendencias() > 0 || ultimoErro) rodar();
      };
      timer = setInterval(disparar, intervalo);
      if (typeof globalThis.addEventListener === "function") {
        aoOnline = () => rodar();
        globalThis.addEventListener("online", aoOnline);
      }
    },
    parar() {
      if (timer !== null) clearInterval(timer);
      timer = null;
      if (aoOnline && typeof globalThis.removeEventListener === "function")
        globalThis.removeEventListener("online", aoOnline);
      aoOnline = null;
    },
  });
}
