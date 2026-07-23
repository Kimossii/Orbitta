#!/usr/bin/env node
import { Command } from 'commander';
import path from 'node:path';
import fs from 'node:fs';
import { verificarFfmpeg, obterInstrucoesInstalacao } from '../src/ffmpegCheck.js';
import { extrairFotogramas } from '../src/video.js';
import { processarPastaVideos, listarVideos } from '../src/videoBatch.js';

const program = new Command();

program
  .name('spinview')
  .description(
    'Extrai fotogramas de um vídeo para criar um visualizador "arrastar para\n' +
    'rodar" (como os viewers 360° de produtos em e-commerce) — sem IA, sem GPU,\n' +
    'só ffmpeg.'
  )
  .version('1.0.0')
  .argument('[video]', 'caminho para um único vídeo')
  .option('-o, --output <pasta>', 'pasta de saída dos fotogramas')
  .option('-d, --dir <pasta>', 'processar todos os vídeos de uma pasta')
  .option('--frames <numero>', 'número de fotogramas a extrair', '60')
  .option('--largura <pixeis>', 'largura de saída dos fotogramas', '1280')
  .option('--qualidade <0-100>', 'qualidade JPEG (maior = melhor)', '78')
  .addHelpText(
    'after',
    `
Exemplos:
  $ spinview ./video-sala.mp4 -o ./fotogramas/sala --frames 60
  $ spinview --dir ./videos-imovel-0101 -o ./fotogramas/imovel-0101`
  )
  .action(async (video, opcoes) => {
    if (!video && !opcoes.dir) {
      console.error('Indica um vídeo ou usa --dir <pasta>. Usa --help para mais informação.');
      process.exitCode = 1;
      return;
    }

    if (!(await verificarFfmpeg())) {
      console.error(obterInstrucoesInstalacao());
      process.exitCode = 1;
      return;
    }

    const opcoesExtracao = {
      frames: Number(opcoes.frames),
      largura: Number(opcoes.largura),
      qualidade: Number(opcoes.qualidade),
    };

    if (opcoes.dir) {
      const pastaEntrada = path.resolve(opcoes.dir);
      if (!fs.existsSync(pastaEntrada) || !fs.statSync(pastaEntrada).isDirectory()) {
        console.error(`Pasta não encontrada: ${pastaEntrada}`);
        process.exitCode = 1;
        return;
      }

      const videos = listarVideos(pastaEntrada);
      if (videos.length === 0) {
        console.log('Nenhum vídeo encontrado nesta pasta (.mp4, .mov, .avi, .mkv, .webm).');
        return;
      }

      const pastaSaida = opcoes.output ? path.resolve(opcoes.output) : pastaEntrada;
      console.log(`${videos.length} vídeo(s) encontrado(s) em ${pastaEntrada}\n`);

      const resultados = await processarPastaVideos(
        pastaEntrada,
        pastaSaida,
        opcoesExtracao,
        (i, total, ficheiro) => console.log(`[${i}/${total}] ${path.basename(ficheiro)}`)
      );

      const falhas = resultados.filter((r) => r.erro);
      console.log(`\nConcluído: ${resultados.length - falhas.length}/${resultados.length} com sucesso.`);
      if (falhas.length) {
        console.log('Falharam:');
        falhas.forEach((f) => console.log(`  - ${path.basename(f.origem)}: ${f.erro}`));
        process.exitCode = 1;
      }
    } else {
      const entrada = path.resolve(video);
      const saida = opcoes.output
        ? path.resolve(opcoes.output)
        : path.join(path.dirname(entrada), path.basename(entrada, path.extname(entrada)));

      try {
        console.log(`A extrair fotogramas de ${path.basename(entrada)}...`);
        const resultado = await extrairFotogramas(entrada, saida, opcoesExtracao);
        console.log(
          `${resultado.frames} fotogramas guardados em: ${resultado.pastaSaida} ` +
          `(${resultado.tamanhoTotalMB.toFixed(1)} MB)`
        );
      } catch (erro) {
        console.error(`\nErro: ${erro.message}`);
        process.exitCode = 1;
      }
    }
  });

program.parseAsync(process.argv);
