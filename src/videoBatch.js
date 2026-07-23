import fs from 'node:fs';
import path from 'node:path';
import { extrairFotogramas } from './video.js';

const EXTENSOES_VALIDAS = new Set(['.mp4', '.mov', '.avi', '.mkv', '.webm']);

/** Lista os vídeos válidos de uma pasta. */
export function listarVideos(pasta) {
  return fs
    .readdirSync(pasta)
    .filter((ficheiro) => EXTENSOES_VALIDAS.has(path.extname(ficheiro).toLowerCase()))
    .map((ficheiro) => path.join(pasta, ficheiro))
    .sort();
}

/**
 * Processa todos os vídeos de uma pasta, um a um. Um vídeo com erro (formato
 * não suportado, ficheiro corrompido) não interrompe os restantes.
 *
 * @param {string} pastaEntrada
 * @param {string} pastaSaida  cada vídeo gera uma subpasta com o seu nome
 * @param {{frames?: number, largura?: number, qualidade?: number}} [opcoes]
 * @param {Function} [aoProgredir]  callback(indiceActual, total, caminhoVideo)
 */
export async function processarPastaVideos(pastaEntrada, pastaSaida, opcoes, aoProgredir) {
  const videos = listarVideos(pastaEntrada);
  const resultados = [];

  for (let i = 0; i < videos.length; i++) {
    const video = videos[i];
    const nomeBase = path.basename(video, path.extname(video));
    const destino = path.join(pastaSaida, nomeBase);

    try {
      const resultado = await extrairFotogramas(video, destino, opcoes);
      resultados.push({ origem: video, destino: resultado.pastaSaida, erro: null });
    } catch (erro) {
      resultados.push({ origem: video, destino: null, erro: erro.message });
    }

    if (aoProgredir) aoProgredir(i + 1, videos.length, video);
  }

  return resultados;
}
