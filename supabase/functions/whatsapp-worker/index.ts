import { criarWorkerWhatsApp } from "./worker.mjs";

// Segredos somente no cofre da função. Não há cron criado por este código.
Deno.serve(
  criarWorkerWhatsApp({
    env: (nome: string) => Deno.env.get(nome),
    fetch,
  }),
);
