// NAVE · Gestão da IA — Supabase Edge Function "ia-gestao" · v1 (13/12/2026)
// Para o Synnuhê e a Rubia: lê as conversas das meninas com a IA num dia e devolve
// o resumo, as principais dúvidas, o que travou no app e sugestões do que ensinar à IA.
// A chave da API (ANTHROPIC_API_KEY) fica só aqui, no cofre do Supabase.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-nave-sessao, x-nave-aparelho",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const NOMES: Record<string, string> = {
  juliana: "Juliana", glaucia: "Gláucia", sandi: "Sandy", nicole: "Nycole", gabriele: "Gabriele", pai: "Synnuhê", mae: "Rubia",
};
const MODELO = "claude-sonnet-5-5";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "metodo" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!, anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const sb = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") || "", ...Object.fromEntries(["x-nave-sessao", "x-nave-aparelho"].map((k) => [k, req.headers.get(k) || ""]).filter((x) => x[1])) } } });
  const { data: ok, error: e1 } = await sb.rpc("tem_acesso");
  if (e1 || ok !== true) return json({ erro: "sem_acesso" }, 401);
  const chave = Deno.env.get("ANTHROPIC_API_KEY");
  if (!chave) return json({ erro: "sem_chave" }, 503);

  let b: any;
  try { b = await req.json(); } catch { return json({ erro: "corpo" }, 400); }
  if (b.pede !== "pai" && b.pede !== "mae") return json({ erro: "so_gerencia" }, 403);
  /* Fase 2 (21/12/2026): "pede" vinha do aparelho; agora o servidor confere a sessão de gerência (banco antigo: segue como antes) */
  { const { data: g, error: eg } = await sb.rpc("eh_gerencia"); if (eg ? eg.code !== "PGRST202" : g !== true) return json({ erro: "so_gerencia" }, 403); }
  if (b.acao !== "resumo") return json({ erro: "acao" }, 400);
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(String(b.dia)) ? String(b.dia) : new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const quem = b.quem && NOMES[b.quem] ? String(b.quem) : null;

  const ini = new Date(dia + "T00:00:00-03:00"), fim = new Date(ini.getTime() + 864e5);
  let q = sb.from("ia_conversas").select("quem,papel,texto,tipo,modo,contexto,em")
    .gte("em", ini.toISOString()).lt("em", fim.toISOString()).order("em").limit(1500);
  if (quem) q = q.eq("quem", quem);
  const [{ data: conv }, { data: man }] = await Promise.all([
    q, sb.from("ia_conhecimento").select("titulo,texto").order("chave"),
  ]);
  const L = conv ?? [];
  if (!L.filter((x: any) => x.papel === "user").length) {
    return json({ vazio: true, resumo: "Nenhuma conversa com a IA neste dia." });
  }
  const hora = (t: string) => new Date(t).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  const linhas = L.map((x: any) => {
    const tela = x.contexto?.tela ? ` [tela: ${x.contexto.tela}${x.contexto.venda?.os ? ", OS " + x.contexto.venda.os : ""}]` : "";
    const quemFala = x.papel === "user" ? `${NOMES[x.quem] || x.quem} (${x.tipo || "texto"})${tela}` : x.papel === "acao" ? "AÇÃO DA IA" : "IA";
    return `${hora(x.em)} ${quemFala}: ${String(x.texto).replace(/\s+/g, " ").slice(0, 700)}`;
  }).join("\n").slice(-120000);
  const manual = (man ?? []).map((k: any) => `### ${k.titulo}\n${k.texto}`).join("\n\n").slice(0, 30000);

  const sistema = `Você ajuda o Synnuhê (dono da ótica Litz Armações, Curitiba) a gerir a equipe. Recebe as conversas das funcionárias com a IA do app NAVE num dia.
Responda SÓ com um JSON válido, sem nada antes ou depois, neste formato:
{"resumo":"2 a 4 frases: como foi o dia de uso da IA, quem usou mais, o tom geral",
 "principais_duvidas":[{"tema":"assunto curto","quem":["nomes"],"vezes":1,"exemplo":"pergunta real, curta"}],
 "dificuldades_no_app":["onde travaram no app NAVE, se houve"],
 "atencao":["onde a IA não soube, respondeu vago, ou algo que o chefe precisa ver (ex.: desconto alto, cliente insatisfeito)"],
 "sugestoes_para_ensinar":[{"quem":"id da funcionária ou null para todas","assunto":"quando perguntarem sobre...","resposta_sugerida":"rascunho do que a IA deveria responder, no jeito do chefe, baseado no Manual; se o Manual não cobre, escreva (o chefe define)"}]}
Regras: português do Brasil; seja concreto, com exemplos reais das conversas; ordene as dúvidas da mais frequente para a menos; nada de julgamento pessoal ou psicológico sobre as funcionárias, só trabalho. Ids: juliana, glaucia, sandi (Sandy), nicole (Nycole), gabriele.

MANUAL ATUAL (para basear as sugestões)
${manual}`;

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": chave, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODELO, max_tokens: 3000, system: sistema,
      messages: [{ role: "user", content: `Dia ${dia}${quem ? ", só " + NOMES[quem] : ", equipe toda"}.\n\nCONVERSAS:\n${linhas}` }] }),
  });
  if (!r.ok) { const t = (await r.text()).slice(0, 500); console.error("ia_gestao_falha", r.status, t); return json({ erro: "api", status: r.status, msg: t }, 502); }
  const d = await r.json();
  const txt = (d.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("");
  const m = txt.match(/\{[\s\S]*\}/);
  try { return json(JSON.parse(m ? m[0] : txt)); }
  catch { return json({ resumo: txt.slice(0, 3000) }); }
});

