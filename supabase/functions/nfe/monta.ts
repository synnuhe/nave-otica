// Monta o JSON da NFC-e (formato da Focus NFe) a partir da OS da NAVE.
// Função pura (sem rede), testada à parte: supabase/functions/nfe/teste.mjs
// Problemas = impedem emitir. Avisos = emite, mas a gerência deve olhar.

/* auditoria 20/12/2026: arredonda centavos sem o erro binário (1,005 virava 1,00) */
const r2 = (v: any) => { const n = +v || 0; return Math.round((Math.abs(n) * 100 + 1e-7)) / 100 * Math.sign(n || 1) || 0; };
/* valor unitário com até 10 casas (vUnCom da NF-e): qtd × unitário precisa bater com o bruto (rejeição 629) */
const r10 = (v: any) => Math.round((+v || 0) * 1e10) / 1e10;
const so = (t: any) => String(t || "").replace(/\D/g, "");
const sem = (t: any) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function cpfValido(c: string) {
  c = so(c); if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (const n of [9, 10]) { let s = 0; for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); const d = (s * 10) % 11 % 10; if (d !== +c[n]) return false; }
  return true;
}
/* forma de pagamento: códigos da tabela da NF-e (01 dinheiro, 03 crédito, 04 débito, 05 crédito loja, 15 boleto, 17 PIX) */
export function codPag(meio: string, cfg: any) {
  const m = sem(meio);
  if (m.includes("pix")) return String(cfg.cod_pix || "17");
  if (m.includes("dinheiro") || m.includes("especie")) return "01";
  if (m.includes("debito")) return "04";
  if (m.includes("credito loja") || m.includes("crediario") || m.includes("fiado")) return "05";
  if (m.includes("credito") || m.includes("cartao")) return "03";
  if (m.includes("boleto")) return "15";
  if (m.includes("transfer") || m.includes("ted") || m.includes("doc")) return "18";
  return "99";
}
/* bandeiras do cartão (tabela da NF-e) */
const BAND: Record<string, string> = { visa: "01", mastercard: "02", master: "02", amex: "03", americanexpress: "03", sorocred: "04", dinersclub: "05", diners: "05", elo: "06", hipercard: "07", aura: "08", cabal: "09", alelo: "10", banescard: "11", calcard: "12", credz: "13", discover: "14", goodcard: "15", greencard: "16", hiper: "17", jcb: "18", mais: "19", maxvan: "20", policard: "21", redecompras: "22", sodexo: "23", valecard: "24", verocheque: "25", vr: "26", ticket: "27", outros: "99" };
/* NCM coerente com o tipo do item? (pega erro de cadastro do SS, ex.: armação com NCM de celular) */
export function ncmCoerente(tipo: string, ncm: string) {
  if (!/^\d{8}$/.test(ncm)) return false;
  if (tipo === "armacao") return /^9003/.test(ncm) || /^9004/.test(ncm);
  if (tipo === "lente") return /^9001/.test(ncm);
  if (tipo === "solar") return /^9004/.test(ncm);
  return true;
}
/* trava de produção (homologação fiscal, 22/12/2026): produção só vale com as DUAS chaves — ambiente "producao" na configuração
   E o segredo FISCAL_PRODUCAO_LIBERADA = "sim" no cofre daquele projeto. Só com a configuração, fica bloqueada: não cai calada em homologação. */
export function ambienteFiscal(ambienteCfg: any, liberada: any) {
  const pedeProducao = ambienteCfg === "producao", ok = pedeProducao && liberada === "sim";
  return { amb: ok ? "producao" : "homologacao", bloqueado: pedeProducao && !ok };
}
/* prazo de cancelamento da NFC-e no Paraná: 30 min da autorização da Sefaz (dhRecbto do protocolo).
   Sem essa data, conta da criação da nota, que é sempre anterior: nunca libera além do prazo. */
export function dentroDoPrazoCancelar(autorizadaEm: any, criadoEm: any, agora: Date) {
  const a = Date.parse(String(autorizadaEm || "")), t = isNaN(a) ? Date.parse(String(criadoEm || "")) : a;
  return !isNaN(t) && agora.getTime() - t <= 90 * 60e3;
}
/* FIS-057: a venda mudou depois da nota? Compara só itens e total (o pagamento pode mudar sem mexer na nota, ex.: saldo recebido depois).
   Só avisa; não decide o que fazer (isso depende da contadora). */
export function vendaMudou(payload: any, r: any, cfg: any) {
  const novo = montaNFCe(r, cfg, {}).payload; if (!payload?.items || !novo) return null;
  const linha = (x: any) => [x.descricao, +x.quantidade_comercial, r2(x.valor_bruto), r2(x.valor_desconto || 0)].join("|");
  const soma = (p: any) => r2(p.items.reduce((t: number, x: any) => t + r2(x.valor_bruto) - r2(x.valor_desconto || 0), 0));
  return payload.items.map(linha).join("\n") === novo.items.map(linha).join("\n") ? null : { nota: soma(payload), venda: soma(novo) };
}
function dataBR(d: Date) { // ISO com fuso de Brasília
  const t = new Date(d.getTime() - 3 * 3600e3).toISOString().slice(0, 19);
  return t + "-03:00";
}

