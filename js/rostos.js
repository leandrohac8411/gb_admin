// Rostos na foto da aula, tudo no próprio navegador (nada é enviado):
//  - detectarRostos: só ONDE há rostos (caixas), para contar;
//  - descreverRostos: também os 128 números de cada rosto, para reconhecer alunos cadastrados.
// Roda no próprio navegador com face-api (modelo SSD MobileNet, ~5,6 MB, servido pelo próprio site e baixado só na primeira análise).
import { compactar } from "./logica/reconhecimento.js";
import { ladrilhos, juntarRostos, tocaBordaInterna, semFundo } from "./logica/ladrilhos.js";

const BASE = "/vendor/face-api";
let carregando = null;

function carregar() {
  if (!carregando) {
    carregando = import(`${BASE}/face-api.esm.js`).then(async faceapi => {
      await faceapi.nets.ssdMobilenetv1.loadFromUri(`${BASE}/model`);
      return faceapi;
    }).catch(e => { carregando = null; throw e; });
  }
  return carregando;
}

// Modelos extras do reconhecimento (~6,5 MB), carregados só quando há alunos com rosto cadastrado.
let carregandoRec = null;
function carregarReconhecimento() {
  if (!carregandoRec) {
    carregandoRec = carregar().then(async faceapi => {
      await Promise.all([faceapi.nets.faceLandmark68Net.loadFromUri(`${BASE}/model`), faceapi.nets.faceRecognitionNet.loadFromUri(`${BASE}/model`)]);
      try { localStorage.setItem(MARCA_MODELO, "1"); } catch { /* modo privado */ }
      return faceapi;
    }).catch(e => { carregandoRec = null; throw e; });
  }
  return carregandoRec;
}

// Preparar antes da foto: carregar o modelo leva de 2 s (já guardado no aparelho) a 11 s ou mais (primeira vez:
// ~12 MB). Começando antes, quando a foto chega o modelo já está pronto.
//  - prepararReconhecimento: no toque em "tirar/escolher foto" (enquanto a câmera está aberta);
//  - prepararSeJaUsado: ao abrir a tela, só se este aparelho já baixou o modelo antes (não gasta 12 MB
//    de dados de quem só passou pela tela).
const MARCA_MODELO = "gb:rostos-modelo";
export function prepararReconhecimento() {
  setTimeout(() => carregarReconhecimento().catch(() => { /* tenta de novo na hora da foto */ }), 0);
}
export function prepararSeJaUsado() {
  try { if (localStorage.getItem(MARCA_MODELO)) prepararReconhecimento(); } catch { /* modo privado */ }
}

const imagem = src => new Promise((ok, erro) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => erro(new Error("imagem"));
  img.src = src;
});

// Procura na foto inteira e em pedaços sobrepostos (ver logica/ladrilhos.js) e junta sem repetir.
// "procurar" recebe a imagem (ou o pedaço) e devolve [{ box, score, descriptor? }].
async function procurarPorPartes(img, procurar) {
  const largura = img.naturalWidth, altura = img.naturalHeight, achados = [];
  for (const t of ladrilhos(largura, altura)) {
    let alvo = img;
    if (t.w !== largura || t.h !== altura) {
      alvo = document.createElement("canvas"); alvo.width = t.w; alvo.height = t.h;
      alvo.getContext("2d").drawImage(img, t.x, t.y, t.w, t.h, 0, 0, t.w, t.h);
    }
    for (const f of await procurar(alvo)) {
      const r = { x: f.box.x + t.x, y: f.box.y + t.y, w: f.box.width, h: f.box.height, confianca: f.score };
      if (f.descriptor) r.descritor = compactar(f.descriptor);
      if (alvo === img || !tocaBordaInterna(r, t, largura, altura)) achados.push(r);
    }
  }
  return { largura, altura, rostos: semFundo(juntarRostos(achados)) };
}

const opcoesDe = faceapi => new faceapi.SsdMobilenetv1Options({ minConfidence: 0.35, maxResults: 80 });

// Retorna { largura, altura, rostos: [{ x, y, w, h, confianca }] } em pixels da imagem.
export async function detectarRostos(dataURL) {
  const [faceapi, img] = await Promise.all([carregar(), imagem(dataURL)]);
  return procurarPorPartes(img, alvo => faceapi.detectAllFaces(alvo, opcoesDe(faceapi)));
}

// Retorna { largura, altura, rostos: [{ x, y, w, h, confianca, descritor: number[128] }] }.
// Primeiro só acha os rostos (foto inteira + pedaços) e junta os repetidos; depois calcula os 128 números
// UMA vez por rosto. Antes o cálculo pesado rodava em cada pedaço, e o mesmo rosto era descrito de 2 a 5 vezes.
// É o mesmo passo a passo do face-api (pontos do rosto → alinhamento dlib → descritor): os rostos já
// cadastrados continuam valendo.
export async function descreverRostos(dataURL) {
  const inicio = performance.now();
  const [faceapi, img] = await Promise.all([carregarReconhecimento(), imagem(dataURL)]);
  const achado = await procurarPorPartes(img, alvo => faceapi.detectAllFaces(alvo, opcoesDe(faceapi)));
  if (achado.rostos.length) {
    const caixas = achado.rostos.map(r => new faceapi.Rect(r.x, r.y, r.w, r.h));
    const recortes = await faceapi.extractFaces(img, caixas);
    const pontos = [].concat(await faceapi.detectFaceLandmarks(recortes));
    const alinhados = await faceapi.extractFaces(img, pontos.map((p, i) => p.shiftBy(caixas[i].x, caixas[i].y).align(null, { useDlibAlignment: true })));
    const descritores = [];
    for (const c of alinhados) descritores.push(await faceapi.computeFaceDescriptor(c));
    achado.rostos = achado.rostos.map((r, i) => ({ ...r, descritor: compactar(descritores[i]) }));
  }
  console.info(`[rostos] ${achado.rostos.length} rosto(s) em ${((performance.now() - inicio) / 1000).toFixed(1)} s · motor ${faceapi.tf?.getBackend?.() || "?"}`);
  return achado;
}
