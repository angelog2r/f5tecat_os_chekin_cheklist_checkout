# F5TEC — Sistema de Gestão de OS

Aplicação estática (sem backend) para check-in, diagnóstico, orçamento, checkout e histórico de ordens de serviço.

## Estrutura

| Arquivo | Função |
| --- | --- |
| `index.html` | Interface e marcação das cinco etapas |
| `style.css` | Tema escuro e responsivo |
| `config.js` | **Fonte única** de contatos, taxas oficiais, status e hash da senha (sem tabela de preços) |
| `utils.js` | Funções puras (CPF, máscaras, pagamento, numeração, escape HTML) |
| `script.js` | Fluxo da aplicação, WhatsApp, PDF e histórico |
| `logo-f5tec.png` | Logotipo exibido no cabeçalho |
| `bk/` | Snapshot antigo (legacy). **Não editar** — usar a raiz como fonte de verdade |
| `tests/` | Testes Node das funções puras |

## Rodar

Basta abrir `index.html` em um navegador moderno (ou servir a pasta com qualquer servidor estático). As dependências externas são LZ-String e jsPDF via CDN.

## Testes

```bash
npm test