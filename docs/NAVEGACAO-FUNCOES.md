# Navegação por funções independentes

## Pedido

Manter as cinco abas originais bem definidas, criar novas abas no mesmo nível para funções adicionais, não colocar mais funções dentro das abas existentes, retirar os botões “Pular apresentação” e o aviso global de “Homologação parcial”.

## Organização implementada

Uma única barra de abas no conteúdo principal, com rolagem horizontal em telas estreitas, sem uma segunda navegação dentro das funções:

1. Triagem e Check-in.
2. Vistoria e Diagnóstico.
3. Orçamento e Aprovação.
4. Execução e Check-out.
5. Histórico e Encerramento.
6. Financeiro.
7. Catálogo.
8. Quadro.
9. Calendário.
10. Clientes e aparelhos.
11. OS interna (vínculos, comentários internos e avaliação local).
12. Lembretes.
13. Contratos.
14. Estoque.
15. Importar clientes.
16. Assinaturas.
17. Backup completo.
18. Base anterior.
19. Equipe e nuvem — continua exigindo opt-in de homologação e desbloqueio local; não ativa serviços.

As funções adicionais saem de dentro do Histórico, Orçamento ou recolhível da Área técnica. Os componentes existentes são reaproveitados; a gestão mostra uma função por vez, sem suas abas internas anteriores. O rodapé mantém somente os controles de acesso/bloqueio da assistência.

## Preservação

- Dados e namespaces de armazenamento não são migrados, apagados ou importados por navegar.
- As abas técnicas e adicionais continuam pedindo senha local. Essa conveniência não é autenticação de servidor. Os controles remotos de JWT, empresa e papel permanecem independentes.
- Seleção de aba, painel visível, teclado e restauração de sessão técnica acompanham as novas funções. Bloquear retorna ao cliente e torna os painéis adicionais inativos.
- Execução/Check-out continua com suas condições originais de liberação. Aprovação, quitação, repasse, evidências e regras de atendimento não foram alteradas.
- Nenhuma mudança nos campos, regras, upload, hospedagem ou composição das fotos. Não há nova aceitação de funcionalidade de fotos.
- A apresentação continua com encerramento automático e recuperação de falhas, sem os botões de pular. Escape permanece como interação nativa de diálogo, sem cancelar a inicialização.
- O aviso global obsoleto de homologação parcial foi removido. Os avisos específicos de serviços realmente não ativados continuam, para não sugerir login/sincronização/envio reais homologados.

## Verificação

Testes de navegação atualizados para usar as novas abas em lugar dos resumos/recolhíveis antigos. Os testes de domínio e os critérios financeiros são mantidos; o teste de grafo continua distinguindo entradas independentes.

Os cenários de navegação conferem a barra única, cinco abas originais, painel financeiro independente, autenticação/cancelamento/foco, todas as funções de gestão, larguras 320/390/1280, restauração de sessão e bloqueio, sem requisições externas.

Resultados locais da entrega:

- `npm run check`: 741 testes aprovados, nenhuma falha; inclui lint, formatação e sintaxe.
- `npm run build` e `git diff --check`: aprovados.
- Lote consolidado de navegador: 37 testes aprovados, nenhuma falha, incluindo navegação, Financeiro, atendimento, assinatura, backup, restauração, operação offline e interfaces de nuvem estritamente simuladas. Não comprova serviços reais.
- Outros lotes focados também conferiram cadastro/importação, catálogo, contratos/estoque e gestão local. Os testes passaram a selecionar explicitamente a aba de cada função; não forçam a exibição de painéis ocultos.
- Capturas geradas automaticamente pelos testes foram descartadas das alterações; nenhuma imagem de evidência existente foi substituída.

## Regra para ampliações e publicação autorizada

Novas funções/páginas devem receber abas no mesmo nível das cinco originais, numeradas em sequência: 6. Financeiro, 7. Catálogo e assim por diante. Não criar abas dentro de abas nem acumular funções sem relação nas etapas originais. As cinco primeiras conservam seus nomes e números.

O usuário autorizou o envio ao GitHub, merge e publicação no Pages. Essa autorização não aplica migração Supabase, não configura credenciais e não ativa Meta. O resultado e os identificadores da publicação ficam registrados na resposta da entrega.

A nova etapa do publicador (`publicacao-navegacao.cjs`) preserva a cadeia anterior sem alterar os publicadores históricos. Origem: merge `54bd238072dd1700e60b949da7c26e6860daf43d`, run Pages `49427219194`, artefato `16827913818`, SHA-256 `fbacc7bc22ebc59ae794e2b9764309c5c6fed0784b033b4097fbcad07e96eb6b`. O baseline de raiz foi gerado pelo build público desse merge. O CI exige o artefato autêntico, a raiz idêntica ao baseline, todos os snapshots válidos e retorno byte a byte à produção anterior. Recuperação desta entrega: `recuperacao/antes-navegacao`. Confirmação: `PUBLICAR-NAVEGACAO`.
