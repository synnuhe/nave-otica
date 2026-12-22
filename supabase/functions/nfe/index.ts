// NAVE · Nota fiscal — Supabase Edge Function "nfe" · v2 (19/12/2026)
// Monta e envia a nota da Litz pela Focus NFe. Regras combinadas com a contadora (Eduarda/Webcont):
// nota na ENTREGA dos óculos com o valor total; NFC-e 5.102 no balcão (inclusive cliente de outro estado);
// Simples Nacional, CSOSN 102; uma nota ativa por OS (a referência da Focus é fixa por OS, então não duplica).
// O token da Focus fica só aqui (cofre do Supabase: FOCUS_TOKEN_HOMOLOGACAO / FOCUS_TOKEN_PRODUCAO).
// Ações: previa (não envia nada), status, emitir, consultar, cancelar (PIN da gerência, até 30 min da autorização),
// pendentes (fila: reenvia o que ficou sem resposta da Focus/Sefaz, sem duplicar).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { ambienteFiscal, dentroDoPrazoCancelar, montaNFCe } from "./monta.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-nave-sessao, x-nave-aparelho",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const BASE: Record<string, string> = { homologacao: "https://homologacao.focusnfe.com.br", producao: "https://api.focusnfe.com.br" };
const EM_ANDAMENTO = ["enviando", "erro_envio", "processando_autorizacao"];
const tag = (xml: string, t: string) => { const m = new RegExp("<" + t + "[^>]*>([^<]*)</" + t + ">").exec(xml); return m ? m[1] : null; };
const bloco = (xml: string, t: string) => { const m = new RegExp("<" + t + "[\\s>][\\s\\S]*?</" + t + ">").exec(xml); return m ? m[0] : ""; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "metodo" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!, anon = Deno.env.get("SUPABASE_ANON_KEY")!, srv = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const sb = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") || "", ...Object.fromEntries(["x-nave-sessao", "x-nave-aparelho"].map((k) => [k, req.headers.get(k) || ""]).filter((x) => x[1])) } } });
  const { data: ok, error: e1 } = await sb.rpc("tem_acesso");
  if (e1 || ok !== true) return json({ erro: "sem_acesso" }, 401);
  /* fase 3 (21/12/2026): os eventos gravados por esta função levam a sessão da pessoa, para a auditoria saber quem foi validado */
  const adm = createClient(url, srv, { global: { headers: Object.fromEntries(["x-nave-sessao", "x-nave-aparelho"].map((k) => [k, req.headers.get(k) || ""]).filter((x) => x[1])) } });

  let b: any;
  try { b = await req.json(); } catch { return json({ erro: "corpo" }, 400); }
  const acao = String(b.acao || "");
  /* fase 3: quem emite/cancela vem da sessão do servidor quando existe; o nome mandado pelo aparelho fica só como reserva (banco antigo / sem sessão) */
  const { data: quemSessao, error: eq } = await sb.rpc("sessao_quem");
  const quem = String((!eq && quemSessao) || b.quem || "").slice(0, 40);

  const { data: cfgRow } = await adm.from("nave_config").select("valor").eq("chave", "fiscal").maybeSingle();
  const cfg: any = cfgRow?.valor || {};
  const { amb, bloqueado } = ambienteFiscal(cfg.ambiente, Deno.env.get("FISCAL_PRODUCAO_LIBERADA"));
  if (bloqueado) return json({ erro: "producao_bloqueada", msg: "Produção fiscal bloqueada neste ambiente: só homologação." }, 423);
  const token = Deno.env.get(amb === "producao" ? "FOCUS_TOKEN_PRODUCAO" : "FOCUS_TOKEN_HOMOLOGACAO");

  const focus = async (metodo: string, caminho: string, corpo?: unknown) => {
    try {
      const r = await fetch(BASE[amb] + caminho, {
        method: metodo, signal: AbortSignal.timeout(30000),
        headers: { Authorization: "Basic " + btoa(token + ":"), "Content-Type": "application/json" },
        body: corpo ? JSON.stringify(corpo) : undefined,
      });
      let j: any = null; try { j = await r.json(); } catch { j = null; }
      return { http: r.status, j };
    } catch (e) { return { http: 0, j: { mensagem: "Sem resposta da Focus/Sefaz (" + String((e as Error)?.name || e) + ")" } }; }
  };
  /* dados que o cupom impresso precisa e que só estão no XML autorizado (nome da empresa, endereço, protocolo) */
  const dadosDanfe = async (j: any) => {
    if (!j?.caminho_xml_nota_fiscal) return null;
    try {
      const r = await fetch(BASE[amb] + j.caminho_xml_nota_fiscal, { signal: AbortSignal.timeout(20000), headers: { Authorization: "Basic " + btoa(token + ":") } });
      if (!r.ok) return null;
      const x = await r.text(), em = bloco(x, "emit"), en = bloco(em, "enderEmit");
      return { emit_nome: tag(em, "xNome"), emit_fant: tag(em, "xFant"), emit_ie: tag(em, "IE"),
        emit_end: [tag(en, "xLgr"), tag(en, "nro"), tag(en, "xCpl")].filter(Boolean).join(", "), emit_bairro: tag(en, "xBairro"), emit_mun: tag(en, "xMun"), emit_uf: tag(en, "UF"),
        dh_emi: tag(x, "dhEmi"), n_prot: tag(bloco(x, "infProt"), "nProt"), dh_recbto: tag(bloco(x, "infProt"), "dhRecbto"), tp_emis: tag(x, "tpEmis"),
        url_chave: tag(x, "urlChave"), qr: tag(x, "qrCode"), emit_fone: tag(en, "fone"),
        inf_cpl: tag(bloco(x, "infAdic"), "infCpl"), v_tot_trib: tag(bloco(x, "ICMSTot"), "vTotTrib") };
    } catch { return null; }
  };
  const salvaResposta = async (ref: string, os: string, j: any, extra: Record<string, unknown> = {}) => {
    const st = String(j?.status || "erro");
    if (st === "autorizado" && !j.danfe) { const d = await dadosDanfe(j); if (d) j = { ...j, danfe: d }; }
    const { data: row } = await adm.from("notas_fiscais").update({
      status: st, resposta: j, mensagem: j?.mensagem_sefaz || j?.mensagem || null,
      numero: j?.numero ? +j.numero : null, serie: j?.serie ? +j.serie : null, chave: j?.chave_nfe || null,
      atualizado_em: new Date().toISOString(), ...extra,
    }).eq("ref", ref).select("*").maybeSingle();
    await adm.from("eventos").insert({ acao: "nota_" + st, os, quem: quem || null, detalhes: { ref, ambiente: amb, mensagem: j?.mensagem_sefaz || j?.mensagem || null } });
    return row;
  };
  /* pergunta à Focus como está a nota; se a Focus nunca recebeu (404), devolve null */
  const consultaFocus = async (ref: string) => { const r = await focus("GET", `/v2/nfce/${encodeURIComponent(ref)}?completa=0`); return r.http === 200 && r.j?.status ? r.j : r.http === 404 ? null : undefined; };
  const envia = async (nota: any) => {
    /* antes de reenviar, confere se a Focus já tem (evita nota em dobro quando a resposta se perdeu) */
    if (nota.status !== "enviando" || nota.tentativa) { const ja = await consultaFocus(nota.ref); if (ja && ja.status !== "erro_autorizacao") return await salvaResposta(nota.ref, nota.os, ja); }
    await adm.from("notas_fiscais").update({ tentativa: (nota.tentativa || 0) + 1 }).eq("ref", nota.ref);
    const r = await focus("POST", `/v2/nfce?ref=${encodeURIComponent(nota.ref)}`, nota.payload);
    if (r.j && r.j.status) return await salvaResposta(nota.ref, nota.os, r.j);
    /* auditoria 20/12/2026: a Focus recusou o envio sem dizer a situação (ex.: referência já recebida por outro envio
       simultâneo, ou resposta perdida). Antes de marcar "erro", pergunta a situação real: a nota pode já estar
       autorizada ou em processamento, e marcar "erro" faria a tela mostrar falha de uma nota válida. */
    if (r.http !== 0) { const ja = await consultaFocus(nota.ref); if (ja && ja.status) return await salvaResposta(nota.ref, nota.os, ja); }
    /* sem resposta ou erro da Focus: fica na fila (erro_envio) e o sistema tenta de novo sozinho */
    const transit = r.http === 0 || r.http >= 500 || r.http === 429;
    const { data: row } = await adm.from("notas_fiscais").update({ status: transit ? "erro_envio" : "erro", resposta: r.j, mensagem: r.j?.mensagem || r.j?.codigo || `HTTP ${r.http}`, atualizado_em: new Date().toISOString() }).eq("ref", nota.ref).select("*").maybeSingle();
    return row;
  };

  // ---------- fila: reenvia as notas que ficaram sem resposta (internet, Focus ou Sefaz fora) ----------
  if (acao === "pendentes") {
    if (!token) return json({ ok: true, processadas: 0, motivo: "sem_token" });
    const { data: L } = await adm.from("notas_fiscais").select("*").in("status", EM_ANDAMENTO).eq("ambiente", amb)
      .lt("atualizado_em", new Date(Date.now() - 60000).toISOString()).order("criado_em").limit(10);
    const res: any[] = [];
    for (const n of L || []) { const row = await envia({ ...n, tentativa: (n.tentativa || 0) + 1 }); res.push({ os: n.os, status: row?.status }); }
    return json({ ok: true, processadas: res.length, res });
  }

  const os = String(b.os || "").trim();
  if (!/^[A-Z0-9-]{3,40}$/i.test(os)) return json({ erro: "os" }, 400);
  const base = `LITZ-${os}-venda${amb === "homologacao" ? "-h" : ""}`;
  const { data: notasOS } = await adm.from("notas_fiscais").select("*").eq("os", os).eq("tipo", "venda").eq("ambiente", amb).order("criado_em", { ascending: false });
  const ativa = (notasOS || []).find((n: any) => !["cancelado", "erro_definitivo"].includes(n.status)) || null;
  const ultima = (notasOS || [])[0] || null;

  if (acao === "status") return json({ ambiente: amb, ativo: !!cfg.ativo, nota: ativa || ultima || null });

  // ---------- monta a nota com os dados da OS no banco (nunca com dados vindos do aparelho) ----------
  const { data: reg } = await adm.from("registros").select("dados").eq("os", os).maybeSingle();
  if (!reg?.dados) return json({ erro: "os_nao_encontrada", msg: "Esta OS ainda não chegou ao banco. Confira a internet do aparelho e tente de novo." }, 404);
  const refs = [...new Set(((reg.dados.fiscal?.itens) || []).map((x: any) => x.ref).filter(Boolean))];
  const { data: prods } = refs.length
    ? await adm.from("ss_produtos").select("ref,grupo,dados").in("ref", refs as string[])
    : { data: [] as any[] };
  const cat: Record<string, any> = {};
  for (const p of prods || []) cat[String(p.ref).toUpperCase()] = { grupo: p.grupo, ncm: p.dados?.ncm || null, origem: p.dados?.fiscal?.origem ?? null };
  const cfgNota = b.pix_chave ? { ...cfg, cod_pix: "20" } : cfg; /* PIX pela chave/CNPJ (venda online) = código 20 */
  const m = montaNFCe(reg.dados, cfgNota, cat, { cpf: b.cpf, agora: new Date() });
  const d = reg.dados, entregue = !!(d.entregue || d.etapa === 4 || !(d.fichas || []).length);
  if (!entregue) m.avisos.push("A OS ainda não está marcada como entregue. A contadora orientou emitir na entrega dos óculos.");

  if (acao === "previa") return json({ ok: m.problemas.length === 0, ambiente: amb, ativo: !!cfg.ativo, problemas: m.problemas, avisos: m.avisos, payload: m.payload, nota: ativa });

  if (acao === "consultar") {
    if (!ativa) return json({ status: "sem_nota" });
    if (!token) return json({ status: ativa.status, nota: ativa });
    const j = await consultaFocus(ativa.ref);
    if (j) { const row = await salvaResposta(ativa.ref, os, j); return json({ status: row?.status, nota: row }); }
    return json({ status: ativa.status, nota: ativa });
  }

  if (acao === "emitir") {
    if (!cfg.ativo) return json({ erro: "desligado", msg: "A emissão ainda não foi ligada pela gerência." }, 409);
    if (!token) return json({ erro: "sem_token", msg: "Falta o token da Focus no cofre do Supabase." }, 503);
    if (ativa && ["autorizado", "processando_autorizacao"].includes(ativa.status)) return json({ status: ativa.status, ja_existia: true, nota: ativa });
    if (ativa && ["enviando", "erro_envio"].includes(ativa.status)) { const row = await envia(ativa); return json({ status: row?.status, nota: row }, row?.status === "autorizado" ? 200 : 202); }
    if (m.problemas.length) return json({ erro: "problemas", problemas: m.problemas, avisos: m.avisos }, 422);
    let nota: any;
    if (ativa) { /* recusada pela Sefaz: corrige o conteúdo e reenvia com a mesma referência */
      const { data } = await adm.from("notas_fiscais").update({ payload: m.payload, valor: m.total, cpf_cnpj: m.cpf || null, status: "enviando", quem, atualizado_em: new Date().toISOString() }).eq("ref", ativa.ref).select("*").maybeSingle();
      nota = data;
    } else { /* nota nova; depois de um cancelamento a referência ganha um número (-r1, -r2…) */
      const ref = (notasOS || []).length ? `${base}-r${(notasOS || []).length}` : base;
      const { data, error } = await adm.from("notas_fiscais").insert({ ref, os, tipo: "venda", modelo: "nfce", ambiente: amb, status: "enviando", valor: m.total, cpf_cnpj: m.cpf || null, payload: m.payload, quem }).select("*").maybeSingle();
      if (error) return json({ erro: "ja_em_andamento", msg: "Já tem um cupom sendo emitido para esta OS." }, 409);
      nota = data;
    }
    const row = await envia(nota);
    return json({ status: row?.status, nota: row, avisos: m.avisos }, row?.status === "autorizado" ? 200 : row?.status === "erro_envio" ? 202 : 422);
  }

  if (acao === "cancelar") {
    const nota = ativa;
    if (!nota || nota.status !== "autorizado") return json({ erro: "nada_para_cancelar", msg: "Não tem cupom autorizado nesta OS." }, 400);
    const motivo = String(b.motivo || "").trim();
    if (motivo.length < 15) return json({ erro: "motivo", msg: "O motivo precisa ter pelo menos 15 letras." }, 400);
    const { data: pinOk } = await adm.rpc("_ger_pin_ok", { p_por: String(b.por || ""), p_pin: String(b.pin || "") });
    if (pinOk !== true) return json({ erro: "pin", msg: "PIN da gerência não confere." }, 403);
    /* 22/12/2026: no Paraná a NFC-e só pode ser cancelada em até 30 min da AUTORIZAÇÃO (RICMS/PR, Decreto 10.858/2018), não 24 h da criação */
    if (!dentroDoPrazoCancelar(nota.resposta?.danfe?.dh_recbto, nota.criado_em, new Date()))
      return json({ erro: "prazo", msg: "Passou de 30 minutos da autorização: o cupom não pode mais ser cancelado. Falar com a contadora para regularizar." }, 409);
    if (!token) return json({ erro: "sem_token" }, 503);
    const r = await focus("DELETE", `/v2/nfce/${encodeURIComponent(nota.ref)}`, { justificativa: motivo.slice(0, 255) });
    if (r.j?.status === "cancelado") {
      const row = await salvaResposta(nota.ref, os, { ...nota.resposta, ...r.j, danfe: nota.resposta?.danfe }, { cancelada_em: new Date().toISOString(), cancel_motivo: motivo, cancel_por: String(b.por || "") });
      return json({ status: "cancelado", nota: row });
    }
    return json({ status: nota.status, http: r.http, msg: r.j?.mensagem_sefaz || r.j?.mensagem || "A Sefaz não aceitou o cancelamento.", resposta: r.j }, 422);
  }

  return json({ erro: "acao" }, 400);
});
