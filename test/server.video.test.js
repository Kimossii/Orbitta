import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { criarServidor } from '../src/server.js';
import { gerarVideoTeste } from './helpers/gerarVideoTeste.js';

const execFileAsync = promisify(execFile);

let servidor;
let baseUrl;
let pastaResultados;
let pastaVideo;
let caminhoVideo;

before(async () => {
  pastaResultados = fs.mkdtempSync(path.join(os.tmpdir(), 'depthmap-server-resultados-'));
  pastaVideo = fs.mkdtempSync(path.join(os.tmpdir(), 'depthmap-server-video-'));
  caminhoVideo = await gerarVideoTeste(pastaVideo, { duracao: 3 });

  const app = criarServidor({ pastaResultados });
  servidor = http.createServer(app);
  await new Promise((resolve) => servidor.listen(0, resolve));
  baseUrl = `http://localhost:${servidor.address().port}`;
});

after(async () => {
  await new Promise((resolve) => servidor.close(resolve));
  fs.rmSync(pastaResultados, { recursive: true, force: true });
  fs.rmSync(pastaVideo, { recursive: true, force: true });
});

test('GET /api/ffmpeg-estado reporta o ffmpeg como disponível', async () => {
  const res = await fetch(`${baseUrl}/api/ffmpeg-estado`);
  const dados = await res.json();
  assert.equal(dados.disponivel, true);
});

test('POST /api/processar-video devolve os fotogramas e um .zip com o manifest', async () => {
  const bytes = fs.readFileSync(caminhoVideo);
  const fd = new FormData();
  fd.append('video', new Blob([bytes], { type: 'video/mp4' }), 'video-teste.mp4');

  const res = await fetch(`${baseUrl}/api/processar-video`, { method: 'POST', body: fd });
  assert.equal(res.status, 200);
  const dados = await res.json();

  assert.ok(Array.isArray(dados.frames));
  assert.ok(dados.frames.length > 0);
  assert.match(dados.zip, /\.zip$/);

  const primeiroFrameNoDisco = path.join(pastaResultados, dados.frames[0].replace('/resultados/', ''));
  assert.ok(fs.existsSync(primeiroFrameNoDisco));

  const caminhoZipNoDisco = path.join(pastaResultados, path.basename(dados.zip));
  assert.ok(fs.existsSync(caminhoZipNoDisco));

  const { stdout } = await execFileAsync('unzip', ['-l', caminhoZipNoDisco]);
  assert.match(stdout, /frame-001\.jpg/);
  assert.match(stdout, /manifest\.json/);
});
