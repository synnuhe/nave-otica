// 23/12/2026 — sincronização com internet ruim (investigação de regressão). Banco e rede SIMULADOS; nada sai para a internet. Dados fictícios.
// Rodar: node testes/nuvem-rede.test.mjs     (NUVEM=caminho/antigo.js testa outra versão)
import fs from 'node:fs'; import vm from 'node:vm';
const SRC = fs.readFileSync(process.env.NUVEM || new URL('../fonte/src/nave-nuvem.js', import.meta.url), 'utf8');
let falhas = 0; const ok = (c, m) => { if (!c) { falhas++; console.log('FALHOU:', m); } else console.log('ok  ', m); };
const espera = ms => new Promise(r => setTimeout(r, ms)), ACEL = 200; /* 25 s de limite viram 125 ms */
const ate = async (f, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await espera(10); } return !!f(); };
function guarda() { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; }
/* jsonb do Postgres devolve as chaves em outra ordem */
const jsonb = v => Array.isArray(v) ? v.map(jsonb) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort((a, b) => a.length - b.length || (a < b ? 1 : -1)).map(k => [k, jsonb(v[k])])) : v;
function banco() { /* mesma regra do banco real: versão conferida (409), histórico de cada gravação, linha extra "INSERT" do upsert */
  const B = { reg: new Map(), hist: [], ev: [], est: new Map(), n: 0, sess: new Map(), rel: Date.parse('2026-12-23T12:00:00Z'), auth: 0 };
  const agora = () => new Date(B.rel += 10).toISOString();
  B.executa = (u, op) => {
    const cam = u.pathname.replace('/rest/v1/', ''), h = op.headers || {}, b = op.body ? JSON.parse(op.body) : {}, m = op.method || 'GET';
    if (cam.startsWith('/auth/v1/token')) { B.auth++; return [200, { access_token: 'n' + B.auth, refresh_token: 'r', expires_in: 3600, user: { email: 'x' } }]; }
    if (cam.startsWith('/auth/')) return [200, {}];
    if (B.loginVencido && h.Authorization === 'Bearer t') return [401, { message: 'JWT expired' }];
    if (cam === 'rpc/pin_entrar') { if (b.p_pin !== '1470') return [200, { erro: 'pin' }]; const tk = 'tk' + (++B.n); B.sess.set(tk, 'juliana'); return [200, { ok: true, token: tk, quem: 'juliana', perfil: 'funcionaria', expira_em: '2099-01-01T00:00:00Z' }]; }
    if (cam === 'rpc/sessao_quem') return [200, B.sess.get(h['x-nave-sessao']) || null];
    if (cam === 'rpc/proxima_os') return [200, ++B.n];
    if (cam === 'registros' && m === 'POST') { const ex = B.reg.get(b.os), d = jsonb(b.dados);
      if (b.versao_base != null && ex && ex.versao !== b.versao_base) return [409, { code: 'PT409', message: 'conflito_versao' }];
      B.hist.push({ id: B.hist.length, os: b.os, dados: d, versao: 1, operacao: 'INSERT', aparelho: b.aparelho });
      const v = ex ? ex.versao + 1 : 1; if (ex) B.hist.push({ id: B.hist.length, os: b.os, dados: d, versao: v, operacao: 'UPDATE', aparelho: b.aparelho });
      B.reg.set(b.os, { os: b.os, dados: d, versao: v, versao_base: null, aparelho: b.aparelho, quem: B.sess.get(h['x-nave-sessao']) || null, atualizado_em: agora() }); return [201, [{ versao: v }]]; }
    if (cam === 'registros' && u.searchParams.get('limit') === '0') return [200, []];
    if (cam === 'registros') { const gt = (u.searchParams.get('atualizado_em') || '').replace('gt.', ''); return [200, [...B.reg.values()].filter(r => !gt || r.atualizado_em > gt).sort((a, c) => a.atualizado_em < c.atualizado_em ? -1 : 1).slice(0, 500)]; }
    if (cam === 'registros_hist') { const os = u.searchParams.get('os').slice(3), f = u.searchParams.get('versao'), v = f && f.slice(4, -1).split(',').map(Number); return [200, B.hist.filter(x => x.os === os && (!v || v.includes(x.versao))).reverse().slice(0, 20)]; }
    if (cam === 'eventos') { B.ev.push(b); return [201, null]; }
    if (cam === 'estado' && m === 'POST') { B.est.set(b.chave, b.dados); return [201, null]; }
    return [200, m === 'GET' ? [] : null];
  };
  return B;
}
/* rede: modo(url,op) devolve ok | lenta | pendura | cai | perde (o banco grava e a resposta some) | trava (idem, mas fica pendurado) | 503 | 429 */
function rede(B, modo, vivo) {
  return (url, op = {}) => new Promise((sim, nao) => {
    const u = new URL(url), md = modo(u, op) || 'ok', sinal = op.signal, erro = () => vivo.v && nao(new TypeError('Failed to fetch'));
    if (sinal) { if (sinal.aborted) return nao(new Error('AbortError')); sinal.addEventListener('abort', () => vivo.v && nao(Object.assign(new Error('aborted'), { name: 'AbortError' }))); }
    if (md === 'pendura') return; if (md === 'cai') return setTimeout(erro, 2); if (md === '503' || md === '429') return setTimeout(() => sim(resp([+md, { message: 'ocupado' }])), 2);
    setTimeout(() => { const r = B.executa(u, op); if (md === 'trava' || !vivo.v) return; /* app fechado: o banco pode ter gravado, mas ninguém recebe a resposta */ if (md === 'perde') return erro(); sim(resp(r)); }, md === 'lenta' ? 40 : 2);
  });
  function resp([st, o]) { const t = o == null ? '' : JSON.stringify(o); return { ok: st < 400, status: st, text: async () => t, json: async () => JSON.parse(t || 'null') }; }
}
function abre(ls, B, modo, extra = {}) {
  const ouv = {}, on = (n, f) => (ouv[n] = ouv[n] || []).push(f), vivos = [], vivo = { v: true };
  const ctx = { localStorage: ls, sessionStorage: guarda(), TypeError, AbortController, navigator: { onLine: true }, console, Promise, JSON, Math, URL, Date, encodeURIComponent,
    setTimeout: (f, ms) => setTimeout(() => vivo.v && f(), (ms || 0) / ACEL), clearTimeout, setInterval: (f, ms) => { const i = setInterval(f, ms / ACEL); vivos.push(i); return i; }, fetch: rede(B, (u, o) => modo(u, o, ctx), vivo), addEventListener: on,
    document: { body: { appendChild() {} }, addEventListener: on, getElementById: () => null, createElement: () => ({ style: {}, querySelector: () => ({}) }), visibilityState: 'visible' }, location: { protocol: 'http:', hostname: 'x' } };
  ctx.window = ctx; ls.setItem('nave-nuvem-sessao', JSON.stringify(Object.assign({ access: 't', refresh: 'r', expira: Date.now() + 36e5, email: 'x' }, extra))); if (B.v2 !== false) ls.setItem('nave-servidor-v2', '1');
  vm.createContext(ctx); vm.runInContext(SRC, ctx); const N = ctx.NaveNuvem; N.iniciar({ aoMudar() {}, intervalo: 5000 });
  N.dispara = n => (ouv[n] || []).forEach(f => f({})); N.fecha = () => { vivo.v = false; vivos.forEach(clearInterval); }; return N;
}
const post = (u, o) => o.method === 'POST' && u.pathname.endsWith('/registros');

