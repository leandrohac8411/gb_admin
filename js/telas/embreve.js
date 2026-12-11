// Telas do menu que ficam para a próxima leva.
import { esc } from "../ui/util.js";
import { cabecalho } from "./comum.js";
import { icone } from "../menu.js";

export default {
  montar(el, params, ctx, item) {
    el.innerHTML = `${cabecalho(item?.nome || "Em breve")}
      <div class="card vazio grande">${icone(item?.rota)}<h2>Em breve</h2><p>Esta tela faz parte da próxima leva.</p>
      <a class="btn sec" href="#dashboard">Voltar ao Dashboard</a></div>`;
  }
};
