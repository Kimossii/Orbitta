import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarFfmpeg, obterInstrucoesInstalacao } from '../src/ffmpegCheck.js';

test('verificarFfmpeg() devolve true quando o ffmpeg está instalado', async () => {
  assert.equal(await verificarFfmpeg(), true);
});

test('obterInstrucoesInstalacao() inclui instruções para Windows, macOS e Linux', () => {
  const texto = obterInstrucoesInstalacao();
  assert.match(texto, /winget/i);
  assert.match(texto, /brew/i);
  assert.match(texto, /apt/i);
});
