// Foto do rosto pela webcam (computador com câmera instalada). No celular, o "Escolher foto" já oferece a câmera;
// no computador, o navegador só abre a pasta, então este botão abre a webcam numa janela própria.
// A foto tirada entra no mesmo campo de arquivo do "Escolher foto": o resto do cadastro não muda.
import { abrirFolha, esc } from "./util.js";

export const temCamera = (nav = globalThis.navigator) => typeof nav?.mediaDevices?.getUserMedia === "function";

export const botaoCamera = (idDoCampo, nav = globalThis.navigator) =>
  temCamera(nav) ? `<button type="button" class="btn sec peq" data-camera="${esc(idDoCampo)}">Usar câmera</button>` : "";

// Liga os botões [data-camera] de um trecho da tela ao campo de arquivo que eles apontam.
export function ligarCameras(el) {
  el.querySelectorAll("[data-camera]").forEach(b => b.onclick = async () => {
    const campo = el.querySelector(`#${CSS.escape(b.dataset.camera)}`);
    if (!campo) return;
    const arquivo = await abrirCamera();
    if (!arquivo) return;
    const dt = new DataTransfer();
    dt.items.add(arquivo);
    campo.files = dt.files;
    campo.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

const motivo = e => e?.name === "NotAllowedError" || e?.name === "SecurityError"
  ? "A câmera foi bloqueada. Libere no cadeado ao lado do endereço do site e tente de novo."
  : e?.name === "NotFoundError" || e?.name === "OverconstrainedError"
    ? "Nenhuma câmera encontrada neste aparelho. Use \"Escolher foto\"."
    : e?.name === "NotReadableError"
      ? "A câmera está sendo usada por outro programa. Feche-o e tente de novo."
      : "Não consegui abrir a câmera. Use \"Escolher foto\".";

// Abre a webcam; devolve a foto (File JPEG) ou null se cancelar.
export function abrirCamera() {
  return new Promise(resolve => {
    let fluxo = null, fechado = false;
    const desligar = () => { fechado = true; fluxo?.getTracks().forEach(t => t.stop()); fluxo = null; };
    abrirFolha((el, fechar) => {
      el.innerHTML = `<h3>Foto do rosto</h3>
        <p class="muted" style="margin:0">De frente, só a pessoa, com o rosto dentro do contorno.</p>
        <div class="cam-quadro"><video playsinline muted autoplay></video><img alt="Foto tirada" hidden><span class="cam-oval" aria-hidden="true"></span></div>
        <p class="aviso" id="cam-erro" style="margin:0" hidden></p>
        <div class="acoes"><button type="button" class="btn ghost" id="cam-x">Cancelar</button>
          <button type="button" class="btn sec" id="cam-denovo" hidden>Tirar de novo</button>
          <button type="button" class="btn" id="cam-tirar" disabled>Tirar foto</button>
          <button type="button" class="btn" id="cam-usar" hidden>Usar esta foto</button></div>`;
      const video = el.querySelector("video"), img = el.querySelector(".cam-quadro img"), erro = el.querySelector("#cam-erro");
      const [tirar, usar, denovo] = ["#cam-tirar", "#cam-usar", "#cam-denovo"].map(s => el.querySelector(s));
      let foto = null, urlFoto = null;
      const sair = arquivo => { desligar(); if (urlFoto) URL.revokeObjectURL(urlFoto); fechar(); resolve(arquivo); };
      const modo = tirada => { video.hidden = tirada; img.hidden = !tirada; tirar.hidden = tirada; usar.hidden = !tirada; denovo.hidden = !tirada; };

      navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })
        .then(s => {
          if (fechado) { s.getTracks().forEach(t => t.stop()); return; }
          fluxo = s; video.srcObject = s;
          video.onloadedmetadata = () => { video.play().catch(() => {}); tirar.disabled = false; };
        })
        .catch(e => { erro.textContent = motivo(e); erro.hidden = false; tirar.hidden = true; });

      tirar.onclick = () => {
        const c = document.createElement("canvas");
        c.width = video.videoWidth; c.height = video.videoHeight;
        if (!c.width || !c.height) return;
        c.getContext("2d").drawImage(video, 0, 0);
        c.toBlob(b => {
          if (!b) return;
          foto = new File([b], `camera-${Date.now()}.jpg`, { type: "image/jpeg" });
          if (urlFoto) URL.revokeObjectURL(urlFoto);
          urlFoto = URL.createObjectURL(b); img.src = urlFoto;
          modo(true);
        }, "image/jpeg", 0.92);
      };
      denovo.onclick = () => { foto = null; modo(false); };
      usar.onclick = () => sair(foto);
      el.querySelector("#cam-x").onclick = () => sair(null);
    }, () => { desligar(); resolve(null); });
  });
}
