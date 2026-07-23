#!/usr/bin/env node
import { criarServidor } from '../src/server.js';
import { verificarFfmpeg, obterInstrucoesInstalacao } from '../src/ffmpegCheck.js';

const PORTA = Number(process.env.PORTA) || 4488;

console.log('A iniciar a interface do depthmap-cli...\n');

const app = criarServidor();

app.listen(PORTA, () => {
  console.log(`Interface disponível em: http://localhost:${PORTA}`);
  console.log('(Ctrl+C para terminar)\n');
});

verificarFfmpeg().then((disponivel) => {
  if (!disponivel) {
    console.error(obterInstrucoesInstalacao());
  }
});
