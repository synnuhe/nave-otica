/* Homologação fiscal 22/12/2026 — testa a função "nfe" INTEIRA (index.ts) com banco e Focus de mentira, sem rede.
   Rodar: node --experimental-strip-types testes/nfe-funcao.test.mjs · Dados fictícios. */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const raiz = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'supabase/functions/nfe');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nfe-'));
let src = fs.readFileSync(path.join(raiz, 'index.ts'), 'utf8').replace(/import \{ createClient \}[^\n]+/, 'const createClient = (globalThis as any).__createClient;');
fs.writeFileSync(path.join(tmp, 'index.ts'), src); fs.copyFileSync(path.join(raiz, 'monta.ts'), path.join(tmp, 'monta.ts'));
fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');

let falhas = 0; const ok = (c, m) => { if (!c) falhas++; console.log((c ? 'ok   ' : 'FALHOU: ') + m); };
const espera = ms => new Promise(r => setTimeout(r, ms));
let DB, ENV, F, handler;
/* ---- banco de mentira: só o que a função usa, com as duas travas únicas da tabela notas_fiscais ---- */
const VIVA = s => !['cancelado', 'erro_definitivo'].includes(s);
function tabela(t, via) { const c = []; let op = 'select', val = null, lim = null;
  const roda = async () => { await espera(1); const T = DB[t] = DB[t] || [];
    if (op === 'insert') { const n = { id: T.length + 1, criado_em: new Date().toISOString(), atualizado_em: new Date().toISOString(), tentativa: 0, ...val, ...(t === 'eventos' ? { _via: via } : {}) }; if (t === 'eventos' && via === 'a' && DB.recusaEvento) return { data: null, error: { code: '42501' } };
      if (t === 'notas_fiscais' && T.some(x => x.ref === n.ref || (x.os === n.os && x.ambiente === n.ambiente && VIVA(x.status) && VIVA(n.status)))) return { data: null, error: { code: '23505' } };
      T.push(n); return { data: [structuredClone(n)], error: null }; }
    let L = T.filter(x => c.every(f => f(x)));
    if (op === 'update') L.forEach(x => Object.assign(x, structuredClone(val)));
    if (lim) L = L.slice(0, lim); return { data: structuredClone(L), error: null }; };
  const q = { select: () => q, insert: v => { op = 'insert'; val = v; return q; }, update: v => { op = 'update'; val = v; return q; },
    eq: (k, v) => (c.push(x => x[k] === v), q), in: (k, v) => (c.push(x => v.includes(x[k])), q), lt: (k, v) => (c.push(x => x[k] < v), q), gt: (k, v) => (c.push(x => x[k] > v), q), gte: (k, v) => (c.push(x => x[k] >= v), q), order: () => q, limit: n => (lim = n, q),
    maybeSingle: async () => { const r = await roda(); return { data: r.data ? r.data[0] || null : null, error: r.error }; }, then: (a, b) => roda().then(a, b) };
  return q; }
