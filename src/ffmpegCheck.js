import { execFile } from 'node:child_process';

/**
 * Verifica se o ffmpeg está instalado e acessível no PATH.
 * @returns {Promise<boolean>}
 */
export function verificarFfmpeg() {
  return new Promise((resolve) => {
    execFile('ffmpeg', ['-version'], (erro) => {
      resolve(!erro);
    });
  });
}

/**
 * Devolve instruções de instalação do ffmpeg para os sistemas operativos
 * mais comuns, para mostrar numa mensagem de erro clara (CLI ou interface web).
 */
export function obterInstrucoesInstalacao() {
  return `O ffmpeg não foi encontrado neste sistema. É necessário para processar vídeos.

Instalação:
  Windows  ->  winget install ffmpeg        (ou: choco install ffmpeg)
  macOS    ->  brew install ffmpeg
  Linux    ->  sudo apt install ffmpeg      (Debian/Ubuntu)

Depois de instalar, confirma com: ffmpeg -version`;
}
