// Validação de apresentação. Não corrige, arredonda ou grava entrada inválida.
export function erroValor(
  texto,
  {
    positivo = false,
    percentual = false,
    inteiro = false,
    opcional = false,
  } = {},
) {
  const s = String(texto ?? "").trim();
  if (!s && opcional) return "";
  if (!(inteiro ? /^\d{1,8}$/ : /^\d{1,8}(?:[.,]\d{1,2})?$/).test(s))
    return inteiro
      ? "Informe uma quantidade inteira maior que zero."
      : "Use um valor sem milhares, com até duas casas decimais (ex.: 1234,56).";
  const n = Number(s.replace(",", "."));
  if ((positivo && n <= 0) || (percentual && n > 100))
    return percentual
      ? "Informe uma taxa entre 0 e 100%."
      : "Informe um valor maior que zero.";
  return "";
}
export function prepararValidacaoValores(root) {
  const d = root.document;
  function validar(c, exigir = false) {
    if (c.disabled || c.type === "file") return true;
    const monetario = c.inputMode === "decimal",
      inteiro = c.id === "quantidadeRegistro";
    if (!monetario && !inteiro) return true;
    const msg = erroValor(c.value, {
      inteiro,
      positivo:
        inteiro ||
        ["valorTroco", "finManualValor", "valorRegistro"].includes(c.id),
      percentual: c.id === "taxaCartao",
      opcional: !exigir && !c.required && !inteiro,
    });
    c.setCustomValidity(msg);
    c.setAttribute("aria-invalid", String(!!msg));
    let e = c.parentElement.querySelector(
      '[data-erro-valor="' + (c.id || c.name) + '"]',
    );
    if (!e) {
      e = d.createElement("small");
      e.dataset.erroValor = c.id || c.name;
      e.className = "text-danger";
      e.setAttribute("role", "alert");
      c.after(e);
    }
    e.textContent = msg;
    return !msg;
  }
  d.addEventListener(
    "input",
    (e) => {
      if (e.target instanceof root.HTMLInputElement) validar(e.target);
    },
    true,
  );
  const grupos = {
    finQuitar: ["finTaxa"],
    finRepasseSalvar: ["finRepasseValor"],
    finManualSalvar: ["finManualValor"],
    catalogoSalvar: ["catalogoPreco"],
    btnAdicionarRegistro: [
      "valorRegistro",
      "descontoRegistro",
      "quantidadeRegistro",
    ],
  };
  d.addEventListener(
    "click",
    (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      let campos = (grupos[b.id] || []).map((id) => d.getElementById(id));
      const f = b.closest("form");
      if (f && f.id !== "formOS")
        campos = [...f.querySelectorAll('input[inputmode="decimal"]')];
      const invalido = campos.find(
        (c) =>
          c &&
          !validar(
            c,
            ["finManualValor", "finRepasseValor", "catalogoPreco"].includes(
              c.id,
            ),
          ),
      );
      if (invalido) {
        e.preventDefault();
        e.stopImmediatePropagation();
        invalido.focus();
      }
    },
    true,
  );
}