globalThis.__createClient = (_u, chave) => ({ from: t => tabela(t, chave), rpc: async (n, p) => ({ data: n === 'eh_gerencia' ? !!DB.gerencia : n === 'tem_acesso' ? DB.acesso !== false : n === 'sessao_quem' ? 'juliana' : n === '_ger_pin_ok' ? p.p_pin === '0000' : null, error: null }) });
globalThis.Deno = { serve: h => { handler = h; }, env: { get: k => ENV[k] } };
/* ---- Focus de mentira: guarda as notas por referência, como a de verdade ---- */
const XML = '<nfeProc><NFe><infNFe><ide><dhEmi>2026-12-22T10:00:00-03:00</dhEmi><tpEmis>1</tpEmis><tpAmb>2</tpAmb></ide><emit><xNome>LOJA TESTE</xNome></emit></infNFe><infNFeSupl><qrCode><![CDATA[http://exemplo.invalid/qrcode?p=CHAVE|3|2]]></qrCode><urlChave>http://exemplo.invalid</urlChave></infNFeSupl></NFe><protNFe><infProt><dhRecbto>DHREC</dhRecbto><nProt>141</nProt></infProt></protNFe></nfeProc>';
const R = (s, j) => ({ status: s, ok: s < 300, json: async () => structuredClone(j), text: async () => String(j) });
const timeout = () => { const e = new Error('timeout'); e.name = 'TimeoutError'; return e; };
globalThis.fetch = async (u, o = {}) => { const m = o.method || 'GET', url = new URL(u); F.chamadas.push(m + ' ' + url.host + url.pathname); await espera(3);
  if (F.fora) throw timeout();
  if (url.pathname.endsWith('.xml')) { if (F.semXml) return R(500, ''); return R(200, url.pathname.includes('canc') ? '<procEventoNFe>cancelado</procEventoNFe>' : XML.replace('DHREC', new Date().toISOString())); }
  const ref = m === 'POST' ? url.searchParams.get('ref') : decodeURIComponent(url.pathname.split('/').pop());
  if (m === 'POST') { const j = F.notas[ref]; if (j && j.status !== 'erro_autorizacao') return R(422, { codigo: 'already_processed', mensagem: 'ref já usada' });
    F.emitidas++; const p = JSON.parse(o.body); const rej = p.items[0].codigo_ncm === '90039999';
    F.notas[ref] = rej ? { ref, status: 'erro_autorizacao', status_sefaz: '778', mensagem_sefaz: 'NCM inexistente' } : { ref, status: 'autorizado', numero: String(++F.num), serie: '3', chave_nfe: 'NFe' + F.num, mensagem_sefaz: 'Autorizado', caminho_xml_nota_fiscal: '/x.xml', qrcode_url: 'http://q' };
    if (F.perdeResposta) { F.perdeResposta = false; throw timeout(); } return R(201, F.notas[ref]); }
  const j = F.notas[ref]; if (F.atrasada && j && m === 'GET') { F.atrasada = false; await espera(60); return R(200, { ref, status: 'processando_autorizacao' }); } if (!j) return R(404, { codigo: 'nao_encontrado' });
  if (m === 'DELETE') { if (F.recusaCanc) return R(422, { status: 'erro_cancelamento', mensagem_sefaz: 'Fora do prazo' }); Object.assign(j, { status: 'cancelado', caminho_xml_cancelamento: '/canc.xml' }); if (F.perdeResposta) { F.perdeResposta = false; throw timeout(); } return R(200, { status: 'cancelado', caminho_xml_cancelamento: '/canc.xml' }); }
  return R(200, j); };
await import(pathToFileURL(path.join(tmp, 'index.ts')).href);
const venda = (n, ncm = '90031100') => ({ os: n, dados: { os: n, total: 100, entregue: true, fichas: [], pags: [{ meio: 'Dinheiro', valor: 100 }], fiscal: { v: 1, total: 100, itens: [{ n: 1, tipo: 'armacao', desc: 'Teste', qtd: 1, vUnit: 100, vBruto: 100, vDesc: 0, vLiq: 100, cad: 'loja', ncm }] } } });
const zera = (cfg = {}) => { DB = { registros: [venda('OSTESTE1')], ss_produtos: [], notas_fiscais: [], eventos: [], nave_config: [{ chave: 'fiscal', valor: { cnpj: '00000000000191', ativo: true, ambiente: 'homologacao', ...cfg } }] };
  ENV = { SUPABASE_URL: 'http://b.invalid', SUPABASE_ANON_KEY: 'a', SUPABASE_SERVICE_ROLE_KEY: 's', FOCUS_TOKEN_HOMOLOGACAO: 'token-de-mentira', FOCUS_TOKEN_PRODUCAO: 'outro-de-mentira' }; F = { notas: {}, num: 0, emitidas: 0, chamadas: [] }; };
const ch = async (acao, x = {}) => { const r = await handler(new Request('http://f.invalid', { method: 'POST', headers: { Authorization: 'x' }, body: JSON.stringify({ acao, os: 'OSTESTE1', ...x }) })); return { http: r.status, ...(await r.json()) }; };
const N = () => DB.notas_fiscais, velha = () => { N().forEach(n => { n.atualizado_em = new Date(Date.now() - 120000).toISOString(); }); };
const CANC = { motivo: 'teste automatico de cancelamento', por: 'pai', pin: '0000' };

zera(); { const j = await ch('emitir'); ok(j.status === 'autorizado', 'emite e autoriza');
  ok(N()[0].resposta.danfe.qr === 'http://exemplo.invalid/qrcode?p=CHAVE|3|2', 'QR Code do XML (CDATA) é lido: ' + N()[0].resposta.danfe.qr);
  ok(/<protNFe>/.test(N()[0].resposta.xml || ''), 'XML autorizado com protocolo fica guardado no banco');
  ok(!j.nota.resposta.xml, 'o XML não vai junto na resposta para o aparelho');
  const x = await ch('xml'); ok(/<protNFe>/.test(x.xml || ''), 'ação "xml" devolve o XML guardado'); }
