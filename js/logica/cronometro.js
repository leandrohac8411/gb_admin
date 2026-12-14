// Cronômetro do professor (sem tela): o relógio da aula vem da grade (horário + duração) e os rounds
// (luta, descanso, rounds) contam a partir do horário em que começaram. Tudo é recalculado pelo relógio
// do aparelho a cada leitura, então nada atrasa com o celular bloqueado ou a aba em segundo plano.
// Antes do 1º round há 5 s de "Prepare-se"; nos outros, os 5 s finais do descanso viram "Prepare-se".
export const PREPARO_MS = 5000;
const SEG = 1000;

export function mmss(ms) {
  const s = Math.ceil(Math.max(0, Number(ms) || 0) / SEG);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

// Segundos de luta + descansos entre os rounds (sem descanso depois do último).
export const totalRounds = c => c.rounds * c.lutaS + Math.max(0, c.rounds - 1) * c.descansoS;

export function novaSessao(cfg, agora) {
  return { cfg: { lutaS: cfg.lutaS, descansoS: cfg.descansoS, rounds: cfg.rounds }, inicio: agora, pausadoMs: 0, pausadoEm: null, saltoMs: 0 };
}

const decorrido = (s, agora) => agora - s.inicio - s.pausadoMs - (s.pausadoEm != null ? agora - s.pausadoEm : 0) + s.saltoMs;

// { fase: "prep" | "luta" | "descanso" | "fim", round, rounds, restanteMs, lutadoMs, pausado? }
// restanteMs: na luta, até o fim do round; no descanso e no prepare-se, até começar o próximo round.
export function estadoRounds(s, agora) {
  const { lutaS, descansoS, rounds } = s.cfg, L = lutaS * SEG, D = descansoS * SEG;
  const extra = s.pausadoEm != null ? { pausado: true } : {};
  let d = decorrido(s, agora);
  if (d < PREPARO_MS) return { fase: "prep", round: 1, rounds, restanteMs: PREPARO_MS - Math.max(0, d), lutadoMs: 0, ...extra };
  d -= PREPARO_MS;
  const ciclo = L + D, i = Math.floor(d / ciclo), dentro = d - i * ciclo;
  const fim = { fase: "fim", round: rounds, rounds, restanteMs: 0, lutadoMs: rounds * L, ...extra };
  if (i >= rounds || (i === rounds - 1 && dentro >= L)) return fim;
  const lutadoMs = i * L + Math.min(dentro, L);
  if (dentro < L) return { fase: "luta", round: i + 1, rounds, restanteMs: L - dentro, lutadoMs, ...extra };
  const restanteMs = ciclo - dentro;
  return restanteMs <= PREPARO_MS
    ? { fase: "prep", round: i + 2, rounds, restanteMs, lutadoMs, ...extra }
    : { fase: "descanso", round: i + 1, rounds, restanteMs, lutadoMs, ...extra };
}

export function pausar(s, agora) { if (s.pausadoEm == null) s.pausadoEm = agora; return s; }
export function retomar(s, agora) {
  if (s.pausadoEm != null) { s.pausadoMs += agora - s.pausadoEm; s.pausadoEm = null; }
  return s;
}

// Início (no tempo da sessão) da luta do round n e do prepare-se que vem antes dela.
const inicioLuta = (c, n) => PREPARO_MS + (n - 1) * (c.lutaS + c.descansoS) * SEG;
const inicioPreparo = (c, n) => (n === 1 ? 0 : inicioLuta(c, n) - Math.min(PREPARO_MS, c.descansoS * SEG));

// Na luta: pula para o prepare-se do round seguinte (no último, encerra). No descanso ou no prepare-se: começa já.
export function proximoRound(s, agora) {
  const e = estadoRounds(s, agora), c = s.cfg, d = decorrido(s, agora);
  if (e.fase === "fim") return s;
  let alvo;
  if (e.fase === "luta") alvo = e.round >= c.rounds ? PREPARO_MS + totalRounds(c) * SEG : inicioPreparo(c, e.round + 1);
  else alvo = inicioLuta(c, e.fase === "descanso" ? e.round + 1 : e.round);
  s.saltoMs += alvo - d;
  return s;
}

export function maisUmRound(s) { s.cfg.rounds = Math.min(30, s.cfg.rounds + 1); return s; }

// Combinações que cabem no tempo que falta: para cada tempo de luta (5, 6 e 3 min primeiro), o máximo de
// rounds que cabe (até 10). Devolve até 4: { rounds, lutaS, totalS }.
const TEMPOS_MIN = [5, 6, 3, 4, 7, 8, 10];
export function sugestoes(restanteS, descansoS) {
  const r = [];
  for (const m of TEMPOS_MIN) {
    const L = m * 60, n = Math.min(10, Math.floor((restanteS + descansoS) / (L + descansoS)));
    if (n >= 1) r.push({ rounds: n, lutaS: L, totalS: totalRounds({ rounds: n, lutaS: L, descansoS }) });
    if (r.length === 4) break;
  }
  return r;
}

// Relógio da aula pela grade: { situacao: "antes" | "andamento" | "acabou", restanteMs, decorridoMs, fracao, inicio, termino }.
const hhmm = t => `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
export function relogioAula({ data, horario, duracaoMin = 60, extraMin = 0 }, agora) {
  const [a, m, d] = data.split("-").map(Number), [h, mi] = String(horario || "00:00").split(":").map(Number);
  const ini = new Date(a, m - 1, d, h, mi || 0).getTime(), total = (Number(duracaoMin) + Number(extraMin || 0)) * 60 * SEG, fim = ini + total;
  const decorridoMs = Math.min(total, Math.max(0, agora - ini)), restanteMs = Math.min(total, Math.max(0, fim - agora));
  return { situacao: agora < ini ? "antes" : agora >= fim ? "acabou" : "andamento", restanteMs, decorridoMs, fracao: total ? decorridoMs / total : 0,
    inicio: hhmm(new Date(ini)), termino: hhmm(new Date(fim)), inicioMs: ini, fimMs: fim };
}
