// Auditoria 20/12/2026 — testes da camada de nuvem (fonte/src/nave-nuvem.js) com banco simulado. Dados fictícios.
// Rodar: node testes/nuvem-auditoria.test.mjs
import fs from 'node:fs'; import vm from 'node:vm';
const SRC = fs.readFileSync(new URL('../fonte/src/nave-nuvem.js', import.meta.url), 'utf8');
let falhas = 0; const ok = (c, m) => { if (!c) { falhas++; console.log('FALHOU:', m); } else console.log('ok  ', m); };
const espera = (ms) => new Promise(r => setTimeout(r, ms));

function armazenamento() { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m }; }
/* banco simulado: contador por prefixo + tabela registros com atualizado_em controlado pelo teste */
function banco() {
  const B = { cont: {}, registros: [], getsRegistros: [], v2: false, corpos: [], cabecalhos: [], corsBloqueia: false, relogio: Date.parse('2026-12-20T12:00:00Z') };
  const agora = () => new Date(B.relogio += 1000).toISOString();
  B.fetch = async (url, op = {}) => {
    const u = new URL(url); const caminho = u.pathname.replace('/rest/v1/', '');
    const resp = (obj, st = 200) => ({ ok: st < 400, status: st, json: async () => obj, text: async () => obj == null ? '' : JSON.stringify(obj) });
    const h = op.headers || {}; B.cabecalhos.push(h);
    if (B.corsBloqueia && Object.keys(h).some(k => /^x-nave/.test(k))) throw new TypeError('Failed to fetch');  /* navegador barrando o cabeçalho */
    if (caminho === 'rpc/pin_entrar') {
      if (!B.v2) return resp({ code: 'PGRST202', message: 'Could not find the function' }, 404);
      const b = JSON.parse(op.body); return b.p_pin === '1470' ? resp({ ok: true, token: 'tk-' + (b.p_aparelho || ''), quem: 'juliana', perfil: 'funcionaria', expira_em: new Date(Date.now() + 864e5).toISOString() }) : resp({ erro: 'pin' });
    }
    if (caminho === 'rpc/pin_conferir') { if (!B.v2) return resp({ code: 'PGRST202', message: 'Could not find the function' }, 404); const b = JSON.parse(op.body); return resp(b.p_pin === '8520' && b.p_quem === 'glaucia' ? { ok: true, quem: 'glaucia', perfil: 'funcionaria' } : { erro: 'pin' }); }
    if (caminho === 'rpc/sessao_quem') return resp(h['x-nave-sessao'] ? 'juliana' : null);
    if (caminho === 'rpc/pin_sair') return resp(true);
    if (caminho === 'registros' && op.method === 'POST') {
      const b = JSON.parse(op.body); B.corpos.push(b); const ex = B.registros.find(r => r.os === b.os);
      if (!B.v2 && 'versao_base' in b) return resp({ code: 'PGRST204', message: "Could not find the 'versao_base' column" }, 400);
      if (B.v2 && b.versao_base != null && ex && ex.versao !== b.versao_base) return resp({ code: 'PT409', message: 'conflito_versao' }, 409);
      if (ex) { ex.dados = b.dados; ex.versao++; ex.atualizado_em = agora(); } else B.registros.push(ex === undefined ? Object.assign({ os: b.os, dados: b.dados, versao: 1, atualizado_em: agora() }, B.v2 ? { versao_base: null } : {}) : ex);
      const row = B.registros.find(r => r.os === b.os); return resp(/return=representation/.test(h.Prefer || '') ? [{ versao: row.versao }] : null, 201);
    }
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
    if (caminho === 'eventos') return resp(null, 201);
    return resp(null);
  };
  return B;
}
function abreAba(ls, B, recebidos) {
  const ctx = { localStorage: ls, TypeError, sessionStorage: armazenamento(), navigator: { onLine: true }, console, setTimeout, clearTimeout, setInterval: () => 0, Promise, JSON, Date, Math, URL, encodeURIComponent,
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


/* T4 — duas pessoas mexem na mesma OS: a segunda gravação NÃO sobrescreve; vira aviso de conflito; "Tentar de novo" grava por cima de propósito */
{ const ls1 = armazenamento(), ls2 = armazenamento(), B = banco(); B.v2 = true;
  B.registros.push({ os: 'OSTE0300', dados: { v: 'original' }, versao: 1, versao_base: null, atualizado_em: '2026-12-20T11:00:00.000Z' });
  const A = abreAba(ls1, B, []), Bb = abreAba(ls2, B, []); await espera(20);
  await A.sincronizar(); await Bb.sincronizar(); await A.sincronizar(); await Bb.sincronizar();   /* 1ª leitura aprende que o banco tem versão; 2ª relê tudo */
  ok(A._S.temVersao && A._S.versoesProntas && A._S.versoes['OSTE0300'] === 1, 'T4 aparelho aprendeu a versão da OS (v1)');
  A.salvarOS('OSTE0300', { v: 'A' }, 'juliana'); await espera(30);
  Bb.salvarOS('OSTE0300', { v: 'B' }, 'glaucia'); await espera(30);
  ok(B.registros[0].dados.v === 'A' && B.registros[0].versao === 2, 'T4 banco ficou com a gravação do 1º aparelho (A, v2)');
  ok(Bb.recusados().length === 1 && Bb.recusados()[0].conflito, 'T4 2º aparelho recebeu conflito e guardou a versão dele (não sumiu)');
  await Bb.sincronizar(); ok(Bb._S.versoes['OSTE0300'] === 2, 'T4 2º aparelho buscou a versão nova (v2)');
  Bb.reenviarRecusados(); await espera(40);
  ok(B.registros[0].dados.v === 'B' && B.registros[0].versao === 3, 'T4 "Tentar de novo" grava por cima conscientemente (B, v3)');
  ok(B.corpos.every(c => 'versao_base' in c), 'T4 toda gravação de OS levou a versão-base'); }

/* T5 — banco ainda sem a migração: o app não manda versao_base nem cabeçalhos novos (funciona igual a antes) */
{ const ls = armazenamento(), B = banco();
  B.registros.push({ os: 'OSTE0400', dados: {}, versao: 1, atualizado_em: '2026-12-20T11:00:00.000Z' });
  const A = abreAba(ls, B, []); await espera(20); await A.sincronizar(); await A.sincronizar();
  A.salvarOS('OSTE0400', { v: 1 }, 'juliana'); await espera(30);
  ok(B.corpos.length === 1 && !('versao_base' in B.corpos[0]) && !A.recusados().length, 'T5 banco antigo: grava sem versao_base e sem recusa');
  const r = await A.entrarPin('1470'); ok(r.indisponivel && r.motivo === 'servidor_antigo', 'T5 banco antigo: entrarPin avisa "indisponível" (app usa o modo antigo)');
  ok(B.cabecalhos.every(h => !Object.keys(h).some(k => /^x-nave/.test(k))), 'T5 banco antigo: nenhum cabeçalho novo foi enviado'); }

/* T6 — banco novo: PIN conferido no servidor, sessão vai no cabeçalho, Sair apaga; OS nova vai com versão 0 */
{ const ls = armazenamento(), B = banco(); B.v2 = true;
  const A = abreAba(ls, B, []); await espera(20); await A.sincronizar();
  let r = await A.entrarPin('0000'); ok(r.erro === 'pin' && !A.sessaoPin(), 'T6 PIN errado: servidor recusa, sem sessão');
  r = await A.entrarPin('1470'); ok(r.ok && r.quem === 'juliana' && A.sessaoPin().quem === 'juliana', 'T6 PIN certo: sessão da Juliana');
  await A.sincronizar(); const h = B.cabecalhos[B.cabecalhos.length - 1];
  ok(h['x-nave-sessao'] === 'tk-' + A.status().aparelho && h['x-nave-aparelho'] === A.status().aparelho, 'T6 pedidos levam x-nave-sessao e x-nave-aparelho');
  ok(ls.getItem('nave-sessao-pin') && JSON.parse(ls.getItem('nave-sessao-pin')).token, 'T6 sessão guardada no aparelho (app)');
  B.registros.push({ os: 'OSTE0500', dados: { v: 'de outro aparelho' }, versao: 4, versao_base: null, atualizado_em: '2026-12-20T13:00:00.000Z' });
  await A.sincronizar(); await A.sincronizar();
  A.salvarOS('OSTE0600', { v: 'nova' }, 'juliana'); await espera(30);
  ok(B.corpos.find(c => c.os === 'OSTE0600').versao_base === 0, 'T6 OS nova vai com versao_base 0');
  delete A._S.versoes['OSTE0500']; A.salvarOS('OSTE0500', { v: 'colisão' }, 'juliana'); await espera(30);
  ok(B.registros.find(x => x.os === 'OSTE0500').dados.v === 'de outro aparelho' && A.recusados().some(x => x.conflito), 'T6 número repetido como "OS nova" não apaga a venda que já existe');
  await A.sairPin(); ok(!A.sessaoPin() && !ls.getItem('nave-sessao-pin'), 'T6 Sair apaga a sessão'); }

/* T7 — rede/navegador bloqueando o cabeçalho novo: o app desliga os cabeçalhos em vez de parecer "sem internet" */
{ const ls = armazenamento(), B = banco(); B.v2 = true; B.corsBloqueia = true;
  const A = abreAba(ls, B, []); await espera(20);
  const r = await A.entrarPin('1470'); await A.sincronizar();
  ok(r.ok && A._S.semCab === true && A.status().online, 'T7 cabeçalho bloqueado → desligado, app continua online'); }

/* T8 — revisão: confirmar o PIN de uma colega não troca a sessão do aparelho */
{ const ls = armazenamento(), B = banco(); B.v2 = true;
  const A = abreAba(ls, B, []); await espera(20); await A.entrarPin('1470');
  const r = await A.conferirPin('8520', 'glaucia');
  ok(r.ok && A.sessaoPin().quem === 'juliana', 'T8 colega confirmou (ok) e a sessão continua da Juliana'); }

/* T9 — revisão: migração desfeita (banco volta ao antigo) → o aparelho volta ao modo antigo sozinho */
{ const ls = armazenamento(), B = banco(); B.v2 = true;
  const A = abreAba(ls, B, []); await espera(20); await A.entrarPin('1470');
  ok(A.modoServidor() && A.sessaoPin(), 'T9 antes: modo servidor com sessão');
  B.v2 = false; const r = await A.entrarPin('1470');
  ok(r.indisponivel && !A.modoServidor() && !A.sessaoPin() && !ls.getItem('nave-servidor-v2') && !Object.keys(A.cabecalhos()).length,
     'T9 depois do DESFAZER: modo servidor desligado, sem sessão e sem cabeçalhos (gerência volta a entrar pelo jeito antigo)'); }

/* T10 — revisão: resposta de busca atrasada com versão velha não rebaixa a versão nem reaplica dados velhos */
{ const ls = armazenamento(), B = banco(), rec = []; B.v2 = true;
  B.registros.push({ os: 'OSTE0700', dados: { v: 1 }, versao: 1, versao_base: null, atualizado_em: '2026-12-20T11:00:00.000Z' });
  const A = abreAba(ls, B, rec); await espera(20); await A.sincronizar(); await A.sincronizar();
  A.salvarOS('OSTE0700', { v: 2 }, 'juliana'); await espera(30);
  ok(A._S.versoes['OSTE0700'] === 2, 'T10 depois de gravar, o aparelho sabe que está na v2');
  const row = B.registros[0], salvo = { ...row }; row.versao = 1; row.dados = { v: 1 }; row.atualizado_em = '2026-12-20T13:00:00.000Z'; rec.length = 0;
  await A.sincronizar(); Object.assign(row, salvo);
  ok(A._S.versoes['OSTE0700'] === 2 && !rec.length, 'T10 linha velha (v1) que chega atrasada é ignorada');
  A.salvarOS('OSTE0700', { v: 3 }, 'juliana'); await espera(30);
  ok(!A.recusados().length && B.registros[0].versao === 3, 'T10 próxima gravação passa sem falso conflito (v3)'); }

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTODOS OS TESTES OK'); process.exit(falhas ? 1 : 0);
