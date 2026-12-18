// backup: contratos ES explícitos, sem efeitos na importação.
import {
  LIMITE_BACKUP_BYTES,
  STORAGE_KEY,
  validarHistorico,
} from "./contexto.mjs?v=26";
import { confirmarAcao, mostrarAlerta } from "./dialogos.mjs?v=26";
import { alternarModo } from "./acesso-navegacao.mjs?v=27";
import { getHistorico, setHistorico } from "./historico-repositorio.mjs?v=26";
import { renderizarHistorico } from "./historico-interface.mjs?v=26";
import { reiniciarFormulario } from "./atendimento.mjs?v=27";

export function baixarJSON(obj, nome) {
  baixarTextoJSON(JSON.stringify(obj, null, 2), nome);
}

export function baixarTextoJSON(texto, nome) {
  return baixarArquivoTexto(texto, nome, "application/json");
}

export function baixarArquivoTexto(texto, nome, tipo) {
  const blob = new Blob([texto], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportarBackup() {
  const dados = getHistorico();
  if (!dados.length) {
    mostrarAlerta("Nada para exportar.", "Backup");
    return;
  }
  baixarJSON(
    dados,
    `f5tec_backup_${new Date().toISOString().slice(0, 10)}.json`,
  );
}

export async function importarBackup(file) {
  if (!file) return;
  try {
    if (file.size > LIMITE_BACKUP_BYTES)
      throw new Error("O backup excede o limite de 50 MiB.");
    let entrada;
    try {
      entrada = JSON.parse(await file.text());
    } catch {
      throw new Error(
        "O backup não contém JSON válido ou não pôde ser lido. Nenhum dado foi importado.",
      );
    }
    const registrosValidos = validarHistorico(entrada);
    const ok = await confirmarAcao(
      `Importar ${registrosValidos.length} OS? Os registros atuais serão substituídos (o backup atual será baixado antes; arquivos antigos podem conter senhas).`,
      "Importar Backup",
      "Importar",
      "Cancelar",
    );
    if (!ok) return;
    const atualRaw = localStorage.getItem(STORAGE_KEY);
    if (atualRaw) {
      // Preserva o arquivo original mesmo se estiver corrompido, antes de substituir.
      let atuais;
      try {
        atuais = validarHistorico(JSON.parse(atualRaw));
      } catch {
        atuais = null;
      }
      if (atuais)
        baixarJSON(atuais, `f5tec_backup_pre_import_${Date.now()}.json`);
      else
        baixarTextoJSON(
          atualRaw,
          `f5tec_recuperacao_original_${Date.now()}.json`,
        );
    }
    setHistorico(registrosValidos, true);
    reiniciarFormulario();
    alternarModo("historico", true);
    renderizarHistorico();
    await mostrarAlerta(
      `${registrosValidos.length} OS importadas com sucesso.`,
      "Sucesso",
    );
  } catch (e) {
    await mostrarAlerta("Erro ao importar: " + e.message, "Erro");
  }
}
