// Adaptador de apresentação: valores da aplicação/backup continuam ISO.
// Não seleciona nem modifica arquivos/fotos ou os calendários guiados já ocultos.
export function apresentarData(valor, tipo) {
  if (!valor) return "";
  if (tipo === "month")
    return /^(\d{4})-(\d{2})$/.test(valor)
      ? valor.slice(5) + "/" + valor.slice(0, 4)
      : "";
  const [data, hora] = valor.split("T");
  return (
    data.split("-").reverse().join("/") +
    (tipo === "datetime-local" ? " " + (hora || "") : "")
  );
}
export function interpretarData(texto, tipo) {
  const s = texto.trim();
  if (!s) return "";
  const mes = tipo === "month";
  const re = mes
    ? /^(\d{2})\/(\d{4})$/
    : tipo === "datetime-local"
      ? /^(\d{2})\/(\d{2})\/(\d{4}) ([01]\d|2[0-3]):([0-5]\d)$/
      : /^(\d{2})\/(\d{2})\/(\d{4})$/;
  const m = re.exec(s);
  if (!m) return null;
  const a = Number(m[mes ? 2 : 3]),
    mo = Number(m[mes ? 1 : 2]),
    d = mes ? 1 : Number(m[1]),
    civil = new Date(a, mo - 1, d, 12);
  if (
    a < 1900 ||
    civil.getFullYear() !== a ||
    civil.getMonth() !== mo - 1 ||
    civil.getDate() !== d
  )
    return null;
  return (
    `${a}-${String(mo).padStart(2, "0")}` +
    (mes ? "" : `-${String(d).padStart(2, "0")}`) +
    (tipo === "datetime-local" ? `T${m[4]}:${m[5]}` : "")
  );
}
export function prepararDatasPtBR(root) {
  const d = root.document;
  function adaptar(campo) {
    if (
      campo.dataset.dataPtbr ||
      campo.hidden ||
      campo.classList.contains("hidden")
    )
      return;
    const tipo = campo.type;
    campo.dataset.dataPtbr = tipo;
    const texto = d.createElement("input");
    texto.type = "text";
    texto.lang = "pt-BR";
    texto.autocomplete = "off";
    texto.inputMode = tipo === "datetime-local" ? "text" : "numeric";
    texto.id = (campo.id || "data-local-" + root.crypto.randomUUID()) + "BR";
    texto.placeholder =
      tipo === "month"
        ? "MM/AAAA"
        : tipo === "datetime-local"
          ? "DD/MM/AAAA HH:MM"
          : "DD/MM/AAAA";
    texto.setAttribute(
      "aria-label",
      (
        campo.labels?.[0]?.textContent ||
        campo.getAttribute("aria-label") ||
        campo.name ||
        "Data"
      ).trim() +
        " — " +
        texto.placeholder,
    );
    texto.required = campo.required;
    texto.disabled = campo.disabled;
    const labels = Array.from(campo.labels || []);
    for (const label of labels)
      if (label.htmlFor === campo.id) label.htmlFor = texto.id;
    const valor = Object.getOwnPropertyDescriptor(
      root.HTMLInputElement.prototype,
      "value",
    );
    function sincronizar() {
      texto.value = apresentarData(valor.get.call(campo), tipo);
      texto.setCustomValidity("");
      texto.setAttribute("aria-invalid", "false");
    }
    Object.defineProperty(campo, "value", {
      configurable: true,
      get() {
        return valor.get.call(this);
      },
      set(v) {
        valor.set.call(this, v);
        sincronizar();
      },
    });
    sincronizar();
    campo.hidden = true;
    campo.required = false;
    campo.setAttribute("aria-hidden", "true");
    campo.tabIndex = -1;
    campo.after(texto);
    const validar = () => {
      const v = interpretarData(texto.value, tipo);
      const erro =
        v === null ||
        (v && ((campo.min && v < campo.min) || (campo.max && v > campo.max)));
      texto.setCustomValidity(
        erro
          ? `Informe ${texto.placeholder} com uma data válida dentro do período permitido.`
          : "",
      );
      texto.setAttribute("aria-invalid", String(Boolean(erro)));
      valor.set.call(campo, v === null ? "" : v);
      return !erro;
    };
    texto.addEventListener("input", () => {
      if (tipo !== "datetime-local" && /^[\d/]*$/.test(texto.value)) {
        const numeros = texto.value
          .replace(/\D/g, "")
          .slice(0, tipo === "month" ? 6 : 8);
        texto.value =
          tipo === "month"
            ? numeros.slice(0, 2) +
              (numeros.length > 2 ? "/" + numeros.slice(2) : "")
            : numeros.slice(0, 2) +
              (numeros.length > 2 ? "/" + numeros.slice(2, 4) : "") +
              (numeros.length > 4 ? "/" + numeros.slice(4) : "");
      }
      validar();
      campo.dispatchEvent(new root.Event("input", { bubbles: true }));
    });
    texto.addEventListener("change", () => {
      if (validar())
        campo.dispatchEvent(new root.Event("change", { bubbles: true }));
    });
    campo.addEventListener("change", sincronizar);
  }
  const procurar = () =>
    d
      .querySelectorAll(
        'input[type="date"],input[type="month"],input[type="datetime-local"]',
      )
      .forEach(adaptar);
  procurar();
  d.addEventListener(
    "click",
    (e) => {
      const b = e.target.closest("button");
      if (!b || !b.closest(".os-operacao")) return;
      const invalido = [
        ...b.closest(".os-operacao").querySelectorAll('input[type="text"]'),
      ].find((c) => !c.validity.valid);
      if (invalido) {
        e.preventDefault();
        e.stopImmediatePropagation();
        invalido.focus();
      }
    },
    true,
  );
  const observador = new root.MutationObserver(procurar);
  observador.observe(d.body, { childList: true, subtree: true });
  return observador;
}
