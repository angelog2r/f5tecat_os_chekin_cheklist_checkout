// Compatibilidade de endereço, sem inicializar app nem ler/apagar dados locais.
const link = document.getElementById("enderecoPrincipal");
const destino = new URL(link.getAttribute("href"), location.href);
destino.search = location.search;
destino.hash = location.hash;
link.href = destino.href;
location.replace(destino.href);
