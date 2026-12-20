// NAVE · IA das meninas — Supabase Edge Function "ia-voz"
// Ouvido e voz da IA pelo ElevenLabs. A chave (ELEVENLABS_API_KEY) fica só aqui, no cofre do Supabase.
//  acao "token": devolve um passe de uso único para o app ouvir ao vivo (Scribe realtime) — o texto aparece enquanto a pessoa fala.
//  acao "falar": transforma um trecho da resposta em voz (mp3), rápido (modelo flash), voz brasileira.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-nave-sessao, x-nave-aparelho",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const VOZ_PADRAO = "GDzHdQOi6jjf8zaXhCYD"; // Raquel — brasileira, conversa
const VOZ_RESERVA = "EXAVITQu4vr4xnSDxMaL"; // voz pronta do ElevenLabs (fala português no modelo flash)
const QUEM = new Set(["juliana", "glaucia", "sandi", "nicole", "gabriele", "pai", "mae"]);

/* Fase 2 da auditoria (21/12/2026): "quem" vem do aparelho. Com a sessão do servidor (PIN conferido no banco), tem de bater;
   sem sessão, ninguém fala como gerência. Banco ainda sem a migração (função sessao_quem não existe): segue como antes. */
async function confereQuem(sb: any, quem: string): Promise<string | null> {
  const { data, error } = await sb.rpc("sessao_quem");
  const ger = quem === "pai" || quem === "mae";
  if (error) return error.code === "PGRST202" || !ger ? null : "gerencia_sem_sessao";
  if (data) return data === quem ? null : "quem_nao_confere";
  return ger ? "gerencia_sem_sessao" : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "metodo" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!, anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const sb = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") || "", ...Object.fromEntries(["x-nave-sessao", "x-nave-aparelho"].map((k) => [k, req.headers.get(k) || ""]).filter((x) => x[1])) } } });
  const { data: ok, error: e1 } = await sb.rpc("tem_acesso");
  if (e1 || ok !== true) return json({ erro: "sem_acesso" }, 401);
  const chave = Deno.env.get("ELEVENLABS_API_KEY");
  if (!chave) return json({ erro: "sem_chave" }, 503);

  let b: any;
  try { b = await req.json(); } catch { return json({ erro: "corpo" }, 400); }
  const quem = String(b.quem || "");
  if (!QUEM.has(quem)) return json({ erro: "quem" }, 400);
  { const neg = await confereQuem(sb, quem); if (neg) return json({ erro: neg }, 403); }
  const { data: cfg } = await sb.from("nave_config").select("valor").eq("chave", "ia").maybeSingle();
  const c = (cfg?.valor ?? {}) as any;
  if (!c.ligada && quem !== "pai" && quem !== "mae") return json({ erro: "desligada" }, 403);

  if (b.acao === "diag") { console.log("voz_diag", quem, JSON.stringify(b.d ?? {}).slice(0, 1500)); return json({ ok: true }); }

  if (b.acao === "token") {
    const r = await fetch("https://api.elevenlabs.io/v1/single-use-token/realtime_scribe?max_session_duration_seconds=900", {
      method: "POST", headers: { "xi-api-key": chave },
    });
    if (!r.ok) { const t = (await r.text()).slice(0, 300); console.error("token", r.status, t); return json({ erro: "api", status: r.status, msg: t }, 502); }
    const d = await r.json();
    return json({ token: d.token });
  }

  if (b.acao === "falar") {
    const texto = String(b.texto || "").trim().slice(0, 1200);
    if (!texto) return json({ erro: "vazio" }, 400);
    const falar = (voz: string) => fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voz}/stream?output_format=mp3_22050_32`, {
      method: "POST",
      headers: { "xi-api-key": chave, "content-type": "application/json", accept: "audio/mpeg" },
      body: JSON.stringify({ text: texto, model_id: c.voz_modelo || "eleven_flash_v2_5", language_code: "pt",
        voice_settings: { stability: 0.5, similarity_boost: 0.75, speed: 1.08 } }),
    });
    let r = await falar(c.voz_id || VOZ_PADRAO);
    if (!r.ok && r.status !== 429 && r.status !== 401) r = await falar(VOZ_RESERVA);
    if (!r.ok) { const t = (await r.text()).slice(0, 300); console.error("falar", r.status, t); return json({ erro: "api", status: r.status, msg: t }, 502); }
    return new Response(r.body, { headers: { ...CORS, "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  }
  return json({ erro: "acao" }, 400);
});
