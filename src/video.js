import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';

const execFileAsync = promisify(execFile);

const PADRAO_NOME = 'frame-%03d.jpg';

/**
 * Converte uma qualidade 0-100 (maior = melhor) na escala -q:v do ffmpeg
 * para JPEG (2 = melhor qualidade, 31 = pior).
 */
function mapearQualidadeParaQV(qualidade) {
  const q = Math.max(0, Math.min(100, qualidade));
  return Math.round(2 + ((100 - q) * (31 - 2)) / 100);
}

function nomeFrame(indice) {
  return `frame-${String(indice).padStart(3, '0')}.jpg`;
}

async function obterDuracaoSegundos(caminhoVideo) {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'json',
    caminhoVideo,
  ]);
  const duracao = Number(JSON.parse(stdout)?.format?.duration);
  if (!duracao || !Number.isFinite(duracao) || duracao <= 0) {
    throw new Error('Não foi possível determinar a duração do vídeo.');
  }
  return duracao;
}

async function obterDimensoes(caminhoImagem) {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height',
    '-of', 'json',
    caminhoImagem,
  ]);
  const stream = JSON.parse(stdout)?.streams?.[0] || {};
  return { largura: stream.width || 0, altura: stream.height || 0 };
}

/**
 * Garante exactamente `frames` fotogramas na pasta de saída, cortando o
 * excesso ou duplicando o último quando o ffmpeg gera a mais/menos por
 * arredondamento do fps calculado.
 */
function ajustarQuantidadeFotogramas(pastaSaida, gerados, frames) {
  if (gerados === frames) return;

  if (gerados > frames) {
    for (let i = frames + 1; i <= gerados; i++) {
      fs.rmSync(path.join(pastaSaida, nomeFrame(i)), { force: true });
    }
    return;
  }

  const ultimoExistente = path.join(pastaSaida, nomeFrame(gerados));
  for (let i = gerados + 1; i <= frames; i++) {
    fs.copyFileSync(ultimoExistente, path.join(pastaSaida, nomeFrame(i)));
  }
}

/**
 * Extrai fotogramas de um vídeo para usar no visualizador "arrastar para
 * rodar" (mesma técnica dos viewers 360° de e-commerce, sem IA/GPU).
 *
 * @param {string} caminhoVideo
 * @param {string} pastaSaida
 * @param {{frames?: number, largura?: number, qualidade?: number}} [opcoes]
 * @returns {Promise<{pastaSaida: string, frames: number, tamanhoTotalMB: number, manifest: object}>}
 */
export async function extrairFotogramas(caminhoVideo, pastaSaida, opcoes = {}) {
  if (!fs.existsSync(caminhoVideo)) {
    throw new Error(`Vídeo não encontrado: ${caminhoVideo}`);
  }

  const { frames = 60, largura = 1280, qualidade = 78 } = opcoes;
  fs.mkdirSync(pastaSaida, { recursive: true });

  let duracao;
  try {
    duracao = await obterDuracaoSegundos(caminhoVideo);
  } catch {
    throw new Error(
      `Não foi possível ler "${path.basename(caminhoVideo)}" — formato não suportado ou ficheiro corrompido.`
    );
  }

  const fpsExtracao = frames / duracao;
  const qv = mapearQualidadeParaQV(qualidade);
  const padrao = path.join(pastaSaida, PADRAO_NOME);

  try {
    await execFileAsync('ffmpeg', [
      '-y',
      '-i', caminhoVideo,
      '-vf', `fps=${fpsExtracao},scale=${largura}:-2`,
      '-q:v', String(qv),
      padrao,
    ]);
  } catch {
    throw new Error(
      `Falha ao extrair fotogramas de "${path.basename(caminhoVideo)}" — formato não suportado ou ficheiro corrompido.`
    );
  }

  const gerados = fs
    .readdirSync(pastaSaida)
    .filter((f) => /^frame-\d{3}\.jpg$/.test(f)).length;

  if (gerados === 0) {
    throw new Error(
      `Nenhum fotograma foi extraído de "${path.basename(caminhoVideo)}" — vídeo sem imagem ou formato não suportado.`
    );
  }

  ajustarQuantidadeFotogramas(pastaSaida, gerados, frames);

  const { largura: larguraReal, altura: alturaReal } = await obterDimensoes(
    path.join(pastaSaida, nomeFrame(1))
  );

  const tamanhoTotalMB =
    Array.from({ length: frames }, (_, i) => i + 1)
      .reduce((total, i) => total + fs.statSync(path.join(pastaSaida, nomeFrame(i))).size, 0) /
    (1024 * 1024);

  const manifest = {
    frames,
    padrao: PADRAO_NOME,
    largura: larguraReal,
    altura: alturaReal,
    origem: path.basename(caminhoVideo),
    geradoEm: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(pastaSaida, 'manifest.json'), JSON.stringify(manifest, null, 2));

  return { pastaSaida, frames, tamanhoTotalMB, manifest };
}

export { PADRAO_NOME };
