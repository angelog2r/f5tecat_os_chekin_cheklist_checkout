// Contratos puros de links/fotos: sem DOM, armazenamento ou efeitos de rede.
export function validarLinkFotoPublica(valor, provedor) {
  try {
    const url = new URL(String(valor).trim());
    if (url.username || url.password || url.port || url.hash) return null;
    if (provedor === "onlyfiles") {
      if (
        url.hostname !== "onlyfiles.com" ||
        url.protocol !== "https:" ||
        url.search
      )
        return null;
      const caminho = /^\/([a-zA-Z0-9_-]{8,64})(?:\/([^/]+))?$/.exec(
        url.pathname,
      );
      if (!caminho) return null;
      const nome = caminho[2] ? decodeURIComponent(caminho[2]) : "";
      if (nome && !/^[\p{L}\p{N}_. ()-]+$/u.test(nome)) return null;
      return `https://onlyfiles.com/${caminho[1]}${nome ? `/${encodeURIComponent(nome)}` : ""}`;
    }
    if (provedor === "tmpfiles") {
      if (
        !["tmpfiles.org", "www.tmpfiles.org"].includes(url.hostname) ||
        !["http:", "https:"].includes(url.protocol)
      )
        return null;
      // Aceita www, nomes escapados e o parâmetro de download conhecido.
      // Mantém a validação de host/caminho; nunca aceita URLs arbitrárias.
      if (
        url.search &&
        url.search !== "?download=1" &&
        url.search !== "?download"
      )
        return null;
      const caminho = /^\/(?:dl\/)?([a-zA-Z0-9_-]+)\/([^/]+)$/.exec(
        url.pathname,
      );
      if (!caminho) return null;
      const nome = decodeURIComponent(caminho[2]);
      if (!/^[\p{L}\p{N}_. ()-]+$/u.test(nome) || nome === "." || nome === "..")
        return null;
      // IDs novos alfanuméricos apontam para a página que exibe a foto.
      // O download direto atual exige token do servidor; não invente /dl/id.
      const prefixo = /^\d+$/.test(caminho[1]) ? "dl/" : "";
      return `https://tmpfiles.org/${prefixo}${caminho[1]}/${encodeURIComponent(nome)}`;
    }
    if (url.search || url.protocol !== "https:") return null;
    if (
      provedor === "litterbox" &&
      url.hostname === "litter.catbox.moe" &&
      /^\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(url.pathname)
    )
      return url.href;
    if (
      provedor === "0x0" &&
      url.hostname === "0x0.st" &&
      /^\/[a-zA-Z0-9_-]+(?:\.(jpg|jpeg|png|webp))?$/.test(url.pathname)
    )
      return url.href;
    if (
      provedor === "catbox" &&
      url.hostname === "files.catbox.moe" &&
      /^\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(url.pathname)
    )
      return url.href;
  } catch {
    /* URL inválida é recusada pelo retorno null, sem expor o erro bruto. */
  }
  return null;
}

export function montarMensagemComLinksFotos(
  textoBase,
  urls,
  categorias = null,
) {
  let ultimaCategoria = null,
    fotoCategoria = 0;
  const linhas = [];
  urls.forEach((valor, i) => {
    const destino = new URL(String(valor).trim());
    if (destino.protocol !== "https:")
      throw new Error(
        "Link de foto inválido. Nenhuma mensagem incompleta foi preparada.",
      );
    if (categorias && categorias[i] !== ultimaCategoria) {
      ultimaCategoria = categorias[i];
      fotoCategoria = 0;
      linhas.push(`\n*${ultimaCategoria}*`);
    }
    linhas.push(
      `Foto ${categorias ? ++fotoCategoria : i + 1}:\n${destino.href}\n`,
    );
  });
  return `${textoBase}\n\n*FOTOS DO ATENDIMENTO*\n${linhas.join("\n")}`;
}
