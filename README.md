# depthmap-cli

Ferramenta de linha de comandos que extrai **fotogramas de um vídeo** para
criar um visualizador "arrastar para rodar" — a mesma técnica dos viewers
360° de produtos em e-commerce: arrastar o rato ou o dedo troca o
fotograma consoante a distância arrastada, dando a sensação de "rodar" o
espaço captado.

Não é reconstrução 3D real, não usa nenhum modelo de IA nem GPU — só
[ffmpeg](https://ffmpeg.org/) para extrair os fotogramas e JavaScript puro
para os mostrar. Tudo corre localmente e sem depender de serviços externos.

## Requisitos

- Node.js 18 ou superior
- [ffmpeg](https://ffmpeg.org/) instalado e disponível no PATH
  - Windows: `winget install ffmpeg` (ou `choco install ffmpeg`)
  - macOS: `brew install ffmpeg`
  - Linux: `sudo apt install ffmpeg`

## Instalação

```bash
npm install
npm link
```

O `npm link` torna os comandos `spinview` e `depthmap-ui` disponíveis
directamente no terminal.

## Utilização — interface web local (recomendado no dia-a-dia)

```bash
npm run ui
```

Abre `http://localhost:4488` no browser. Arrasta um ou vários vídeos para
a página — cada um é processado e o visualizador "arrastar para rodar"
aparece logo a seguir, com um botão para descarregar os fotogramas em
`.zip`.

Há também uma página de teste isolada, sem upload nenhum, que gera 12
fotogramas sintéticos no próprio browser só para experimentar o
visualizador: `http://localhost:4488/teste-spin.html`.

## Utilização — linha de comandos (para automatizar ou processar em massa)

**Um vídeo:**
```bash
spinview ./video-sala.mp4 -o ./fotogramas/sala --frames 60
```

**Uma pasta inteira (todos os vídeos de um imóvel de uma vez):**
```bash
spinview --dir ./videos-imovel-0101 -o ./fotogramas/imovel-0101
```

Opções disponíveis:

| Opção          | Por omissão | Descrição                                |
|----------------|-------------|-------------------------------------------|
| `--frames`     | `60`        | número de fotogramas a extrair            |
| `--largura`    | `1280`      | largura de saída dos fotogramas (pixeis)  |
| `--qualidade`  | `78`        | qualidade JPEG, 0–100 (maior = melhor)    |

Cada vídeo processado gera uma pasta com `frame-001.jpg`, `frame-002.jpg`,
etc., e um `manifest.json` com os metadados da extracção (número de
fotogramas, dimensões, origem, data).

## O que fazer com o resultado

O componente `public/spin-viewer.js` é standalone e reutilizável — recebe
um contentor HTML e a lista de URLs dos fotogramas, e devolve controlo
programático (`goToFrame`, `destroy`). Pensado para ser integrado noutros
sites (ex.: House4Us) sem depender do resto desta interface.

```html
<script src="spin-viewer.js"></script>
<div id="visualizador"></div>
<script>
  window.initSpinViewer(document.getElementById('visualizador'), {
    frames: ['/fotogramas/sala/frame-001.jpg', '/fotogramas/sala/frame-002.jpg', /* ... */],
    loop: true,
  });
</script>
```

## Testes

```bash
npm test
```

Usa o `node --test` nativo. Os testes geram os próprios vídeos de teste
com o gerador de padrões sintéticos do ffmpeg (`testsrc`), por isso não
precisam de internet nem de ficheiros externos.

## Limitações a ter em conta

Isto **não é** uma reconstrução 3D real nem fotogrametria — é uma troca
sequencial de fotogramas por posição de arrasto. A qualidade do resultado
depende de o vídeo original ter sido gravado a rodar de forma relativamente
suave e constante à volta do espaço ou objecto.