export function montaNFCe(r: any, cfg: any, cat: Record<string, any>, op: { cpf?: string; agora?: Date } = {}) {
  const problemas: string[] = [], avisos: string[] = [];
  const f = r.fiscal;
  if (!f || !Array.isArray(f.itens) || !f.itens.length) {
    problemas.push("Esta venda foi feita antes de 18/12/2026 e não tem a lista de itens da nota: emitir pelo SS ou refazer os itens.");
    return { problemas, avisos, payload: null, total: r2(r.total), cpf: null };
  }
  if (f.alerta) problemas.push(f.alerta);
  if (r.canal === "atacado") problemas.push("Venda de atacado: precisa de NF-e (modelo 55) com os dados do cliente; NFC-e não pode ir para CNPJ.");
  if (r.semPag) problemas.push("Venda ainda sem pagamento registrado.");

  const ncmPad = cfg.ncm_padrao || {};
  const itens: any[] = [];
  for (const it of f.itens) {
    const c = it.ref ? cat[String(it.ref).toUpperCase()] : null;
    /* ajustes da gerência por código (nave_config fiscal.ajustes): corrigem o cadastro errado do SS sem mexer no SS */
    const aj = it.ref && cfg.ajustes ? cfg.ajustes[String(it.ref).toUpperCase()] : null;
    if (aj && aj.naoVende) problemas.push(`Item ${it.n} "${it.desc}": é material de loja (${aj.obs || "não é para venda"}). Tirar da venda.`);
    /* bolinha: o código do SS vai na nota, mas o NCM segue o que a gerência definiu (o cadastro do SS diverge em 7 das 8 cores: FIS-075) */
    let ncm = so((aj && aj.ncm) || it.ncm || (it.cad === "loja" && ncmPad.bolinha) || (c && c.ncm) || it.ncmSug || "");
    if (!ncm && c && /j[oó]ia|bijou|semijoia/i.test(String(c.grupo || "")) && ncmPad.bijuteria) ncm = so(ncmPad.bijuteria);
    const tipoF = (aj && aj.tipo) || it.tipo;
    if (!ncm && /contato/i.test(it.desc)) ncm = ncmPad.lente_contato || "";
    if (!ncm && it.tipo === "acessorio" && /estojo/i.test(it.desc)) ncm = ncmPad.estojo || "42029200";
    if (!ncm && it.tipo === "acessorio" && /flanela/i.test(it.desc)) ncm = ncmPad.flanela || "63071000";
    if (!ncm && it.cad === "loja" && ncmPad.bolinha) ncm = so(ncmPad.bolinha); /* armações da loja sem marca: NCM definido pela gerência */
    if (!ncm) problemas.push(`Item ${it.n} "${it.desc}": sem NCM (${it.cad === "loja" ? "armação da loja sem marca" : it.cad === "digitado" ? "digitado sem código do catálogo" : "código não achado no catálogo"}).`);
    else if (/^8517/.test(ncm) && (it.tipo === "armacao" || it.tipo === "solar")) { /* óculos eletrônico (Ray-Ban Meta): 8517.62.99, decisão do Synnuhê em 19/12/2026 */ }
    else if (!ncmCoerente(tipoF, ncm)) problemas.push(`Item ${it.n} "${it.desc}": NCM ${ncm} não combina com ${tipoF}. Corrigir o cadastro do produto.`);
    const contato = /^90013/.test(ncm);
    const orig = c && c.origem != null && /^[0-8]$/.test(String(c.origem)) ? String(c.origem) : "0";
    if (!(c && c.origem != null) && it.cad === "ss") avisos.push(`Item ${it.n}: origem do produto não informada no catálogo; usando 0 (nacional).`);
    if (it.vLiq <= 0) avisos.push(`Item ${it.n} "${it.desc}": sai com desconto total (2º par grátis). Conferir no teste se a Receita aceita.`);
    const q = +it.qtd || 1, vu = it.vUnit && Math.abs(r2(it.vUnit) * q - r2(it.vBruto)) <= 0.01 ? r2(it.vUnit) : r10(r2(it.vBruto) / q);
    const x: any = {
      numero_item: String(itens.length + 1),
      codigo_produto: String(it.ref || `NAVE-${r.os}-${it.n}`).slice(0, 60),
      descricao: String(it.desc || "Produto").slice(0, 120),
      cfop: cfg.cfop_dentro || "5102",
      codigo_ncm: ncm,
      unidade_comercial: it.un || "UN", quantidade_comercial: q, valor_unitario_comercial: vu,
      unidade_tributavel: it.un || "UN", quantidade_tributavel: q, valor_unitario_tributavel: vu,
      valor_bruto: r2(it.vBruto),
      icms_origem: orig,
      icms_situacao_tributaria: cfg.csosn || "102",
    };
    if (r2(it.vDesc) > 0) x.valor_desconto = r2(it.vDesc);
    if (contato && cfg.cest_lente_contato) x.cest = cfg.cest_lente_contato;
    itens.push(x);
  }
  const total = r2(itens.reduce((t, x) => t + x.valor_bruto - (x.valor_desconto || 0), 0));
  if (Math.abs(total - r2(f.total)) > 0.01) problemas.push(`Soma dos itens (${total.toFixed(2)}) diferente do total da venda (${r2(f.total).toFixed(2)}).`);

  // pagamentos: todos os da venda (sinal + restante). O que faltar receber vai como crédito loja.
  const pags = (r.pags || []).filter((p: any) => r2(p.valor) > 0);
  /* 19/12/2026 · forma de pagamento, tudo por configuração (nave_config fiscal), sem mexer no código:
     pag_modo "real" (padrão): crédito/débito/PIX/dinheiro de verdade · "outros": tudo como 99 com descrição (igual ao SS).
     pag_integracao "nao_integrado" (padrão, maquininha separada) · "integrado": se o Paraná passar a exigir a maquininha
     ligada ao sistema (como RS, MT, CE), manda tipo 1 com CNPJ da credenciadora, bandeira e código de autorização. */
  const modoOutros = cfg.pag_modo === "outros", integ = cfg.pag_integracao === "integrado", cred = cfg.credenciadora || {};
  const formas: any[] = pags.map((p: any, i: number) => {
    const c = codPag(p.meio, cfg);
    if (modoOutros && c !== "01") return { forma_pagamento: "99", descricao_pagamento: String(p.meio || "Outros").slice(0, 60), valor_pagamento: r2(p.valor) };
    const x: any = { forma_pagamento: c, valor_pagamento: r2(p.valor) };
    if (["03", "04", "17"].includes(c)) {
      x.tipo_integracao = integ ? "1" : "2";
      if (integ) {
        const cnpj = so(p.cnpjCred || (cred.porMeio && cred.porMeio[c]) || cred.cnpj), aut = String(p.aut || "").trim(), band = BAND[sem(p.band || "").replace(/[^a-z]/g, "")];
        if (cnpj) x.cnpj_credenciadora = cnpj; if (band && c !== "17") x.bandeira_operadora = band; if (aut) x.numero_autorizacao = aut.slice(0, 128);
        if (!cnpj || !aut) problemas.push(`Pagamento ${i + 1} (${p.meio}): falta ${!aut ? "o código de autorização do comprovante" : "o CNPJ da credenciadora da maquininha"} (integração com a maquininha ligada).`);
      }
    }
    return x; });
  const pago = r2(formas.reduce((t, x) => t + x.valor_pagamento, 0));
  if (pago < total - 0.01) { formas.push({ forma_pagamento: "05", valor_pagamento: r2(total - pago) }); avisos.push(`Faltam ${r2(total - pago).toFixed(2)} a receber: entra como crédito loja na nota.`); }
  if (pago > total + 0.01) { /* auditoria 20/12/2026: tira o excedente primeiro do dinheiro (troco), depois das últimas formas, sem deixar forma negativa */
    let sobra = r2(pago - total); avisos.push(`Recebido a mais (${sobra.toFixed(2)}): conferir troco.`);
    const ordem = formas.map((x, i) => i).sort((a, b) => (formas[a].forma_pagamento === "01" ? 0 : 1) - (formas[b].forma_pagamento === "01" ? 0 : 1) || b - a);
    for (const i of ordem) { if (sobra <= 0) break; const tira = Math.min(sobra, formas[i].valor_pagamento); formas[i].valor_pagamento = r2(formas[i].valor_pagamento - tira); sobra = r2(sobra - tira); }
    for (let i = formas.length - 1; i >= 0; i--) if (formas[i].valor_pagamento <= 0) formas.splice(i, 1);
  }
  if (!formas.length) problemas.push("Sem forma de pagamento.");

  // CPF: o que a funcionária digitou na hora da nota, ou o do cadastro da venda
  const cpf = so(op.cpf != null ? op.cpf : (r.cli && r.cli.cpf));
  const payload: any = {
    natureza_operacao: "Venda de mercadoria",
    data_emissao: dataBR(op.agora || new Date()),
    presenca_comprador: "1", modalidade_frete: "9", local_destino: "1",
    cnpj_emitente: cfg.cnpj,
    items: itens, formas_pagamento: formas,
    informacoes_adicionais_contribuinte: [cfg.texto_simples, `OS ${r.os}`].filter(Boolean).join(" "),
  };
  if (cpf) { if (cpfValido(cpf)) { payload.cpf_destinatario = cpf; if (r.cli?.nome && so(r.cli.cpf) === cpf) /* só com o CPF do cadastro: o digitado pode ser de outra pessoa */ payload.nome_destinatario = String(r.cli.nome).slice(0, 60); } else avisos.push("CPF do cliente inválido: a nota sai sem CPF."); }
  if (total >= 10000 && !payload.cpf_destinatario) problemas.push("Venda de R$ 10.000 ou mais: o CPF do cliente é obrigatório.");
  if (total >= 200000) problemas.push("Acima de R$ 200.000 só pode NF-e.");
  if (!cfg.cnpj) problemas.push("Falta o CNPJ da loja na configuração fiscal.");
  return { problemas, avisos, payload, total, cpf: payload.cpf_destinatario || null };
}
