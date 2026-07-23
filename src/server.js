import express from 'express';
import multer from 'multer';
import { ZipArchive } from 'archiver';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { verificarFfmpeg, obterInstrucoesInstalacao } from './ffmpegCheck.js';
import { extrairFotogramas } from './video.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PASTA_PUBLICA = path.join(__dirname, '..', 'public');

/**
 * Cria a aplicação express. A pasta de resultados é configurável para que os
 * testes automatizados possam apontar para uma pasta temporária isolada.
 */
export function criarServidor({ pastaResultados } = {}) {
  const pastaBase = pastaResultados || path.join(process.cwd(), 'resultados-ui');
  const pastaUploads = path.join(pastaBase, '_uploads');
  fs.mkdirSync(pastaUploads, { recursive: true });

  const upload = multer({ dest: pastaUploads });
  const app = express();

  app.use(express.static(PASTA_PUBLICA));
  app.use('/resultados', express.static(pastaBase));

  app.post('/api/processar-video', upload.single('video'), async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ erro: 'Nenhum vídeo recebido.' });
    }

    if (!(await verificarFfmpeg())) {
      fs.rmSync(req.file.path, { force: true });
      return res.status(500).json({
        erro: 'O ffmpeg não está instalado neste servidor.',
        instrucoes: obterInstrucoesInstalacao(),
      });
    }

    const extensao = path.extname(req.file.originalname) || '.mp4';
    const nomeBase = path.basename(req.file.originalname, extensao).replace(/[^\w.-]/g, '_');
    const prefixo = `${Date.now()}-${nomeBase}`;

    const caminhoVideo = path.join(pastaUploads, `${prefixo}${extensao}`);
    fs.renameSync(req.file.path, caminhoVideo);

    const pastaFotogramas = path.join(pastaBase, `${prefixo}-fotogramas`);

    try {
      const resultado = await extrairFotogramas(caminhoVideo, pastaFotogramas);

      const caminhoZip = path.join(pastaBase, `${prefixo}.zip`);
      await compactarPasta(pastaFotogramas, caminhoZip);

      const frames = Array.from({ length: resultado.frames }, (_, i) =>
        `/resultados/${path.basename(pastaFotogramas)}/${resultado.manifest.padrao.replace('%03d', String(i + 1).padStart(3, '0'))}`
      );

      res.json({
        frames,
        zip: `/resultados/${path.basename(caminhoZip)}`,
      });
    } catch (erro) {
      res.status(500).json({ erro: erro.message });
    } finally {
      fs.rmSync(caminhoVideo, { force: true });
    }
  });

  app.get('/api/ffmpeg-estado', async (_req, res) => {
    res.json({ disponivel: await verificarFfmpeg() });
  });

  return app;
}

/** Compacta uma pasta (fotogramas + manifest.json) num .zip. */
function compactarPasta(pastaOrigem, caminhoZip) {
  return new Promise((resolve, reject) => {
    const destino = fs.createWriteStream(caminhoZip);
    const arquivo = new ZipArchive({ zlib: { level: 9 } });

    destino.on('close', resolve);
    arquivo.on('error', reject);

    arquivo.pipe(destino);
    arquivo.directory(pastaOrigem, false);
    arquivo.finalize();
  });
}
