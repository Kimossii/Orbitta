import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

let dom;
let initSpinViewer;
const viewersCriados = [];

before(async () => {
  dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.Image = dom.window.Image;

  ({ initSpinViewer } = await import('../public/spin-viewer.js'));
});

after(() => {
  // Cada viewer arranca um setInterval (o "balanço" de dica) — sem os
  // destruir, os temporizadores mantinham o processo de testes vivo.
  viewersCriados.forEach((api) => api.destroy());
});

const TOTAL_FRAMES = 12;
const LARGURA = 300;

function fotogramasSinteticos() {
  return Array.from({ length: TOTAL_FRAMES }, (_, i) => `frame-${i + 1}.jpg`);
}

function novoContentor() {
  const div = dom.window.document.createElement('div');
  dom.window.document.body.appendChild(div);
  return div;
}

function criarViewer(contentor, opcoes) {
  const api = initSpinViewer(contentor, opcoes);
  viewersCriados.push(api);
  return api;
}

function eventoRato(tipo, x, y) {
  return new dom.window.MouseEvent(tipo, { clientX: x, clientY: y, bubbles: true, cancelable: true });
}

function eventoTouch(tipo, x, y) {
  const evento = new dom.window.Event(tipo, { bubbles: true, cancelable: true });
  evento.touches = [{ clientX: x, clientY: y }];
  return evento;
}

function arrastarComRato(contentor, deltaX) {
  contentor.dispatchEvent(eventoRato('mousedown', 0, 0));
  dom.window.dispatchEvent(eventoRato('mousemove', deltaX, 0));
  dom.window.dispatchEvent(eventoRato('mouseup', deltaX, 0));
}

function arrastarComToque(contentor, deltaX) {
  contentor.dispatchEvent(eventoTouch('touchstart', 0, 0));
  contentor.dispatchEvent(eventoTouch('touchmove', deltaX, 0));
  contentor.dispatchEvent(eventoTouch('touchend', deltaX, 0));
}

function indiceActualPorSrc(contentor, frames) {
  const src = contentor.querySelector('img').src;
  return frames.findIndex((f) => src.endsWith(f));
}

test('arrastar para a direita avança o número de fotogramas esperado', () => {
  const frames = fotogramasSinteticos();
  const contentor = novoContentor();
  criarViewer(contentor, { frames, loop: true, larguraArrasto: LARGURA });

  arrastarComRato(contentor, 75); // 25% de 300px -> 25% de 12 frames = 3
  assert.equal(indiceActualPorSrc(contentor, frames), 3);
});

test('arrastar para a esquerda recua o número de fotogramas esperado', () => {
  const frames = fotogramasSinteticos();
  const contentor = novoContentor();
  criarViewer(contentor, { frames, loop: true, larguraArrasto: LARGURA });

  arrastarComRato(contentor, -75);
  assert.equal(indiceActualPorSrc(contentor, frames), 9); // (0 - 3 + 12) % 12
});

test('o loop funciona no extremo inferior (volta ao último fotograma)', () => {
  const frames = fotogramasSinteticos();
  const contentor = novoContentor();
  criarViewer(contentor, { frames, loop: true, larguraArrasto: LARGURA });

  arrastarComRato(contentor, -25); // um fotograma para trás, a partir do 0
  assert.equal(indiceActualPorSrc(contentor, frames), 11);
});

test('o loop funciona no extremo superior (volta ao primeiro fotograma)', () => {
  const frames = fotogramasSinteticos();
  const contentor = novoContentor();
  const api = criarViewer(contentor, { frames, loop: true, larguraArrasto: LARGURA });

  api.goToFrame(11);
  arrastarComRato(contentor, 25); // um fotograma para a frente, a partir do último
  assert.equal(indiceActualPorSrc(contentor, frames), 0);
});

test('eventos de toque produzem o mesmo resultado que eventos de rato equivalentes', () => {
  const frames = fotogramasSinteticos();

  const contentorRato = novoContentor();
  criarViewer(contentorRato, { frames, loop: true, larguraArrasto: LARGURA });
  arrastarComRato(contentorRato, 50);

  const contentorToque = novoContentor();
  criarViewer(contentorToque, { frames, loop: true, larguraArrasto: LARGURA });
  arrastarComToque(contentorToque, 50);

  assert.equal(
    indiceActualPorSrc(contentorToque, frames),
    indiceActualPorSrc(contentorRato, frames)
  );
});