zera(); { F.semXml = true; await ch('emitir'); F.semXml = false; await ch('consultar'); ok(N()[0].resposta.danfe && N()[0].resposta.xml, 'XML que falhou na hora é recuperado na consulta'); 
  F.semXml = true; await ch('consultar'); ok(N()[0].resposta.danfe && N()[0].resposta.xml, 'consulta posterior nunca apaga o XML já guardado'); }
zera(); { const L = await Promise.all([1, 2, 3, 4, 5].map(() => ch('emitir'))); ok(F.emitidas === 1 && N().length === 1, `5 aparelhos juntos: 1 emissão (${F.emitidas}), 1 registro (${N().length})`); ok(!L.some(j => j.http >= 500), 'nenhum erro interno nas simultâneas'); }
zera(); { await ch('emitir'); N()[0].status = 'erro_envio'; F.atrasada = true; const lenta = ch('emitir'); await espera(20); await ch('consultar'); const j = await lenta; ok(N()[0].status === 'autorizado' && j.status === 'autorizado', 'resposta atrasada "processando" não apaga a autorização já gravada (' + N()[0].status + ')'); }
zera(); { F.perdeResposta = true; const j = await ch('emitir'); ok(j.status === 'erro_envio' || j.status === 'autorizado', 'resposta perdida: fica na fila, sem dizer que falhou (' + j.status + ')'); velha(); await ch('pendentes'); ok(F.emitidas === 1 && N()[0].status === 'autorizado', 'resposta perdida é recuperada pela consulta, sem 2ª emissão'); }
zera(); { F.fora = true; const j = await ch('emitir'); ok(j.status === 'erro_envio', 'Focus fora do ar: fila'); F.chamadas = []; velha(); await ch('pendentes');
  ok(!F.chamadas.some(c => c.startsWith('POST')), 'sem conseguir consultar, NÃO reenvia: ' + F.chamadas.join(', ')); F.fora = false; velha(); await ch('pendentes'); ok(F.emitidas === 1 && N()[0].status === 'autorizado', 'Focus voltou: emite uma vez só'); }
zera(); { DB.registros = [venda('OSTESTE1', '90039999')]; const j = await ch('emitir'); ok(j.status === 'erro_autorizacao' && N()[0].status === 'erro_autorizacao', 'rejeição fica registrada'); DB.registros = [venda('OSTESTE1')]; const k = await ch('emitir'); ok(k.status === 'autorizado' && N().length === 1, 'corrigida e reenviada na mesma referência'); }
zera(); { await ch('emitir'); let j = await ch('cancelar', { ...CANC, pin: '9999' }); ok(j.http === 403, 'cancelar com PIN errado é negado'); j = await ch('cancelar', { ...CANC, motivo: 'curto' }); ok(j.http === 400, 'motivo curto é negado');
  j = await ch('cancelar', CANC); ok(j.status === 'cancelado' && N()[0].cancelada_em && N()[0].cancel_por === 'pai', 'cancela e registra quem e quando'); ok(/procEventoNFe/.test(N()[0].resposta.xml_cancelamento || '') && /<protNFe>/.test(N()[0].resposta.xml || ''), 'guarda o XML do cancelamento e o da nota');
  j = await ch('emitir'); ok(j.status === 'autorizado' && N()[1].ref.endsWith('-r1'), 'depois de cancelar, nova nota com outra referência'); }
