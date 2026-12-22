/* Configurações locais: tema, empresa em uso e atalho Ctrl+K.
 * Não toca em senhas, nem em configurações da nuvem. O tema é preferência
 * local deste navegador/perfil e a empresa reflete apenas a base local isolada.
 */

let tema = "escuro";

function aplicarTema(valor) {
  tema = valor === "claro" ? "claro" : "escuro";
  document.documentElement.dataset.tema = tema;
}

function preencherEmpresa() {
  const seletor = document.getElementById("seletorEmpresa");
  if (!seletor) return;
  const locais = ["F5 Tec", "Base local", "Homologação"];
  seletor.replaceChildren();
  for (const n of locais) {
    const o = document.createElement("option");
    o.value = n;
    o.textContent = n;
    if (n === "F5 Tec") o.selected = true;
    seletor.append(o);
  }
}

function mostrarPainel() {
  const panel = document.getElementById("abaConfiguracoes");
  if (!panel) return;
  preencherEmpresa();
  const selTema = document.getElementById("seletorTema");
  if (selTema) {
    selTema.value = tema;
    selTema.addEventListener("change", () => {
      aplicarTema(selTema.value);
    });
  }
  const selEmpresa = document.getElementById("seletorEmpresa");
  if (selEmpresa) {
    selEmpresa.addEventListener("change", () => {
      const note = document.getElementById("nuvemSombraAviso");
      if (note && note.textContent && !note.hidden) return;
    });
  }
}

export function prepararConfiguracoes(root) {
  if (!root || !root.document) return;
  const d = root.document;
  aplicarTema(d.documentElement.dataset.tema || "escuro");

  // Ctrl+K: foca o seletor de funções do menu técnico.
  d.addEventListener("keydown", (ev) => {
    if (!(ev.ctrlKey || ev.metaKey) || ev.key.toLowerCase() !== "k") return;
    ev.preventDefault();
    const tablist = d.querySelector(".technical-menu-tabs");
    if (!tablist) return;
    const primeiro = tablist.querySelector(".mode-btn[data-modo]");
    primeiro?.focus();
  });

  // Observa alterações do seletor de tema feitas diretamente.
  d.addEventListener("change", (ev) => {
    if (ev.target.id === "seletorTema") aplicarTema(ev.target.value);
  });

  // Exibe o painel quando a aba Configurações é ativada.
  const observar = new MutationObserver(() => {
    const panel = d.getElementById("abaConfiguracoes");
    if (panel && !panel.hidden && panel.offsetParent !== null) mostrarPainel();
  });
  observar.observe(d.body, {
    attributes: true,
    attributeFilter: ["data-modo-ativo"],
  });
}
