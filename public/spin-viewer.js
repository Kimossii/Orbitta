/**
 * Visualizador "arrastar para rodar" — mesma técnica dos viewers 360° de
 * produtos em e-commerce: troca de fotograma consoante a distância
 * arrastada horizontalmente. Sem dependências, pensado para ser reutilizado
 * (ex.: num componente Vue do House4Us).
 *
 * @param {HTMLElement} elementoContentor
 * @param {{frames: string[], loop?: boolean, larguraArrasto?: number}} opcoes
 *   larguraArrasto: pixeis de arrasto necessários para percorrer todos os
 *   fotogramas (por omissão, a largura do próprio contentor — em ambientes
 *   sem layout real, como jsdom em testes, passa-se explicitamente).
 * @returns {{destroy(): void, goToFrame(indice: number): void}}
 */
export function initSpinViewer(elementoContentor, opcoes) {
  const { frames, loop = true } = opcoes;
  if (!frames || frames.length === 0) {
    throw new Error('spin-viewer: é preciso pelo menos um fotograma.');
  }

  const total = frames.length;
  let indiceActual = 0;
  let interagiuAlgumaVez = false;
  let destruido = false;

  elementoContentor.classList.add('spin-viewer');
  elementoContentor.style.position = elementoContentor.style.position || 'relative';
  elementoContentor.style.touchAction = 'pan-y';

  const img = document.createElement('img');
  img.className = 'spin-viewer__frame';
  img.style.width = '100%';
  img.style.height = '100%';
  img.style.objectFit = 'contain';
  img.style.userSelect = 'none';
  img.draggable = false;
  img.src = frames[0];
  elementoContentor.appendChild(img);

  const barraProgresso = document.createElement('div');
  barraProgresso.className = 'spin-viewer__progresso';
  barraProgresso.style.position = 'absolute';
  barraProgresso.style.left = '0';
  barraProgresso.style.bottom = '0';
  barraProgresso.style.height = '3px';
  barraProgresso.style.width = '0%';
  barraProgresso.style.background = 'currentColor';
  barraProgresso.style.opacity = '0.6';
  barraProgresso.style.transition = 'width .15s linear';
  elementoContentor.appendChild(barraProgresso);

  const dica = document.createElement('div');
  dica.className = 'spin-viewer__dica';
  dica.textContent = 'arrasta para rodar';
  elementoContentor.appendChild(dica);

  /** Pré-carrega os fotogramas em segundo plano, actualizando a barra de progresso. */
  function preCarregar() {
    let carregados = 0;
    frames.forEach((url) => {
      const preImg = new Image();
      preImg.onload = preImg.onerror = () => {
        carregados++;
        barraProgresso.style.width = `${Math.round((carregados / total) * 100)}%`;
        if (carregados === total) {
          barraProgresso.remove();
        }
      };
      preImg.src = url;
    });
  }
  preCarregar();

  function normalizarIndice(i) {
    if (loop) {
      return ((i % total) + total) % total;
    }
    return Math.max(0, Math.min(total - 1, i));
  }

  function goToFrame(indice) {
    indiceActual = normalizarIndice(indice);
    img.src = frames[indiceActual];
  }

  function pararDica() {
    if (interagiuAlgumaVez) return;
    interagiuAlgumaVez = true;
    dica.remove();
  }

  function larguraDeReferencia() {
    return opcoes.larguraArrasto || elementoContentor.clientWidth || 300;
  }

  let aArrastar = false;
  let xInicial = 0;
  let yInicial = 0;
  let indiceNoInicioDoArrasto = 0;
  let gestoHorizontalConfirmado = false;

  function iniciarArrasto(x, y) {
    aArrastar = true;
    xInicial = x;
    yInicial = y;
    indiceNoInicioDoArrasto = indiceActual;
    gestoHorizontalConfirmado = false;
  }

  function moverArrasto(x, y, evento) {
    if (!aArrastar) return;
    const deltaX = x - xInicial;
    const deltaY = y - yInicial;

    if (!gestoHorizontalConfirmado) {
      if (Math.abs(deltaX) < 4 && Math.abs(deltaY) < 4) return;
      gestoHorizontalConfirmado = Math.abs(deltaX) > Math.abs(deltaY);
    }

    if (gestoHorizontalConfirmado) {
      if (evento && evento.cancelable) evento.preventDefault();
      pararDica();
      const proporcao = deltaX / larguraDeReferencia();
      const deslocamento = Math.round(proporcao * total);
      goToFrame(indiceNoInicioDoArrasto + deslocamento);
    }
  }

  function terminarArrasto() {
    aArrastar = false;
  }

  function aoMouseDown(e) {
    pararDica();
    iniciarArrasto(e.clientX, e.clientY);
    window.addEventListener('mousemove', aoMouseMove);
    window.addEventListener('mouseup', aoMouseUp);
  }
  function aoMouseMove(e) {
    moverArrasto(e.clientX, e.clientY, e);
  }
  function aoMouseUp() {
    terminarArrasto();
    window.removeEventListener('mousemove', aoMouseMove);
    window.removeEventListener('mouseup', aoMouseUp);
  }

  function aoTouchStart(e) {
    pararDica();
    const t = e.touches[0];
    iniciarArrasto(t.clientX, t.clientY);
  }
  function aoTouchMove(e) {
    const t = e.touches[0];
    moverArrasto(t.clientX, t.clientY, e);
  }
  function aoTouchEnd() {
    terminarArrasto();
  }

  elementoContentor.addEventListener('mousedown', aoMouseDown);
  elementoContentor.addEventListener('touchstart', aoTouchStart, { passive: true });
  elementoContentor.addEventListener('touchmove', aoTouchMove, { passive: false });
  elementoContentor.addEventListener('touchend', aoTouchEnd);

  /** Pequeno balanço automático entre 2 fotogramas próximos, até à primeira interacção. */
  let temporizadorBalanco = null;
  function iniciarBalanco() {
    let direccao = 1;
    temporizadorBalanco = setInterval(() => {
      if (interagiuAlgumaVez || destruido) return;
      goToFrame(indiceActual + direccao);
      direccao *= -1;
    }, 450);
  }
  iniciarBalanco();

  function destroy() {
    destruido = true;
    clearInterval(temporizadorBalanco);
    elementoContentor.removeEventListener('mousedown', aoMouseDown);
    elementoContentor.removeEventListener('touchstart', aoTouchStart);
    elementoContentor.removeEventListener('touchmove', aoTouchMove);
    elementoContentor.removeEventListener('touchend', aoTouchEnd);
    window.removeEventListener('mousemove', aoMouseMove);
    window.removeEventListener('mouseup', aoMouseUp);
    elementoContentor.innerHTML = '';
    elementoContentor.classList.remove('spin-viewer');
  }

  return { destroy, goToFrame };
}

if (typeof window !== 'undefined') {
  window.initSpinViewer = initSpinViewer;
}