zera(); { await ch('emitir'); F.perdeResposta = true; const j = await ch('cancelar', CANC); ok(j.status === 'cancelado' && N()[0].status === 'cancelado' && N()[0].cancelada_em && N()[0].cancel_motivo, 'cancelamento com resposta perdida: consulta e registra a situação real (' + j.status + ')'); }
zera(); { await ch('emitir'); N()[0].resposta.danfe.dh_recbto = new Date(Date.now() - 31 * 60e3).toISOString(); F.chamadas = []; const j = await ch('cancelar', CANC); ok(j.erro === 'prazo' && !F.chamadas.length, 'depois de 30 min não cancela nem chama a Focus'); }
zera(); { await ch('emitir'); F.recusaCanc = true; const j = await ch('cancelar', CANC); ok(j.http === 422 && N()[0].status === 'autorizado', 'cancelamento recusado pela Sefaz: a nota continua autorizada'); }
zera({ ambiente: 'producao' }); { const j = await ch('emitir'); ok(j.http === 423 && !F.chamadas.length, 'configuração em produção sem a 2ª chave: bloqueada, nada sai'); }
zera(); { DB.acesso = false; const j = await ch('emitir'); ok(j.http === 401 && !F.chamadas.length, 'sem acesso à loja: negado'); DB.acesso = true; await ch('emitir'); ok(F.chamadas.every(c => c.includes('homologacao.focusnfe.com.br')), 'só fala com o endereço de homologação'); }
/* 22/12/2026, tarde: pendências FIS-034, FIS-056, FIS-057, FIS-059 */
zera(); { await ch('emitir'); ok(DB.eventos.length === 1 && DB.eventos[0]._via === 'a', 'evento gravado com a sessão da pessoa (o banco consegue marcar como verificado)'); }
zera(); { DB.recusaEvento = true; await ch('emitir'); ok(DB.eventos.length === 1 && DB.eventos[0]._via === 's', 'se a sessão não puder gravar o evento, ele não se perde'); }
zera(); { await ch('emitir'); let j = await ch('status'); ok(!j.venda_mudou, 'venda igual à nota: sem aviso'); DB.registros[0].dados.fiscal.itens[0].vBruto = DB.registros[0].dados.fiscal.itens[0].vLiq = 120; DB.registros[0].dados.fiscal.total = DB.registros[0].dados.total = 120;
  j = await ch('status'); ok(j.venda_mudou && j.venda_mudou.nota === 100 && j.venda_mudou.venda === 120, 'venda alterada depois da nota: avisa ' + JSON.stringify(j.venda_mudou));
  await ch('cancelar', CANC); j = await ch('status'); ok(!j.venda_mudou, 'nota cancelada: sem aviso de diferença'); }
zera(); { await ch('emitir'); DB.registros[0].dados.pags = [{ meio: 'Pix', valor: 100 }]; const j = await ch('status'); ok(!j.venda_mudou, 'só o pagamento mudou: não acusa os itens'); }
zera(); { DB.registros[0].dados.cli = { nome: 'PESSOA A', cpf: '52998224725' }; await ch('emitir', { cpf: '11144477735' }); ok(N()[0].payload.cpf_destinatario === '11144477735' && !N()[0].payload.nome_destinatario, 'CPF digitado diferente do cadastro: não leva o nome de outra pessoa'); }
zera(); { DB.registros[0].dados.cli = { nome: 'PESSOA A', cpf: '529.982.247-25' }; await ch('emitir', { cpf: '52998224725' }); ok(N()[0].payload.nome_destinatario === 'PESSOA A', 'CPF do cadastro: leva o nome'); }
zera(); { await ch('emitir'); const mes = new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 7); let j = await ch('xml_mes', { mes }); ok(j.http === 403, 'XML do mês: funcionária não baixa'); DB.gerencia = true; j = await ch('xml_mes', { mes: '2026-13' }); ok(j.http === 400, 'XML do mês: mês inválido é recusado');
  await ch('cancelar', CANC); j = await ch('xml_mes', { mes }); ok(j.notas?.length === 1 && /<protNFe>/.test(j.notas[0].xml) && /procEvento/.test(j.notas[0].xml_cancelamento) && !j.proximo && !j.faltando.length, 'XML do mês: traz a nota e o cancelamento'); 
  j = await ch('xml_mes', { mes: '2020-01' }); ok(j.notas.length === 0, 'XML do mês: mês sem nota vem vazio'); }
{ let ruim = 0, erro5 = 0; for (let atraso = 0; atraso <= 24; atraso += 1) { zera(); DB.registros = [venda('OSTESTE1', '90039999')]; await ch('emitir'); DB.registros = [venda('OSTESTE1')]; let enviado; const f0 = globalThis.fetch;
    globalThis.fetch = (u, o = {}) => { if (o.method === 'POST' && !enviado) enviado = JSON.parse(o.body); return f0(u, o); };
    const L = await Promise.all([ch('emitir', { cpf: '52998224725' }), espera(atraso).then(() => ch('emitir', { cpf: '11144477735' }))]); globalThis.fetch = f0;
    if (N()[0].payload.cpf_destinatario !== enviado.cpf_destinatario || N()[0].status !== 'autorizado') ruim++; if (L.some(j => j.http >= 500)) erro5++; }
  ok(!ruim, `recusada e reenviada por 2 aparelhos: o guardado é o que foi enviado (${ruim} de 25 diferentes)`); ok(!erro5, 'sem erro interno no reenvio simultâneo'); }
fs.rmSync(tmp, { recursive: true });
console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTODOS OS TESTES OK'); process.exit(falhas ? 1 : 0);
