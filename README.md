# F5TEC — Sistema de Gestão de OS

Aplicação estática (sem backend) para check-in, diagnóstico, orçamento, checkout e histórico de ordens de serviço.

## Estrutura

| Arquivo | Função |
| --- | --- |
| `index.html` | Interface e marcação das cinco etapas |
| `style.css` | Tema escuro, responsivo, contraste e forced-colors |
| `config.js` | **Fonte única** de contatos, taxas oficiais, status, hash da senha e URL da política de privacidade |
| `utils.js` | Funções puras (CPF, máscaras, pagamento, numeração, escape HTML) |
| `script.js` | Fluxo da aplicação, WhatsApp, PDF, histórico e rascunho |
| `politica-privacidade.html` | Política de Privacidade (LGPD Art. 9) |
| `logo-f5tec.png` | Logotipo exibido no cabeçalho |
| `bk/` | Snapshot antigo (legacy). **Não editar** — usar a raiz como fonte de verdade |
| `tests/` | Testes Node das funções puras |
| `.github/workflows/test.yml` | CI que executa `npm test` em push e PR |

## Rodar

Basta abrir `index.html` em um navegador moderno (ou servir a pasta com qualquer servidor estático). As dependências externas são LZ-String, jsPDF e qrcode via CDN.

## Testes

```bash
npm test