// NAVE · leitura da receita por IA — Supabase Edge Function "ia-receita" · v1 (14/12/2026)
// O app manda a foto da receita (JPEG em base64); aqui a IA lê e devolve só o JSON com os valores.
// A chave (ANTHROPIC_API_KEY) fica só no cofre do Supabase. Precisa estar logado na NAVE (tem_acesso).
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-nave-sessao, x-nave-aparelho",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const MODELOS = ["claude-sonnet-5-5", "claude-haiku-5-5"];
const TEMPORARIO = new Set([408, 409, 429, 500, 502, 503, 504, 529]);
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

const PROMPT_RX = `Você lê receitas de óculos brasileiras (de oftalmologista ou optometrista) a partir de uma foto.
Extraia os valores e responda SOMENTE com JSON, sem texto fora dele, neste formato:
{"legivel":true,"nome":"nome completo do paciente ou null","OD":{"esf":-1.5,"cil":-0.5,"eixo":180},"OE":{"esf":-1.25,"cil":null,"eixo":null},"adicao":2.0,"dnp":{"OD":31.5,"OE":32},"aviso":"texto curto ou vazio"}
Regras:
- OD = olho direito, OE = olho esquerdo (também aparece como D/E, RE/LE, Direito/Esquerdo).
- Use números com ponto decimal e o sinal como está escrito (esférico pode ser + ou −; "plano", "pl" ou "0" = 0).
- Se a receita tiver "longe" e "perto" separados e nenhuma adição escrita, use longe para esf/cil/eixo e a diferença entre perto e longe do esférico como adicao.
- Se não houver cilíndrico, use null em cil e eixo. Se não houver adição, use null.
- dnp só se estiver escrita na receita; senão null.
- NÃO invente: se um valor não estiver legível, use null e explique em "aviso". Se a foto não for uma receita, "legivel":false.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "metodo" }, 405);
  const auth = req.headers.get("Authorization") || "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth, ...Object.fromEntries(["x-nave-sessao", "x-nave-aparelho"].map((k) => [k, req.headers.get(k) || ""]).filter((x) => x[1])) } } });
  const { data: ok, error: e1 } = await sb.rpc("tem_acesso");
  if (e1 || ok !== true) return json({ erro: "sem_acesso" }, 401);
  const chave = Deno.env.get("ANTHROPIC_API_KEY");
  if (!chave) return json({ erro: "sem_chave" }, 503);

  let b: any;
  try { b = await req.json(); } catch { return json({ erro: "corpo" }, 400); }
  const img = String(b.imagem || "").replace(/^data:[^,]*,/, "");
  const tipo = /^image\/(png|webp|gif)$/.test(String(b.tipo || "")) ? String(b.tipo) : "image/jpeg";
  if (img.length < 1000) return json({ erro: "sem_foto" }, 400);
  if (img.length > 7_000_000) return json({ erro: "grande" }, 413);

  const corpo = (modelo: string) => ({
    model: modelo, max_tokens: 800,
    messages: [{ role: "user", content: [
      { type: "image", source: { type: "base64", media_type: tipo, data: img } },
      { type: "text", text: PROMPT_RX },
    ] }],
  });
  let ultimo = "";
  for (const modelo of MODELOS) {
    for (let t = 0; t < 3; t++) {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": chave, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify(corpo(modelo)),
      });
      if (r.ok) {
        const d = await r.json();
        const txt = (d.content || []).filter((x: any) => x.type === "text").map((x: any) => x.text).join("");
        const m = txt.match(/\{[\s\S]*\}/);
        if (!m) return json({ legivel: false, aviso: "a IA não devolveu os valores" });
        try { return json(JSON.parse(m[0])); } catch { return json({ legivel: false, aviso: "resposta da IA incompleta" }); }
      }
      ultimo = `${r.status} ${(await r.text()).slice(0, 300)}`;
      console.error("ia-receita", modelo, ultimo);
      if (!TEMPORARIO.has(r.status)) break;
      await espera(800 * (t + 1));
    }
  }
  return json({ erro: "ia", msg: ultimo }, 502);
});
