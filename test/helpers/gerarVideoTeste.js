import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';

const execFileAsync = promisify(execFile);

/**
 * Gera um vídeo de teste sintético (padrão "testsrc" do ffmpeg) numa pasta
 * temporária — não depende de internet nem de ficheiros externos.
 */
export async function gerarVideoTeste(pastaDestino, { duracao = 6, nome = 'teste.mp4' } = {}) {
  const caminho = path.join(pastaDestino, nome);
  await execFileAsync('ffmpeg', [
    '-y',
    '-f', 'lavfi',
    '-i', `testsrc=duration=${duracao}:size=640x360:rate=30`,
    '-pix_fmt', 'yuv420p',
    caminho,
  ]);
  return caminho;
}
