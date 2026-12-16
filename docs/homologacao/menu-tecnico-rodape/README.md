# Correção de posição do menu técnico — 1.27.1

Pedido esclarecido pelo usuário após a publicação 1.27.0: as funções numeradas pertencem ao menu oculto da Área técnica no rodapé, liberadas por senha; não devem aparecer no topo.

## Alteração limitada

- A única navegação existente foi movida de `main` para `#acessoTecnico > #conteudoAssistencia`, sem duplicar botões, IDs ou funções.
- As abas continuam enumeradas no mesmo nível. No menu, os botões são dispostos em lista/grade sem rolagem horizontal que esconda funções.
- Antes da senha, o conteúdo permanece `hidden`/`inert`. Senha incorreta não revela as abas.
- Após desbloquear, o menu pode ser recolhido e reaberto. Trocar de função não move a navegação para o topo nem apaga campos.
- Bloquear novamente recolhe e oculta o conteúdo protegido.
- As outras nove correções, o tratamento das fotos e os PDFs não foram alterados.

## Evidências fictícias

- `menu-desbloqueado-390.png` e `menu-desbloqueado-1280.png`: menu enumerado após senha sintética de teste.
- `menu-recolhido-390.png` e `menu-recolhido-1280.png`: navegação recolhida, sem menu no topo.

## Testes

- Interface/navegação: **21/21 aprovados**.
- Navegador: **4/4 aprovados**, incluindo senha incorreta/correta, acesso, recolhimento, reabertura, bloqueio, preservação de campos, seleção, recarga, acessibilidade e larguras 320/390/1280.
- Regressão das nove correções, orçamento e decisões locais: **26/26 aprovados**.
- Navegador das nove correções: **7/7 aprovados**.
- Lint, formatação e build aprovados na primeira conferência do ajuste.

**Publicação autorizada pelo usuário.** Merge e implantação condicionados aos gates integrais do GitHub e ao ensaio de retorno byte a byte. Baseline da produção 1.27.0: commit 19156efc371afc1ef318f1e581309fcc4a6139c1, Pages run 49582359815.