{ /* R1 — a mesma venda editada durante o envio não pode derrubar outra venda da fila */
  const B = banco(), N = abre(guarda(), B, (u, o) => post(u, o) ? 'lenta' : 'ok'); await espera(80);
  N.salvarOS('OS1', { total: 100 }, 'j'); await espera(8); N.salvarOS('OS2', { total: 5 }, 'j'); N.salvarOS('OS1', { total: 150 }, 'j');
  await ate(() => !N.status().pendentes && B.reg.size === 2, 1500);
  ok(B.reg.get('OS2') && B.reg.get('OS1').dados.total === 150, 'R1 editar uma venda durante o envio: a outra venda também chega ao banco'); N.fecha(); }

for (const md of ['perde', 'trava']) { /* R2 — a venda chegou, a resposta se perdeu */
  const B = banco(); let n = 0; const N = abre(guarda(), B, (u, o) => post(u, o) && ++n === 1 ? md : 'ok'); await espera(60);
  N.salvarOS('OSA', { z: 1, cliente: 'EXEMPLO', itens: [{ b: 2, a: 1 }] }, 'j'); await ate(() => n >= 2 && !N.status().pendentes, 2500);
  ok(B.reg.get('OSA').versao === 1 && !N.recusados().length && !N.status().pendentes, 'R2 (' + md + ') resposta perdida: nova tentativa não duplica nem gera conflito falso');
  N.salvarOS('OSA', { z: 2, cliente: 'EXEMPLO' }, 'j'); await ate(() => B.reg.get('OSA').versao === 2, 1500);
  ok(B.reg.get('OSA').versao === 2 && !N.recusados().length, 'R2 (' + md + ') a edição seguinte entra como versão 2'); N.fecha(); }

