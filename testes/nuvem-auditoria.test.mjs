// Auditoria 20/12/2026 — testes da camada de nuvem (fonte/src/nave-nuvem.js) com banco simulado. Dados fictícios.
// Rodar: node testes/nuvem-auditoria.test.mjs
import fs from 'node:fs'; import vm from 'node:vm';
const SRC = fs.readFileSync(new URL('../fonte/src/nave-nuvem.js', import.meta.url), 'utf8');
let falhas = 0; const ok = (c, m) => { if (!c) { falhas++; console.log('FALHOU:', m); } else console.log('ok  ', m); };
const espera = (ms) => new Promise(r => setTimeout(r, ms));

function armazenamento() { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m }; }
/* banco simulado: contador por prefixo + tabela registros com atualizado_em controlado pelo teste */
function banco() {
  const B = { cont: {}, registros: [], getsRegistros: [] };
  B.fetch = async (url, op = {}) => {
    const u = new URL(url); const caminho = u.pathname.replace('/rest/v1/', '');
    const resp = (obj, st = 200) => ({ ok: st < 400, status: st, json: async () => obj, text: async () => obj == null ? '' : JSON.stringify(obj) });
    if (caminho === 'rpc/proxima_os') { const p = JSON.parse(op.body).p_prefixo; B.cont[p] = (B.cont[p] || 0) + 1; await espera(1); return resp(B.cont[p]); }
    if (caminho === 'registros' && (op.method || 'GET') === 'GET') {
      const gt = u.searchParams.get('atualizado_em'), or = u.searchParams.get('or'); let filtro = () => true;
      if (gt) { const d = gt.replace('gt.', ''); filtro = r => r.atualizado_em > d; }
      if (or) { const m = /^\(atualizado_em\.gt\."([^"]+)",and\(atualizado_em\.eq\."([^"]+)",os\.gt\."([^"]+)"\)\)$/.exec(or); if (!m) throw new Error('filtro or inválido: ' + or);
        filtro = r => r.atualizado_em > m[1] || (r.atualizado_em === m[2] && r.os > m[3]); }
      B.getsRegistros.push(gt || or);
      return resp(B.registros.filter(filtro).sort((a, b) => a.atualizado_em < b.atualizado_em ? -1 : a.atualizado_em > b.atualizado_em ? 1 : a.os < b.os ? -1 : 1).slice(0, 500));
    }
    if (caminho === 'estado' && (op.method || 'GET') === 'GET') return resp([]);
    return resp(null);
  };
  return B;
}
function abreAba(ls, B, recebidos) {
  const ctx = { localStorage: ls, sessionStorage: armazenamento(), navigator: { onLine: true }, console, setTimeout, clearTimeout, setInterval: () => 0, Promise, JSON, Date, Math, URL, encodeURIComponent,
    fetch: B.fetch, addEventListener() {}, document: { body: null, addEventListener() {}, getElementById: () => null, visibilityState: 'visible' }, location: { protocol: 'https:', hostname: 'x' } };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(SRC, ctx);
  const N = ctx.NaveNuvem; N._S.sessao = { access: 't', refresh: 'r', expira: Date.now() + 3600e3 }; N._S.aoMudar = (t, k, d, l) => recebidos && recebidos.push(k + '@' + l.atualizado_em);
  return N;
}

/* T1 — duas abas do app no mesmo aparelho não podem usar o mesmo número reservado */
{ const ls = armazenamento(), B = banco();
  /* aba A abre e reserva; aba B abre depois (lê a mesma reserva); A usa o número e B tenta usar o seu */
  const A = abreAba(ls, B); A.reservar(['JU']); await espera(30);
  const Bb = abreAba(ls, B); Bb.reservar(['JU']); await espera(30);
  const n1 = A.proximaOSReservada('JU'); await espera(30); const n2 = Bb.proximaOSReservada('JU'); await espera(30);
  const n3 = A.proximaOSReservada('JU'); await espera(30);
  ok(n3 !== n1 && n3 !== n2, `T1 terceira OS também é nova (${n3})`);
  ok(n1 != null && n2 != null && n1 !== n2, `T1 números distintos nas duas abas (${n1}, ${n2})`); }

/* T2 — gravação que termina fora de ordem (carimbo mais antigo que o cursor) não pode ser perdida */
{ const ls = armazenamento(), B = banco(), rec = [];
  const A = abreAba(ls, B, rec); await espera(20);
  B.registros.push({ os: 'OSTE0002', dados: { v: 1 }, atualizado_em: '2026-12-20T12:00:05.000Z' });
  await A.sincronizar();
  /* chega depois uma OS gravada com carimbo 3 s antes do cursor (transação que começou antes e terminou depois) */
  B.registros.push({ os: 'OSTE0001', dados: { v: 1 }, atualizado_em: '2026-12-20T12:00:02.000Z' });
  await A.sincronizar();
  ok(rec.some(x => x.startsWith('OSTE0001')), 'T2 OS gravada fora de ordem chegou ao aparelho: ' + rec.join(', '));
  const antes = rec.length; await A.sincronizar(); ok(rec.length === antes, 'T2 sobreposição não reaplica a mesma versão de novo'); }

/* T3 — mais de 500 linhas: paginação continua sem ficar presa e sem perder linhas */
{ const ls = armazenamento(), B = banco(), rec = [];
  for (let i = 0; i < 1203; i++) B.registros.push({ os: 'OSPG' + String(i).padStart(4, '0'), dados: {}, atualizado_em: new Date(Date.parse('2026-12-20T12:00:00Z') + Math.floor(i / 3)).toISOString() });
  const A = abreAba(ls, B, rec); await espera(20);
  for (let k = 0; k < 6; k++) await A.sincronizar();
  const unicos = new Set(rec.map(x => x.split('@')[0]));
  ok(unicos.size === 1203, 'T3 recebeu as 1203 OS (recebeu ' + unicos.size + ')'); }

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTODOS OS TESTES OK'); process.exit(falhas ? 1 : 0);
