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
  elementoContentor.style.overflow = elementoContentor.style.overflow || 'hidden';
  elementoContentor.style.touchAction = 'pan-y';
  elementoContentor.style.cursor = 'grab';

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

  const indicadorZoom = document.createElement('div');
  indicadorZoom.className = 'spin-viewer__zoom';
  indicadorZoom.style.position = 'absolute';
  indicadorZoom.style.top = '10px';
  indicadorZoom.style.right = '10px';
  indicadorZoom.style.background = 'rgba(0,0,0,.55)';
  indicadorZoom.style.color = '#fff';
  indicadorZoom.style.fontSize = '11px';
  indicadorZoom.style.fontWeight = '700';
  indicadorZoom.style.padding = '4px 10px';
  indicadorZoom.style.borderRadius = '999px';
  indicadorZoom.style.pointerEvents = 'none';
  indicadorZoom.style.opacity = '0';
  indicadorZoom.style.transition = 'opacity .2s';
  elementoContentor.appendChild(indicadorZoom);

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

  const ZOOM_MINIMO = 1;
  const ZOOM_MAXIMO = 3;
  let zoomActual = 1;
  let temporizadorIndicadorZoom = null;

  /** Aplica um novo nível de zoom (sempre entre ZOOM_MINIMO e ZOOM_MAXIMO), centrado num ponto do contentor. */
  function aplicarZoom(novoZoom, origemXPercent, origemYPercent) {
    zoomActual = Math.max(ZOOM_MINIMO, Math.min(ZOOM_MAXIMO, novoZoom));
    if (origemXPercent != null) {
      img.style.transformOrigin = `${origemXPercent}% ${origemYPercent}%`;
    }
    img.style.transform = zoomActual === 1 ? '' : `scale(${zoomActual})`;

    clearTimeout(temporizadorIndicadorZoom);
    if (zoomActual === 1) {
      indicadorZoom.style.opacity = '0';
    } else {
      indicadorZoom.textContent = `${Math.round(zoomActual * 100)}%`;
      indicadorZoom.style.opacity = '1';
      temporizadorIndicadorZoom = setTimeout(() => { indicadorZoom.style.opacity = '0'; }, 1000);
    }
  }

  function origemRelativa(x, y) {
    const rect = elementoContentor.getBoundingClientRect();
    return {
      x: rect.width ? ((x - rect.left) / rect.width) * 100 : 50,
      y: rect.height ? ((y - rect.top) / rect.height) * 100 : 50,
    };
  }

  function aoRodaRato(e) {
    e.preventDefault();
    const origem = origemRelativa(e.clientX, e.clientY);
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    aplicarZoom(zoomActual * factor, origem.x, origem.y);
  }

  function distanciaEntreToques(touches) {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  }

  let pinçaDistanciaInicial = 0;
  let pinçaZoomInicial = 1;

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
    elementoContentor.style.cursor = 'grabbing';
    window.addEventListener('mousemove', aoMouseMove);
    window.addEventListener('mouseup', aoMouseUp);
  }
  function aoMouseMove(e) {
    moverArrasto(e.clientX, e.clientY, e);
  }
  function aoMouseUp() {
    terminarArrasto();
    elementoContentor.style.cursor = 'grab';
    window.removeEventListener('mousemove', aoMouseMove);
    window.removeEventListener('mouseup', aoMouseUp);
  }

  function aoTouchStart(e) {
    if (e.touches.length === 2) {
      aArrastar = false;
      pinçaDistanciaInicial = distanciaEntreToques(e.touches);
      pinçaZoomInicial = zoomActual;
      return;
    }
    pararDica();
    const t = e.touches[0];
    iniciarArrasto(t.clientX, t.clientY);
  }
  function aoTouchMove(e) {
    if (e.touches.length === 2) {
      e.preventDefault();
      pararDica();
      const distanciaActual = distanciaEntreToques(e.touches);
      const origem = origemRelativa(
        (e.touches[0].clientX + e.touches[1].clientX) / 2,
        (e.touches[0].clientY + e.touches[1].clientY) / 2
      );
      aplicarZoom(pinçaZoomInicial * (distanciaActual / pinçaDistanciaInicial), origem.x, origem.y);
      return;
    }
    const t = e.touches[0];
    moverArrasto(t.clientX, t.clientY, e);
  }
  function aoTouchEnd() {
    terminarArrasto();
  }

  elementoContentor.addEventListener('mousedown', aoMouseDown);
  elementoContentor.addEventListener('wheel', aoRodaRato, { passive: false });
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
    clearTimeout(temporizadorIndicadorZoom);
    elementoContentor.removeEventListener('mousedown', aoMouseDown);
    elementoContentor.removeEventListener('wheel', aoRodaRato);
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
