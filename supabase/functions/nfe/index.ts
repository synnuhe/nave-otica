// NAVE · Nota fiscal — Supabase Edge Function "nfe" · v1 (19/12/2026)
// Monta e envia a nota da Litz pela Focus NFe. Regras combinadas com a contadora (Eduarda/Webcont):
// nota na ENTREGA dos óculos com o valor total; NFC-e 5.102 no balcão (inclusive cliente de outro estado);
// Simples Nacional, CSOSN 102; uma nota por OS (a referência da Focus é fixa por OS, então não duplica).
// O token da Focus fica só aqui (cofre do Supabase: FOCUS_TOKEN_HOMOLOGACAO / FOCUS_TOKEN_PRODUCAO).
// Ações: previa (não envia nada), emitir, consultar, cancelar (PIN da gerência, até 24 h).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { montaNFCe } from "./monta.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const BASE: Record<string, string> = { homologacao: "https://homologacao.focusnfe.com.br", producao: "https://api.focusnfe.com.br" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "metodo" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!, anon = Deno.env.get("SUPABASE_ANON_KEY")!, srv = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const sb = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
  const { data: ok, error: e1 } = await sb.rpc("tem_acesso");
  if (e1 || ok !== true) return json({ erro: "sem_acesso" }, 401);
  const adm = createClient(url, srv);

  let b: any;
  try { b = await req.json(); } catch { return json({ erro: "corpo" }, 400); }
  const acao = String(b.acao || ""), os = String(b.os || "").trim(), quem = String(b.quem || "").slice(0, 40);
  if (!/^[A-Z0-9-]{3,40}$/i.test(os)) return json({ erro: "os" }, 400);

  const { data: cfgRow } = await adm.from("nave_config").select("valor").eq("chave", "fiscal").maybeSingle();
  const cfg: any = cfgRow?.valor || {};
  const amb = cfg.ambiente === "producao" ? "producao" : "homologacao";
  const ref = `LITZ-${os}-venda${amb === "homologacao" ? "-h" : ""}`;
  const token = Deno.env.get(amb === "producao" ? "FOCUS_TOKEN_PRODUCAO" : "FOCUS_TOKEN_HOMOLOGACAO");
  const focus = async (metodo: string, caminho: string, corpo?: unknown) => {
    const r = await fetch(BASE[amb] + caminho, {
      method: metodo,
      headers: { Authorization: "Basic " + btoa(token + ":"), "Content-Type": "application/json" },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    let j: any = null; try { j = await r.json(); } catch { j = null; }
    return { http: r.status, j };
  };
  const salvaResposta = async (j: any, extra: Record<string, unknown> = {}) => {
    const st = String(j?.status || "erro");
    await adm.from("notas_fiscais").update({
      status: st, resposta: j, mensagem: j?.mensagem_sefaz || j?.mensagem || null,
      numero: j?.numero ? +j.numero : null, serie: j?.serie ? +j.serie : null, chave: j?.chave_nfe || null,
      atualizado_em: new Date().toISOString(), ...extra,
    }).eq("ref", ref);
    await adm.from("eventos").insert({ acao: "nota_" + st, os, quem: quem || null, detalhes: { ref, ambiente: amb, mensagem: j?.mensagem_sefaz || j?.mensagem || null } });
    return st;
  };

  // ---------- prévia: monta a nota e lista o que falta, sem enviar nada ----------
  const { data: reg } = await adm.from("registros").select("dados").eq("os", os).maybeSingle();
  if (!reg?.dados) return json({ erro: "os_nao_encontrada" }, 404);
  const refs = [...new Set(((reg.dados.fiscal?.itens) || []).map((x: any) => x.ref).filter(Boolean))];
  const { data: prods } = refs.length
    ? await adm.from("ss_produtos").select("ref,grupo,dados").in("ref", refs as string[])
    : { data: [] as any[] };
  const cat: Record<string, any> = {};
  for (const p of prods || []) cat[String(p.ref).toUpperCase()] = { grupo: p.grupo, ncm: p.dados?.ncm || null, origem: p.dados?.fiscal?.origem ?? null };
  const m = montaNFCe(reg.dados, cfg, cat, { cpf: b.cpf, agora: new Date() });

  if (acao === "previa") return json({ ok: m.problemas.length === 0, ambiente: amb, ativo: !!cfg.ativo, ref, problemas: m.problemas, avisos: m.avisos, payload: m.payload });

  const { data: nota } = await adm.from("notas_fiscais").select("*").eq("ref", ref).maybeSingle();

  if (acao === "consultar") {
    if (!nota) return json({ status: "sem_nota" });
    if (!token) return json({ status: nota.status, nota });
    const r = await focus("GET", `/v2/nfce/${encodeURIComponent(ref)}?completa=0`);
    if (r.http === 200 && r.j) { const st = await salvaResposta(r.j); return json({ status: st, resposta: r.j }); }
    return json({ status: nota.status, http: r.http, resposta: r.j });
  }

  if (acao === "emitir") {
    if (!cfg.ativo) return json({ erro: "desligado", msg: "A emissão ainda não foi ligada pela gerência." }, 409);
    if (!token) return json({ erro: "sem_token", msg: "Falta o token da Focus no cofre do Supabase." }, 503);
    if (m.problemas.length) return json({ erro: "problemas", problemas: m.problemas }, 422);
    if (nota && ["autorizado", "processando_autorizacao"].includes(nota.status))
      return json({ status: nota.status, ja_existia: true, nota }); // não duplica
    if (nota) await adm.from("notas_fiscais").update({ payload: m.payload, status: "enviando", quem, atualizado_em: new Date().toISOString() }).eq("ref", ref);
    else {
      const { error } = await adm.from("notas_fiscais").insert({ ref, os, tipo: "venda", modelo: "nfce", ambiente: amb, status: "enviando", valor: m.total, cpf_cnpj: m.cpf || null, payload: m.payload, quem });
      if (error) return json({ erro: "ja_em_andamento", msg: "Já tem uma nota sendo emitida para esta OS." }, 409);
    }
    const r = await focus("POST", `/v2/nfce?ref=${encodeURIComponent(ref)}`, m.payload);
    if (r.j && r.j.status) { const st = await salvaResposta(r.j); return json({ status: st, resposta: r.j }, st === "autorizado" ? 200 : 422); }
    await adm.from("notas_fiscais").update({ status: "erro", resposta: r.j, mensagem: r.j?.mensagem || `HTTP ${r.http}`, atualizado_em: new Date().toISOString() }).eq("ref", ref);
    return json({ status: "erro", http: r.http, resposta: r.j }, 502);
  }

  if (acao === "cancelar") {
    if (!nota || nota.status !== "autorizado") return json({ erro: "nada_para_cancelar" }, 400);
    const motivo = String(b.motivo || "").trim();
    if (motivo.length < 15) return json({ erro: "motivo", msg: "O motivo precisa ter pelo menos 15 letras." }, 400);
    const { data: pinOk } = await adm.rpc("_ger_pin_ok", { p_por: String(b.por || ""), p_pin: String(b.pin || "") });
    if (pinOk !== true) return json({ erro: "pin" }, 403);
    if (Date.now() - new Date(nota.criado_em).getTime() > 24 * 3600e3)
      return json({ erro: "prazo", msg: "Passou de 24 h: a NFC-e não pode mais ser cancelada. Fazer a regularização (NPF 147/2022 / NPF DRE 38/2022) com a contadora." }, 409);
    if (!token) return json({ erro: "sem_token" }, 503);
    const r = await focus("DELETE", `/v2/nfce/${encodeURIComponent(ref)}`, { justificativa: motivo.slice(0, 255) });
    if (r.j?.status === "cancelado") {
      await salvaResposta({ ...nota.resposta, ...r.j }, { cancelada_em: new Date().toISOString(), cancel_motivo: motivo, cancel_por: String(b.por || "") });
      return json({ status: "cancelado", resposta: r.j });
    }
    return json({ status: nota.status, http: r.http, resposta: r.j }, 422);
  }

  return json({ erro: "acao" }, 400);
});
