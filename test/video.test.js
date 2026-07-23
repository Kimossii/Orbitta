import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { extrairFotogramas } from '../src/video.js';
import { gerarVideoTeste } from './helpers/gerarVideoTeste.js';

let pastaTemp;
let caminhoVideo;

before(async () => {
  pastaTemp = fs.mkdtempSync(path.join(os.tmpdir(), 'depthmap-video-'));
  caminhoVideo = await gerarVideoTeste(pastaTemp, { duracao: 6 });
});

after(() => {
  fs.rmSync(pastaTemp, { recursive: true, force: true });
});

test('extrairFotogramas() gera exactamente N fotogramas com nomes e manifest correctos', async () => {
  const pastaSaida = path.join(pastaTemp, 'fotogramas-24');
  const resultado = await extrairFotogramas(caminhoVideo, pastaSaida, { frames: 24, largura: 320 });

  assert.equal(resultado.frames, 24);

  const ficheiros = fs.readdirSync(pastaSaida).filter((f) => f.endsWith('.jpg'));
  assert.equal(ficheiros.length, 24);
  assert.ok(ficheiros.includes('frame-001.jpg'));
  assert.ok(ficheiros.includes('frame-024.jpg'));
  assert.ok(!ficheiros.includes('frame-025.jpg'));

  const manifest = JSON.parse(fs.readFileSync(path.join(pastaSaida, 'manifest.json'), 'utf8'));
  assert.equal(manifest.frames, 24);
  assert.equal(manifest.padrao, 'frame-%03d.jpg');
  assert.equal(manifest.largura, 320);
  assert.ok(manifest.altura > 0);
  assert.equal(manifest.origem, 'teste.mp4');
  assert.ok(!Number.isNaN(Date.parse(manifest.geradoEm)));

  assert.ok(resultado.tamanhoTotalMB > 0);
});

test('extrairFotogramas() rejeita um vídeo corrompido com uma mensagem clara', async () => {
  const caminhoCorrompido = path.join(pastaTemp, 'corrompido.mp4');
  fs.writeFileSync(caminhoCorrompido, 'isto não é um vídeo, é apenas texto.');

  const pastaSaida = path.join(pastaTemp, 'fotogramas-corrompido');

  await assert.rejects(
    () => extrairFotogramas(caminhoCorrompido, pastaSaida, { frames: 10 }),
    (erro) => {
      assert.match(erro.message, /formato não suportado|corrompido/);
      assert.doesNotMatch(erro.message, /at execFile|node_modules|\.js:\d+/);
      return true;
    }
  );
});
