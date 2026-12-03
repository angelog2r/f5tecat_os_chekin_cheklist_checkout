# Assistente AI Horde

O assistente do site está desativado até a implantação do Worker e a configuração do endpoint. A chave nunca deve ser colocada no JavaScript público.

## Implantar o Worker

Pré-requisitos: conta Cloudflare, Node.js e Wrangler.

1. Abra um terminal na pasta `worker\ai-assistant` e autentique o Wrangler:

   ```powershell
   npx wrangler login
   ```
2. Crie o segredo de forma interativa:

   ```powershell
   npx wrangler secret put AI_HORDE_API_KEY
   ```

   Cole o token da AI Horde no prompt privado do Wrangler. Não o passe como argumento de linha de comando e não o grave em arquivo.
3. Implante:

   ```powershell
   npx wrangler deploy
   ```

4. Anote a URL HTTPS `https://f5tec-ai-assistant.<sua-conta>.workers.dev` exibida pelo Wrangler. O Worker usa `https://angelog2r.github.io` como origem permitida. Se o site passar a usar domínio próprio, atualize `ALLOWED_ORIGINS` em `wrangler.toml` com a origem exata, sem caminho, e implante novamente.

## Conectar a interface

1. Em `config.js`, defina `assistenteEndpoint` para a URL HTTPS do Worker, sem caminho, por exemplo `https://f5tec-ai-assistant.<sua-conta>.workers.dev`.
2. Em `index.html`, adicione **essa origem exata** à diretiva `connect-src` da Content Security Policy. Não use `https://*.workers.dev`.
3. Incremente os parâmetros de versão de cache de `config.js` e `index.html`.
4. Valide e publique somente o `dist/` conforme o processo do projeto.

Sem essas etapas a interface permanece visível, mas o envio fica desativado. A URL do Worker é pública; somente o token fica secreto.

## Limites e privacidade

- O Worker usa Durable Objects para limitar cada endereço IP a cinco perguntas por minuto e 45 consultas de status por minuto. As chaves internas de limite são hashes do IP; o conteúdo não é armazenado pelo Worker.
- Cada pergunta pode conter até 800 caracteres; o contexto aceita até oito mensagens e 4.000 caracteres. O Worker rejeita padrões conhecidos de e-mail, CPF, telefone e IMEI, mas isso não é detecção completa.
- A AI Horde e seus workers comunitários processam o texto recebido. Não use perguntas com nomes, dados de clientes, senhas ou informações confidenciais.
- O assistente não acessa formulários, histórico, fotos, banco local nem valores. Suas respostas são apenas orientação geral e devem ser conferidas por um técnico; não aprovam ordens nem mudam status.
- As filas da AI Horde podem variar em disponibilidade e tempo. O navegador consulta o status por até 90 segundos e então apresenta erro, sem assumir sucesso.

O Worker e a interface podem ser testados localmente sem chamar a AI Horde ou usar um token real:

```powershell
npm test
npm run build
```
