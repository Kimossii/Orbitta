import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { processarPastaVideos, listarVideos } from '../src/videoBatch.js';
import { gerarVideoTeste } from './helpers/gerarVideoTeste.js';

let pastaEntrada;
let pastaSaida;

before(async () => {
  pastaEntrada = fs.mkdtempSync(path.join(os.tmpdir(), 'depthmap-videobatch-in-'));
  pastaSaida = fs.mkdtempSync(path.join(os.tmpdir(), 'depthmap-videobatch-out-'));

  await gerarVideoTeste(pastaEntrada, { duracao: 3, nome: 'bom.mp4' });
  fs.writeFileSync(path.join(pastaEntrada, 'corrompido.mp4'), 'ficheiro de texto disfarçado de vídeo');
});

after(() => {
  fs.rmSync(pastaEntrada, { recursive: true, force: true });
  fs.rmSync(pastaSaida, { recursive: true, force: true });
});

test('listarVideos() encontra os vídeos pela extensão', () => {
  const videos = listarVideos(pastaEntrada);
  assert.equal(videos.length, 2);
});

test('processarPastaVideos() não interrompe o lote quando um vídeo falha', async () => {
  const progresso = [];
  const resultados = await processarPastaVideos(
    pastaEntrada,
    pastaSaida,
    { frames: 10, largura: 320 },
    (i, total, ficheiro) => progresso.push([i, total, path.basename(ficheiro)])
  );

  assert.equal(resultados.length, 2);
  assert.equal(progresso.length, 2);

  const sucesso = resultados.find((r) => path.basename(r.origem) === 'bom.mp4');
  const falha = resultados.find((r) => path.basename(r.origem) === 'corrompido.mp4');

  assert.equal(sucesso.erro, null);
  assert.ok(fs.existsSync(path.join(sucesso.destino, 'manifest.json')));

  assert.ok(falha.erro);
  assert.match(falha.erro, /formato não suportado|corrompido/);
});
