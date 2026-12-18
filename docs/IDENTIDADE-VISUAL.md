# Identidade visual — F5 Tec (1.31.0)

Identidade visual única, simples, imersiva e futurista para todo o sistema.
A camada visual mudou; nenhuma regra de negócio mudou com ela.

## Paleta única (fonte: `paleta.css`)

`paleta.css` é o único lugar onde as cores são definidas por valor. Todos os
demais arquivos CSS usam os tokens `--f5-*`. Os aliases legados (`--bg`,
`--accent`, `--text`…) vivem no `:root` do `style.css` e apontam para os
tokens.

| Papel | Token | Valor |
| --- | --- | --- |
| Fundo | `--f5-fundo` | `#080d11` |
| Cartão | `--f5-carta` | `#10191f` |
| Borda | `--f5-borda` | `#31464f` |
| Texto | `--f5-texto` | `#e0ecef` |
| Texto secundário | `--f5-texto-suave` | `#9fb3ba` |
| Ação / destaque | `--f5-acao` | `#7fe4ee` |
| Progresso / sucesso | `--f5-sucesso` | `#89f6bd` |
| Aviso | `--f5-aviso` | `#efcf86` |
| Erro | `--f5-erro` | `#ff979f` |

Derivados permitidos (superfícies, alertas, brilhos e o texto escuro sobre
botões claros) também vivem em `paleta.css`. Botões de ação usam o ciano
`--f5-acao` com texto escuro `--f5-acao-texto` (`#080d11`), garantindo
contraste alto. No `dark-tech.css` restam apenas tons decorativos de gradiente,
sem duplicar papéis da paleta.

## Tipografia

Família única `--f5-fonte` (system-ui) para a interface, com títulos grandes,
entrelinha confortável e pouco texto por tela; números técnicos (código,
laudo) usam `--f5-mono` só quando necessário.

## As três frentes

1. **Abertura do cliente ("Vidro Neon", `index.html`)** — logo original F5 Tec
   (somente o lettering e “Atualização Tecnológica”, sem rosto e transparente),
   slogan "Tecnologia em foco. Cuidado em cada etapa." como título grande, um
   único botão de ação principal "novo atendimento" e três
   atalhos discretos (Triagem → `#blocoTriagem`, Diagnóstico → `#defeito`,
   Entrega → `#servicoEntrega`). Brilho ciano suave e cartões translúcidos de
   borda fina. A apresentação de carregamento (boot) continua igual.
2. **Acompanhamento ("Linha do Tempo Viva", `portal.html`)** — cinco pontos
   luminosos numa linha acendem em menta conforme a OS avança (Aparelho
   recebido → Em diagnóstico → Orçamento pronto → Em reparo → Pronto para
   entrega), sempre em linguagem do cliente, sem números nem nomenclaturas
   técnicas. Abaixo, um botão de ação do momento (ver laudo e orçamento,
   escolher pagamento, confirmar coleta ou avaliar atendimento) e atalhos
   discretos para Fotos, Pagamento e Garantia (90 dias). As transições
   respeitam `prefers-reduced-motion`.
3. **Menu técnico ("Painel Orbital", área da assistência)** — os 19 destinos
   viraram cartões grandes de toque (dois por linha no celular, três no
   desktop), cada um com título curto e uma linha dizendo o que há dentro, sem
   numeração. Mesma paleta e tipografia do resto do sistema.

## Teczinho (mascote)

Base: a imagem original recortada enviada pelo Angelo, copiada sem alterações
para `assets/teczinho/teczinho-{acenando,pensando,comemorando}.png`; todas as
poses usam o mesmo personagem e a mesma transparência, sem moldura ou fundo.

**Onde aparece**: somente na área do cliente — na abertura (`index.html`) e no
acompanhamento (`portal.html`). Nunca na área técnica: o CSS esconde o mascote
quando o formulário do cliente está oculto ou o menu do técnico está aberto.

**Como se comporta**:

- Pequeno, fixo num canto da tela, com a fala ao lado; o `body` reserva espaço
  para que ele nunca cubra botões, campos ou preços em qualquer largura.
- Na entrada, uma dica curta e prática muda junto com cada pergunta (nome,
  dados de contato, modelo, defeito e demais campos); no acompanhamento, a fala
  acompanha orçamento, pagamento e entrega em linguagem do cliente.
- O rosto, as roupas, a cicatriz, os óculos e a corrente nunca são redesenhados
  nem substituídos por outro personagem entre telas.
- Tocar no avatar esconde ou mostra a fala (nada de modal, texto longo ou
  risada forçada).

## Onde cada peça vive

| Peça | Arquivo |
| --- | --- |
| Tokens de cor/tipografia | `paleta.css` |
| Abertura + cartões do menu | `dark-tech.css` (seção "Identidade visual única") |
| Teczinho | `modules/teczinho.mjs` + `teczinho.css` |
| Linha do tempo do portal | `portal.css` + `modules/portal-interface.mjs` |
| Regras de estilo (sem CSS inline) | `scripts/regras-estilos.cjs` |
| Specs visuais | `tests/browser/identidade-visual.spec.cjs` e specs de menu/abertura |
