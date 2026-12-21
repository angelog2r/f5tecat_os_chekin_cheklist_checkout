import {
  validarClientes,
  lerCSVClientes,
  lerXLSXClientes,
  planejarImportacaoClientes,
} from "../clientes-importacao.mjs?v=26";
import { CFG } from "./contexto.mjs?v=26";
import { exigirSemRecuperacaoPendente } from "../transacao-local.mjs?v=26";
import { estado } from "./estado.mjs?v=26";
import { contextoNuvem } from "../nuvem-ambiente.mjs?v=26";
import { confirmarAcao } from "./dialogos.mjs?v=26";
import { baixarTextoJSON } from "./backup.mjs?v=26";
const campos = [
  ["nome", "Nome"],
  ["cpf", "CPF (opcional; vazio vira 0)"],
  ["telefone", "Telefone"],
  ["telefoneAdicional", "Telefone adicional"],
  ["endereco", "Endereço"],
];
export function prepararClientes(root) {
  const d = root.document,
    el = (s) => d.getElementById("clientes" + s),
    area = d.getElementById("clientesLocal");
  if (!area) return;
  const chave = CFG.storageKey + "_clientes_v1";
  let matriz = null,
    plano = null,
    antes = null,
    ocupado = false;
  const aviso = (s) => {
    el("Aviso").textContent = s;
  };
  const permiteGravar = () =>
    !contextoNuvem || contextoNuvem.papel === "administrador";
  function ler() {
    const raw = root.localStorage.getItem(chave),
      o = raw === null ? { formato: 1, itens: [] } : JSON.parse(raw);
    if (o?.formato !== 1)
      throw new Error("Agenda inválida; preserve o original.");
    return { raw, itens: validarClientes(o.itens) };
  }
  async function executar(acao) {
    if (ocupado) return;
    ocupado = true;
    try {
      await acao();
    } catch (e) {
      aviso(e.message);
    } finally {
      ocupado = false;
      el("Aplicar").disabled = !plano || !permiteGravar();
    }
  }
  function listar() {
    const { itens } = ler(),
      busca = el("Busca").value.trim().toLowerCase(),
      filtrados = itens.filter((c) =>
        (c.nome + " " + c.cpf + " " + c.telefone).toLowerCase().includes(busca),
      );
    el("Lista").replaceChildren();
    el("Contagem").textContent =
      `${itens.length} clientes na agenda deste cache. Mostrando até 30 de ${filtrados.length} resultados. A agenda não reescreve clientes de OS antigas.`;
    for (const c of filtrados.slice(0, 30)) {
      const li = d.createElement("li"),
        b = d.createElement("button");
      b.type = "button";
      b.textContent = `Usar cadastro: ${c.nome} · ${c.telefone || "sem telefone"}`;
      b.addEventListener("click", () =>
        executar(async () => {
          if (estado.osSessaoNumero)
            throw new Error(
              "Inicie um novo atendimento antes de usar um cadastro. A OS aberta não foi alterada.",
            );
          if (
            !(await confirmarAcao(
              "Copiar nome, CPF, telefones e endereço deste cadastro para o novo atendimento? Os campos correspondentes já preenchidos serão substituídos; confira os dados antes do check-in. Não cria OS nem confirma recebimento.",
              "Usar cadastro",
              "Copiar campos",
              "Cancelar",
            ))
          )
            return;
          for (const [id, v] of Object.entries({
            cliente: c.nome,
            cpf: c.cpf,
            telefone: c.telefone,
            telefoneAdicional: c.telefoneAdicional,
            enderecoEntrega: c.endereco,
          })) {
            const campo = d.getElementById(id);
            campo.value = v;
            campo.dispatchEvent(new root.Event("input", { bubbles: true }));
            campo.dispatchEvent(new root.Event("change", { bubbles: true }));
          }
          aviso(
            "Cadastro copiado para o novo atendimento. Confira e salve normalmente; nenhuma OS antiga foi reescrita.",
          );
        }),
      );
      li.append(b);
      el("Lista").append(li);
    }
  }
  function invalidar() {
    plano = null;
    el("Aplicar").disabled = true;
    el("Previa").replaceChildren();
  }
  el("Arquivo").addEventListener("change", () =>
    executar(async () => {
      invalidar();
      matriz = null;
      if (!permiteGravar())
        throw new Error("Importação no cache de nuvem exige administrador.");
      const arquivo = el("Arquivo").files?.[0];
      el("Arquivo").value = "";
      if (!arquivo) return;
      if (arquivo.size > 5000000) throw new Error("Arquivo acima de 5 MB.");
      let origem;
      if (/\.xlsx$/i.test(arquivo.name)) {
        const r = lerXLSXClientes(
          new Uint8Array(await arquivo.arrayBuffer()),
          root.DOMParser,
        );
        matriz = r.linhas;
        origem = `XLSX, primeira planilha: ${r.planilha}`;
      } else if (/\.csv$/i.test(arquivo.name)) {
        matriz = lerCSVClientes(
          await arquivo.text(),
          el("Separador").value || undefined,
        );
        origem = "CSV";
      } else
        throw new Error(
          "Use CSV UTF-8 ou XLSX (não XLS antigo, arquivo com senha ou macros).",
        );
      el("Mapeamento").replaceChildren();
      for (const [chave, rotulo] of campos) {
        const label = d.createElement("label"),
          select = d.createElement("select");
        select.id = "clientesColuna_" + chave;
        label.htmlFor = select.id;
        label.textContent = rotulo;
        const ignorar = d.createElement("option");
        ignorar.value = "-1";
        ignorar.textContent = "Não importar esta coluna";
        select.append(ignorar);
        matriz[0].forEach((cabecalho, i) => {
          const o = d.createElement("option");
          o.value = String(i);
          o.textContent = `${i + 1}: ${cabecalho.slice(0, 100) || "sem título"}`;
          select.append(o);
        });
        select.addEventListener("change", invalidar);
        el("Mapeamento").append(label, select);
      }
      aviso(
        `${origem} · ${matriz.length - 1} linhas lidas. Primeira linha é cabeçalho. Mapeie as colunas e gere a prévia; nada foi gravado/enviado.`,
      );
    }),
  );
  el("Prever").addEventListener("click", () =>
    executar(async () => {
      invalidar();
      if (!matriz) throw new Error("Escolha um arquivo primeiro.");
      const snapshot = ler();
      antes = snapshot.raw;
      const mapa = Object.fromEntries(
        campos.map(([k]) => [
          k,
          Number(d.getElementById("clientesColuna_" + k).value),
        ]),
      );
      plano = planejarImportacaoClientes(matriz, mapa, snapshot.itens, () =>
        root.crypto.randomUUID(),
      );
      el("Previa").replaceChildren();
      for (const c of plano.novos.slice(0, 20)) {
        const li = d.createElement("li");
        li.textContent = `Importar: ${c.nome} · CPF ${c.cpf} · ${c.telefone || "sem telefone"}`;
        el("Previa").append(li);
      }
      for (const erro of plano.erros.slice(0, 50)) {
        const li = d.createElement("li");
        li.textContent = `Ignorar linha ${erro.linha}: ${erro.motivo}`;
        el("Previa").append(li);
      }
      aviso(
        `Prévia: ${plano.novos.length} novos, ${plano.erros.length} ignorados de ${plano.total} linhas. Mostrando até 20 novos e 50 avisos. Nenhum cadastro existente/OS será reescrito; duplicatas não são mescladas.`,
      );
    }),
  );
  el("Aplicar").addEventListener("click", () =>
    executar(async () => {
      if (!permiteGravar() || !plano)
        throw new Error("Prévia válida e permissão são necessárias.");
      if (!plano.novos.length)
        throw new Error("Nenhum cliente novo válido nesta prévia.");
      if (!root.navigator.locks?.request)
        throw new Error(
          "Importação exige Web Locks em HTTPS para conferir concorrência.",
        );
      const selecionado = plano;
      if (
        !(await confirmarAcao(
          `Adicionar ${plano.novos.length} cadastros e ignorar ${plano.erros.length} linhas? A agenda atual será baixada antes. Isso não cria OS, não substitui histórico nem envia WhatsApp. No cache de nuvem, use depois a ação de sincronizar bases.`,
          "Importar clientes",
          "Adicionar cadastros",
          "Cancelar",
        ))
      )
        return;
      await root.navigator.locks.request(CFG.storageKey, () => {
        exigirSemRecuperacaoPendente(root.localStorage, CFG.storageKey);
        const atual = ler();
        if (atual.raw !== antes || plano !== selecionado)
          throw new Error(
            "A agenda/prévia mudou. Gere uma nova prévia antes de importar.",
          );
        const itens = validarClientes([...atual.itens, ...plano.novos]);
        baixarTextoJSON(
          atual.raw || JSON.stringify({ formato: 1, itens: [] }),
          "f5tec_clientes_antes_importacao.json",
        );
        root.localStorage.setItem(chave, JSON.stringify({ formato: 1, itens }));
      });
      invalidar();
      listar();
      aviso(
        "Cadastros adicionados à agenda local deste cache. O backup completo também os inclui. Sincronização é uma ação explícita separada; nenhuma OS existente foi alterada.",
      );
    }),
  );
  el("Exportar").addEventListener("click", () =>
    executar(async () => {
      const atual = ler();
      baixarTextoJSON(
        JSON.stringify({ formato: 1, itens: atual.itens }),
        "f5tec_agenda_clientes.json",
      );
      aviso(
        "Exportação da agenda solicitada. Para restauração do conjunto, use o backup completo.",
      );
    }),
  );
  el("Busca").addEventListener("input", () => executar(async () => listar()));
  area.addEventListener("toggle", () => {
    if (area.open) executar(async () => listar());
  });
  root.addEventListener("f5tec:bases-atualizadas", () =>
    executar(async () => {
      invalidar();
      listar();
    }),
  );
  if (!permiteGravar()) {
    el("Arquivo").disabled = true;
    el("Prever").disabled = true;
  }
}