{ /* R3 — resposta perdida, app fechado, venda editada antes de reabrir */
  const B = banco(), ls = guarda(); let n = 0; const m = (u, o) => post(u, o) ? (++n === 1 ? 'trava' : n < 3 ? 'cai' : 'ok') : 'ok';
  const N = abre(ls, B, m); await espera(60); N.salvarOS('OSB', { v: 1 }, 'j'); await espera(20); N.fecha(); ls.setItem('nave-nuvem-fila', JSON.stringify([{ t: 'os', k: 'OSB', d: { v: 2 }, q: 'j', em: Date.now() }]));
  const M = abre(ls, B, m); await ate(() => B.reg.get('OSB').versao === 2, 3000);
  ok(B.reg.get('OSB').dados.v === 2 && !M.recusados().length && !M.status().pendentes, 'R3 resposta perdida + app reaberto + venda editada: a edição entra, sem conflito falso'); M.fecha(); }

{ /* R4 — conflito DE VERDADE continua protegido, mesmo com resposta perdida no meio */
  const B = banco(); let n = 0; const N = abre(guarda(), B, (u, o) => post(u, o) && ++n === 1 ? 'perde' : post(u, o) && n < 3 ? 'cai' : 'ok'); await espera(60);
  N.salvarOS('OSC', { v: 'meu' }, 'j'); await ate(() => B.reg.has('OSC'), 500);
  B.executa(new URL('https://x/rest/v1/registros'), { method: 'POST', body: JSON.stringify({ os: 'OSC', dados: { v: 'da colega' }, aparelho: 'outro', versao_base: 1 }) });
  N.salvarOS('OSC', { v: 'meu 2' }, 'j'); await ate(() => N.recusados().length, 3000);
  ok(B.reg.get('OSC').dados.v === 'da colega' && N.recusados().some(x => x.conflito), 'R4 outra pessoa mudou depois: nada é sobrescrito e a funcionária é avisada'); N.fecha();
  const B2 = banco(); let k = 0; const Q = abre(guarda(), B2, (u, o) => post(u, o) && ++k === 1 ? 'perde' : post(u, o) && k < 3 ? 'cai' : 'ok'); await espera(60);
  Q.salvarOS('OSD', { v: 'meu' }, 'j'); await ate(() => B2.reg.has('OSD'), 500);
  B2.executa(new URL('https://x/rest/v1/registros'), { method: 'POST', body: JSON.stringify({ os: 'OSD', dados: { v: 'meu + colega' }, aparelho: 'outro', versao_base: 1 }) });
  await ate(() => !Q.status().pendentes, 3000); ok(B2.reg.get('OSD').dados.v === 'meu + colega' && !Q.recusados().length, 'R4 a colega continuou a partir da minha gravação: sem conflito falso e a dela fica'); Q.fecha(); }

{ /* R5 — envio e busca pendurados se recuperam sozinhos */
  const B = banco(); let mau = false; const N = abre(guarda(), B, () => mau ? 'pendura' : 'ok'); await espera(80); mau = true;
  N.salvarOS('OSE', { v: 1 }, 'j'); N.salvarEstado('venda:OSF', { v: 1 }, 'j'); N.evento('teste', 'OSE', {}, 'j'); await espera(60); ok(N.status().pendentes === 3, 'R5 sem resposta: as 3 operações continuam na fila'); mau = false;
  await ate(() => !N.status().pendentes, 2500); ok(!N.status().pendentes && B.reg.has('OSE') && B.est.has('venda:OSF') && N.status().online, 'R5 a rede voltou: a fila anda sozinha, sem recarregar'); N.fecha(); }

{ /* R6 — servidor ocupado (503/429) não joga a venda para "não salvas" */
  const B = banco(); let n = 0; const N = abre(guarda(), B, (u, o) => post(u, o) ? (++n < 3 ? '503' : n < 5 ? '429' : 'ok') : 'ok'); await espera(60);
  N.salvarOS('OSG', { v: 1 }, 'j'); await ate(() => B.reg.has('OSG'), 3000); ok(B.reg.has('OSG') && !N.recusados().length, 'R6 servidor ocupado: espera na fila e entra depois'); N.fecha(); }

{ /* R7 — login da loja vence no meio: uma renovação só, nada perdido */
  const B = banco(); B.loginVencido = true; const N = abre(guarda(), B, () => 'ok', { expira: Date.now() - 1 }); N.salvarOS('OSH', { v: 1 }, 'j'); N.api('GET', 'x'); N.api('GET', 'y'); await ate(() => B.reg.has('OSH'), 1500);
  ok(B.reg.has('OSH') && B.auth === 1, 'R7 login vencido: renova uma vez só (' + B.auth + ') e envia'); N.fecha(); }

