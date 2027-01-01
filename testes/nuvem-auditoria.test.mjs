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
    if (caminho === 'registros' && (op.method || 'GET') === 'GET' && u.searchParams.get('limit') === '0') { (B.sondas = (B.sondas || 0) + 1);
      return B.v2 ? resp([]) : resp({ code: '42703', message: 'column registros.versao_base does not exist' }, 400); }
    if (caminho === 'registros' && (op.method || 'GET') === 'GET') {
      const gt = u.searchParams.get('atualizado_em'), and = u.searchParams.get('and'); let or = u.searchParams.get('or'), filtro = () => true, janela = () => true;
      /* 31/12/2026 (GES-003): banco sem as colunas calculadas responde 400, como o Postgres de verdade; com elas (B.colunas), aplica o filtro da primeira carga */
      if (/os_leve/.test(u.searchParams.get('select')) && !B.colunas) return resp({ code: '42703', message: 'column registros.os_leve does not exist' }, 400);
      if (/os_aberta/.test(or || and || '')) { if (!B.colunas) return resp({ code: '42703', message: 'column registros.os_aberta does not exist' }, 400);
        const c = +/os_data\.gte\.(\d+)/.exec(or || and)[1]; janela = r => r.dados.aberta || r.dados.data >= c; or = and ? and.slice(and.indexOf(',or(atualizado_em') + 3, -1) : null; }
      if (gt) { const d = gt.replace('gt.', ''); filtro = r => r.atualizado_em > d; }
      if (or) { const m = /^\(atualizado_em\.gt\."([^"]+)",and\(atualizado_em\.eq\."([^"]+)",os\.gt\."([^"]+)"\)\)$/.exec(or); if (!m) throw new Error('filtro or inválido: ' + or);
        filtro = r => r.atualizado_em > m[1] || (r.atualizado_em === m[2] && r.os > m[3]); }
      B.getsRegistros.push(gt || or); if (B.aoLer) B.aoLer(u);
      if (u.searchParams.get('limit') === '1') return resp(B.registros.map(r => r.atualizado_em).sort().slice(-1).map(x => ({ atualizado_em: x })));
      return resp(B.registros.filter(r => janela(r) && filtro(r)).map(r => ({ ...r })).sort((a, b) => a.atualizado_em < b.atualizado_em ? -1 : a.atualizado_em > b.atualizado_em ? 1 : a.os < b.os ? -1 : 1).slice(0, 500));
    }
    if (caminho === 'estado' && (op.method || 'GET') === 'GET') return resp([]);
    if (caminho === 'eventos') { (B.eventos = B.eventos || []).push(JSON.parse(op.body)); return resp(null, 201); }
    return resp(null);
  };
  return B;
}
function abreAba(ls, B, recebidos, versao) {
  const ctx = { localStorage: ls, TypeError, sessionStorage: armazenamento(), navigator: { onLine: true }, console, setTimeout, clearTimeout, setInterval: () => 0, Promise, JSON, Date, Math, URL, encodeURIComponent,
    fetch: B.fetch, addEventListener() {}, document: { body: null, addEventListener() {}, getElementById: () => null, visibilityState: 'visible' }, location: { protocol: 'https:', hostname: 'x' } };
  ctx.window = ctx; if (versao) ctx.NAVE_VERSAO = versao; vm.createContext(ctx); vm.runInContext(SRC, ctx);
  const N = ctx.NaveNuvem; N._S.sessao = { access: 't', refresh: 'r', expira: Date.now() + 3600e3 }; N._S.aoMudar = (t, k, d, l) => recebidos && l && recebidos.push(k + '@' + l.atualizado_em);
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

/* T11 — VEN-001: aparelho que já tinha OS guardadas (app antigo) relê o banco depois da migração. Durante a releitura, outro
   aparelho lança o saldo numa OS antiga e este aparelho edita a cópia velha dela: NÃO pode sobrescrever em silêncio — tem de
   virar aviso de conflito, e a fila não pode ficar presa. Dados fictícios. */
{ const ls = armazenamento(), B = banco(), rec = []; B.v2 = true;
  for (let i = 0; i < 620; i++) B.registros.push({ os: 'OSTF' + String(i).padStart(4, '0'), dados: { v: 1 }, versao: 1, versao_base: null, atualizado_em: new Date(Date.parse('2026-12-01T00:00:00Z') + i * 1000).toISOString() });
  B.registros.push({ os: 'OSTE0800', dados: { pagamentos: ['entrada 100'] }, versao: 1, versao_base: null, atualizado_em: '2026-11-30T10:00:00.000Z' });
  B.registros.push({ os: 'OSTE0801', dados: { v: 1 }, versao: 1, versao_base: null, atualizado_em: '2026-12-20T11:00:00.000Z' });
  ls.setItem('nave-nuvem-sinc', JSON.stringify({ registros: '2026-12-20T10:59:00.000Z', estado: null })); /* app antigo já sincronizado até ali */
  const A = abreAba(ls, B, rec); await espera(20);
  await A.sincronizar();                       /* 1ª busca: descobre que o banco tem controle de versão → vai reler tudo */
  Object.assign(B.registros.find(r => r.os === 'OSTE0800'), { dados: { pagamentos: ['entrada 100', 'saldo 200'] }, versao: 2, atualizado_em: '2026-12-20T12:00:00.000Z' }); /* outro aparelho */
  const pSync = A.sincronizar();               /* releitura começa (página 1 de 2 ainda não trouxe a OSTE0800) */
  A.salvarOS('OSTE0800', { pagamentos: ['entrada 100', 'troca de lente'] }, 'juliana');   /* cópia velha deste aparelho, sem o saldo */
  await pSync; await espera(400); await A.sincronizar(); await espera(100);
  const linha = B.registros.find(r => r.os === 'OSTE0800');
  ok(linha.dados.pagamentos.includes('saldo 200'), 'T11 OS editada em outro aparelho não foi sobrescrita durante a releitura (saldo preservado)');
  ok(A.recusados().some(x => x.conflito && x.item && x.item.k === 'OSTE0800'), 'T11 a edição velha virou aviso de conflito ("Tentar de novo")');
  ok(A._S.versoesProntas && !A._S.fila.some(x => x.t === 'os'), 'T11 releitura terminou e a fila não ficou presa');
  A.reenviarRecusados(); await espera(100);
  ok(B.registros.find(r => r.os === 'OSTE0800').dados.pagamentos.includes('troca de lente'), 'T11 "Tentar de novo" grava a edição por cima, de propósito (histórico guarda as duas)'); }

/* T12 — VEN-001: app fechado no meio da releitura → ao abrir de novo, a releitura recomeça (não fica "pela metade" para sempre) */
{ const ls = armazenamento(), B = banco(); B.v2 = true;
  ls.setItem('nave-nuvem-versoes', JSON.stringify({ __temVersao: true }));
  ls.setItem('nave-nuvem-sinc', JSON.stringify({ registros: '2026-12-20T10:00:00.000Z', estado: null }));
  B.registros.push({ os: 'OSTE0900', dados: { v: 1 }, versao: 1, versao_base: null, atualizado_em: '2026-12-19T11:00:00.000Z' });
  const A = abreAba(ls, B, []); await espera(20); await A.sincronizar(); await A.sincronizar();
  ok(A._S.versoesProntas && A._S.versoes['OSTE0900'] === 1, 'T12 releitura retomada: versões prontas e OS antiga conhecida'); }

/* T14 — VEN-001: aparelho novo (sem nada guardado) não espera a releitura para mandar uma venda nova */
{ const ls = armazenamento(), B = banco(); B.v2 = true;
  for (let i = 0; i < 700; i++) B.registros.push({ os: 'OSTG' + String(i).padStart(4, '0'), dados: { v: 1 }, versao: 1, versao_base: null, atualizado_em: new Date(Date.parse('2026-12-01T00:00:00Z') + i * 1000).toISOString() });
  const A = abreAba(ls, B, []); await espera(20); await A.sincronizar();
  A.salvarOS('OSTE0950', { total: 480.5 }, 'juliana'); await espera(30);
  ok(B.registros.some(r => r.os === 'OSTE0950'), 'T14 venda nova de aparelho novo vai na hora, sem esperar baixar todas as OS'); }

/* T15 — VEN-001: aparelho que estava sem internet durante a migração edita uma OS com a cópia velha; na volta, a 1ª gravação
   confere a versão (consulta vazia antes) e vira conflito em vez de sobrescrever a edição feita em outro aparelho depois da migração */
{ const ls = armazenamento(), B = banco(), rec = [];
  B.registros.push({ os: 'OSTE0990', dados: { pagamentos: ['entrada 100'] }, versao: 1, atualizado_em: '2026-12-20T10:00:00.000Z' });
  const A = abreAba(ls, B, rec); await espera(20); await A.sincronizar(); await A.sincronizar();
  ok(!A._S.temVersao && A._S.versoes['OSTE0990'] === 1, 'T15 antes da migração: banco antigo, aparelho já conhece a OS (v1)');
  B.v2 = true; B.registros.forEach(r => { r.versao_base = null; });                           /* migração aplicada */
  Object.assign(B.registros[0], { dados: { pagamentos: ['entrada 100', 'saldo 200'] }, versao: 2, atualizado_em: '2026-12-21T10:00:00.000Z' }); /* outro aparelho */
  A.salvarOS('OSTE0990', { pagamentos: ['entrada 100', 'troca'] }, 'juliana'); await espera(200); await A.sincronizar(); await espera(200);
  ok(B.registros[0].dados.pagamentos.includes('saldo 200'), 'T15 1ª gravação depois da migração não sobrescreveu a OS (saldo preservado)');
  ok(A.recusados().some(x => x.conflito && x.item && x.item.k === 'OSTE0990'), 'T15 virou aviso de conflito ("Tentar de novo")');
  const C = abreAba(armazenamento(), banco(), []); await espera(20); C.salvarOS('OSTE0991', { v: 1 }, 'juliana'); await espera(50);
  ok(!C._S.temVersao && !C.recusados().length, 'T15 banco antigo: a consulta recusada não atrapalha a gravação (segue como antes)'); }

/* T13 — consolidação: cada abertura do app registra a versão carregada (para conferir os aparelhos antes da migração) */
{ const ls = armazenamento(), B = banco();
  const A = abreAba(ls, B, [], '2026-12-21 99:99'); await espera(50); await A.sincronizar(); await espera(30);
  const e = (B.eventos || []).filter(x => x.acao === 'app_versao');
  ok(e.length === 1 && e[0].detalhes.versao === '2026-12-21 99:99' && e[0].detalhes.onde === 'app' && e[0].aparelho, 'T13 versão do app registrada uma vez, com o aparelho');
  const C = abreAba(armazenamento(), banco(), []); await espera(50);
  ok(!C._S.fila.some(x => x.k === 'app_versao'), 'T13 sem identificador de build, nada é registrado'); }

/* T16 — GES-003: aparelho novo recebe todas as OS em aberto (de qualquer idade) e as recentes, em páginas; as concluídas antigas ficam no banco */
{ const ls = armazenamento(), B = banco(), rec = []; B.v2 = true; B.colunas = true; const D = 864e5, hoje = Date.now(), iso = t => new Date(t).toISOString();
  for (let i = 0; i < 3000; i++) { const data = hoje - (3000 - i) * D / 8; B.registros.push({ os: 'OSV' + String(i).padStart(5, '0'), dados: { data, aberta: i % 5 === 0 }, versao: 1, versao_base: null, atualizado_em: iso(data) }); }
  const A = abreAba(ls, B, rec), quer = B.registros.filter(r => r.dados.aberta || r.dados.data >= A.corteOS()).map(r => r.os), velha = B.registros[0]; let leu = 0;
  /* no meio da carga, outro aparelho entrega uma OS antiga que este já recebeu como em aberto */
  B.aoLer = u => { if (/os_aberta/.test(u.search) && ++leu === 2) { velha.dados = { ...velha.dados, aberta: false, entregue: true }; velha.versao = 2; velha.atualizado_em = iso(hoje + 1000); } };
  await espera(20); await A.sincronizar(); for (let i = 0; i < 40 && (A._S.sinc.carga || A._S.sincP); i++) await espera(30);
  const os = rec.map(x => x.split('@')[0]); ok(new Set(os).size === quer.length && quer.every(o => os.includes(o)) && quer.length < 1500, `T16 recebeu as ${quer.length} em aberto ou recentes, de ${B.registros.length}`);
  await A.sincronizar(); ok(rec.filter(x => x.startsWith(velha.os + '@')).length === 2 && A._S.versoes[velha.os] === 2, 'T16 OS que mudou no meio da carga é recebida de novo (não fica como em aberto para sempre)');
  const b = B.registros[1]; b.versao = 2; b.atualizado_em = iso(hoje + 2000); await A.sincronizar(); ok(rec.some(x => x.startsWith(b.os + '@')), 'T16 depois da carga, mudança em OS antiga chega ao aparelho');
  const c = B.registros[2]; A.salvarOS(c.os, { edicao: 1 }, 'x'); await espera(60); ok(A.recusados().some(x => x.conflito) && !c.dados.edicao, 'T16 OS antiga que o aparelho não conhece nunca é gravada por cima em silêncio');
  A.reenviarRecusados(); await espera(60); const d = B.registros[3]; await A.trazerOS(d.os); ok(A._S.versoes[d.os] === 1 && rec.some(x => x.startsWith(d.os + '@')), 'T16 abrir uma OS antiga traz a OS e a versão'); d.dados = { ...d.dados }; A.salvarOS(d.os, { ...d.dados, edicao: 2 }, 'x'); await espera(60); ok(d.dados.edicao === 2 && d.versao === 2, 'T16 e ela pode ser editada sem conflito falso'); }

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTODOS OS TESTES OK'); process.exit(falhas ? 1 : 0);
