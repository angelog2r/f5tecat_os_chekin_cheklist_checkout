import { criarClienteNuvem } from "./nuvem-api.mjs?v=26";
const projeto = "https://ddkyxrzepniotaqhnqra.supabase.co";
export function lerRetornoRecuperacao(hash) {
  if (typeof hash !== "string" || hash.length > 20000) return null;
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  if (
    p.getAll("type").length !== 1 ||
    p.get("type") !== "recovery" ||
    p.getAll("access_token").length !== 1 ||
    p.getAll("refresh_token").length !== 1
  )
    return null;
  const acesso = p.get("access_token"),
    refresh = p.get("refresh_token");
  if (
    ![acesso, refresh].every(
      (v) =>
        typeof v === "string" &&
        v.length > 0 &&
        v.length <= 8192 &&
        /^[A-Za-z0-9_.-]+$/.test(v),
    )
  )
    return null;
  return { acesso, refresh };
}
export function iniciarConta(root) {
  const d = root.document,
    el = (id) => d.getElementById("conta" + id);
  let retorno = lerRetornoRecuperacao(root.location.hash),
    api = null,
    ocupado = false;
  if (root.location.hash)
    root.history.replaceState(null, "", root.location.pathname);
  el("Retorno").hidden = !retorno;
  el("Aviso").textContent = retorno
    ? "Link recebido; informe a chave publicável da assistência e confira o link."
    : "Informe a chave publicável e o email da conta para solicitar um link.";
  const cliente = () =>
    criarClienteNuvem({
      url: projeto,
      chave: el("Chave").value.trim(),
      fetch: root.fetch.bind(root),
    });
  async function executar(acao) {
    if (ocupado) return;
    ocupado = true;
    for (const b of d.querySelectorAll("button")) b.disabled = true;
    try {
      await acao();
    } catch (e) {
      el("Aviso").textContent = e.message;
    } finally {
      ocupado = false;
      for (const b of d.querySelectorAll("button")) b.disabled = false;
    }
  }
  el("Solicitar").addEventListener("submit", (e) => {
    e.preventDefault();
    executar(async () => {
      const c = cliente();
      await c.solicitarRecuperacao(
        el("Email").value,
        new URL("conta.html", root.location.href).href.split(/[?#]/)[0],
      );
      el("Aviso").textContent =
        "Se o email estiver cadastrado e o serviço permitir o envio, você receberá as orientações. Confira também o spam. Este aviso não confirma a existência da conta nem a entrega do email.";
    });
  });
  el("ConfirmarLink").addEventListener("click", () =>
    executar(async () => {
      if (!retorno)
        throw new Error("Abra novamente um link de recuperação válido.");
      api = cliente();
      await api.usarRecuperacao(retorno.acesso, retorno.refresh);
      retorno = null;
      el("Alterar").hidden = false;
      el("ConfirmarLink").hidden = true;
      el("Chave").readOnly = true;
      el("Aviso").textContent =
        "Link conferido pelo serviço. Defina a nova senha.";
    }),
  );
  el("Alterar").addEventListener("submit", (e) => {
    e.preventDefault();
    executar(async () => {
      try {
        if (!api?.usuario())
          throw new Error("Confira o link de recuperação primeiro.");
        if (el("Senha").value !== el("Repetir").value)
          throw new Error("As duas senhas precisam ser iguais.");
        await api.atualizarSenha(el("Senha").value);
        api = null;
        el("Alterar").hidden = true;
        el("Aviso").textContent =
          "Senha atualizada. Volte ao sistema e entre com a nova senha. Nenhum dado local foi alterado.";
      } finally {
        el("Senha").value = "";
        el("Repetir").value = "";
      }
    });
  });
}
if (
  typeof window !== "undefined" &&
  window.document.getElementById("contaAviso")
)
  iniciarConta(window);