{ /* R8 — duas falhas seguidas depois do PIN não desligam a identificação; bloqueio de verdade ainda desliga e volta quando passa */
  const B = banco(); let n = 0; const N = abre(guarda(), B, (u) => u.pathname.endsWith('sessao_quem') && ++n <= 2 ? 'cai' : 'ok'); await espera(60);
  const r = await N.entrarPin('1470', 'juliana'); await espera(60); N.salvarOS('OSI', { v: 1 }, 'juliana'); await ate(() => B.reg.has('OSI'), 1500);
  ok(r.ok && B.reg.get('OSI').quem === 'juliana', 'R8 falhas seguidas após o PIN: o servidor continua sabendo quem é'); N.fecha();
  const B2 = banco(); let barra = true; const Q = abre(guarda(), B2, (u, o) => barra && Object.keys(o.headers || {}).some(k => /^x-nave/.test(k)) ? 'cai' : 'ok'); Q._S.v2 = false; await Q.entrarPin('1470', 'juliana'); await espera(200);
  Q.salvarOS('OSJ', { v: 1 }, 'juliana'); await ate(() => B2.reg.has('OSJ'), 2000); ok(B2.reg.has('OSJ'), 'R8 rede que barra os cabeçalhos: a venda entra mesmo assim (proteção antiga preservada)'); Q.fecha(); }

{ /* R9 — PIN com rede pendurada: devolve "indisponível" em 6 s (o app usa a entrada sem internet), nunca fica esperando */
  const B = banco(), N = abre(guarda(), B, () => 'pendura'); const r = await Promise.race([N.entrarPin('1470', null), espera(1000).then(() => 'TRAVOU')]);
  ok(r.indisponivel === true, 'R9 PIN sem resposta: ' + JSON.stringify(r)); const c = await Promise.race([N.conferirPin('1470', 'juliana'), espera(1000).then(() => 'TRAVOU')]); ok(c.indisponivel === true, 'R9 confirmação da colega sem resposta: idem'); N.fecha(); }

{ /* R10 — caixa e outras gravações fora da fila não têm limite novo: repetir sem saber se valeu duplicaria a retirada */
  const B = banco(); let sinal = 'x'; const N = abre(guarda(), B, (u, o) => { if (u.pathname.endsWith('caixa_saida2')) sinal = o.signal; return 'ok'; }); await N.api('POST', 'rpc/caixa_saida2', { v: 1 }); ok(!sinal || sinal === undefined, 'R10 retirada do caixa segue sem limite de espera'); N.fecha(); }

/* R11 — rede instável ao acaso, com reconexões, app fechado e reaberto: tudo chega, uma vez só, sem conflito falso */
for (let semente = 1; semente <= +(process.env.RODADAS || 12); semente++) {
  let x = semente * 7919; const sorte = () => (x = (x * 48271) % 2147483647) / 2147483647, B = banco(), ls = guarda(); let calmo = false;
  const modo = () => calmo ? 'ok' : (r => r < .35 ? 'ok' : r < .5 ? 'lenta' : r < .62 ? 'cai' : r < .75 ? 'perde' : r < .85 ? 'trava' : r < .93 ? 'pendura' : '503')(sorte());
  let N = abre(ls, B, modo), ult = {}; await espera(30);
  for (let i = 0; i < 40; i++) { const os = 'OS' + Math.floor(sorte() * 6); ult[os] = { n: i, cli: 'C' + os, z: [i] }; N.salvarOS(os, ult[os], 'j'); await espera(sorte() * 25); if (sorte() < .15) N.dispara('online');
    if (i === 20) { const f = N._S.fila.slice(); N.fecha(); ls.setItem('nave-nuvem-fila', JSON.stringify(f)); await espera(140); N = abre(ls, B, modo); } }
  calmo = true; N.dispara('online'); await ate(() => !N.status().pendentes, 5000); await espera(30);
  const errados = Object.keys(ult).filter(k => !B.reg.get(k) || B.reg.get(k).dados.n !== ult[k].n);
  ok(!errados.length && !N.recusados().length && !N.status().pendentes, 'R11 rede instável, semente ' + semente + ': ' + Object.keys(ult).length + ' vendas com a última edição, 0 conflito falso' + (errados.length || N.recusados().length ? ' → erradas ' + errados + ', recusadas ' + N.recusados().length : '')); N.fecha();
}
console.log(falhas ? falhas + ' FALHA(S)' : 'TODOS OS TESTES OK'); process.exit(falhas ? 1 : 0);
