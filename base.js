/* Guarda os dados no aparelho e sincroniza com a planilha Google do dono.
   Nenhum dado pessoal, link de planilha ou chave fica neste repositório. */
(() => {
const LS = localStorage, K = 'mp.dados', F = 'mp.fila', C = 'mp.conexao', R = 'mp.rev';
const ler = (k, v) => { try { return JSON.parse(LS.getItem(k)) ?? v } catch { return v } };
const dados = ler(K, {});            // caminho -> {d, t}
const fila = ler(F, {});             // caminho -> t (ainda não enviado)
const subs = {};
const gravar = () => { LS.setItem(K, JSON.stringify(dados)); LS.setItem(F, JSON.stringify(fila)) };
const avisar = c => (subs[c] || []).forEach(f => f({
  docs: Object.keys(dados).filter(p => p.startsWith(c + '/') && dados[p].d).map(p => ({ id: p.slice(c.length + 1), data: () => dados[p].d })) }));
const muda = (p, d) => { const t = Math.max(Date.now(), (dados[p]?.t || 0) + 1); dados[p] = { d, t }; fila[p] = t; gravar(); avisar(p.split('/')[0]); agenda(800) };
const db = {
  collection: c => ({ onSnapshot(f) { (subs[c] ??= []).push(f); queueMicrotask(() => avisar(c)) } }),
  doc: p => ({ set: async d => muda(p, JSON.parse(JSON.stringify(d))), delete: async () => muda(p, null) })
};
let est = 'local', rodando = false, denovo = false, tm;
const mostra = (e, h) => { est = e; dispatchEvent(new CustomEvent('mp-estado', { detail: { e, h, n: Object.keys(fila).length } })) };
const agenda = ms => { clearTimeout(tm); tm = setTimeout(sincronizar, ms) };
async function sincronizar() {
  const c = ler(C, null);
  if (!c) return mostra('desconectado');
  if (rodando) { denovo = true; return }
  if (!navigator.onLine) return mostra('offline');
  rodando = true; mostra('enviando');
  try {
    const env = Object.entries(fila).slice(0, 200).map(([p]) => ({ p, d: dados[p].d, t: dados[p].t }));
    const r = await fetch(c.u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ k: c.k, desde: ler(R, 0), env }) });
    const j = await r.json();
    if (!j.ok) throw Object.assign(Error(j.erro || 'erro'), { chave: j.erro === 'chave' });
    env.forEach(x => { if (fila[x.p] === x.t) delete fila[x.p] });
    const cs = new Set;
    j.docs.forEach(x => { if (fila[x.p] || (dados[x.p]?.t || 0) > x.t) return; if (dados[x.p]?.t === x.t) return; dados[x.p] = { d: x.d, t: x.t }; cs.add(x.p.split('/')[0]) });
    LS.setItem(R, JSON.stringify(j.rev)); gravar(); cs.forEach(avisar);
    mostra('ok', new Date);
    if (Object.keys(fila).length) denovo = true;
  } catch (e) { mostra(e.chave ? 'chave' : 'erro') }
  rodando = false;
  if (denovo) { denovo = false; agenda(500) }
}
function conectar(txt) {
  try {
    const m = String(txt).trim().match(/conectar=([\w-]+)/) || [0, String(txt).trim()];
    const o = JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(o.u) || !o.k) return false;
    LS.setItem(C, JSON.stringify(o)); LS.setItem(R, '0'); agenda(50); return true;
  } catch { return false }
}
const doLink = () => { if (/^#conectar=/.test(location.hash)) { const ok = conectar(location.hash); history.replaceState(null, '', location.pathname); setTimeout(() => mostra(ok ? 'enviando' : 'chave'), 0) } };
doLink(); addEventListener('hashchange', doLink);
addEventListener('online', () => agenda(100)); addEventListener('offline', () => mostra('offline'));
document.addEventListener('visibilitychange', () => agenda(document.hidden ? 0 : 300));
setInterval(() => { if (!document.hidden) agenda(0) }, 120000);

/* voz: a do próprio navegador */
const SR = self.SpeechRecognition || self.webkitSpeechRecognition; let voz = null;
if (SR) { let r, fin = () => { }, st = () => { };
  voz = { onFinal: f => fin = f, onState: f => st = f, onPartial() { },
    start: () => new Promise((ok, no) => { r = new SR; r.lang = 'pt-BR'; r.continuous = false; r.interimResults = false; let on = false;
      r.onstart = () => { on = true; ok(); st({ state: 'listening' }) };
      r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) fin({ text: e.results[i][0].transcript }) };
      r.onerror = e => { if (!on || e.error === 'not-allowed') no({ code: e.error === 'not-allowed' ? 'not_granted' : 'erro' }) };
      r.onend = () => st({ state: 'idle' }); r.start() }),
    stop: async () => r?.stop() } }
self.MP = { sincronizar, conectar, estado: () => est, conectado: () => !!ler(C, null) };
self.claude = { use: async n => n === 'db' ? db : n === 'dictation' ? voz : null };
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
agenda(200);
})();
