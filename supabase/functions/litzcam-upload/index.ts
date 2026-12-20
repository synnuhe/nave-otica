// 20/12/2026: recebe do PC da loja os PDFs dos relatórios das câmeras (o mesmo que vai para o Telegram)
// e guarda na pasta Litz Cam da Gestão. Autenticação: cabeçalho x-litz-chave; o banco guarda só o sha256 dela (tabela litzcam_cfg).
// Uso: POST ?tipo=dia|semana|mes&ref=AAAA-MM-DD&nome=arquivo.pdf  corpo = bytes do PDF
import { encodeBase64 } from "jsr:@std/encoding@1/base64";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function igual(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const r = (s: number, o: unknown) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return r(405, { erro: "use POST" });
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(req.headers.get("x-litz-chave") || ""));
  const hx = [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, "0")).join("");
  const cf = await fetch(URL_ + "/rest/v1/litzcam_cfg?select=hash&id=eq.1", { headers: { apikey: SR, authorization: "Bearer " + SR } }).then((x) => x.json()).catch(() => []);
  if (!igual(hx, (cf[0] && cf[0].hash) || "")) { await new Promise((x) => setTimeout(x, 800)); return r(401, { erro: "chave" }); }
  const u = new URL(req.url);
  const tipo = u.searchParams.get("tipo") || "";
  const ref = u.searchParams.get("ref") || "";
  const nome = (u.searchParams.get("nome") || "relatorio.pdf").slice(0, 200);
  if (!["dia", "semana", "mes"].includes(tipo) || !/^\d{4}-\d{2}-\d{2}$/.test(ref)) return r(400, { erro: "tipo/ref" });
  const b = new Uint8Array(await req.arrayBuffer());
  if (b.length < 100 || b.length > 15_000_000) return r(400, { erro: "tamanho" });
  if (String.fromCharCode(...b.slice(0, 5)) !== "%PDF-") return r(400, { erro: "não é PDF" });
  // dia de referência: semana = domingo daquela semana; mês = dia 1º
  const d = new Date(ref + "T12:00:00Z");
  if (tipo === "semana") d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7));
  if (tipo === "mes") d.setUTCDate(1);
  const linha = { tipo, ref: d.toISOString().slice(0, 10), nome, pdf_b64: encodeBase64(b), bytes: b.length, origem: "pc", por: "pc", atualizado_em: new Date().toISOString() };
  const res = await fetch(URL_ + "/rest/v1/litzcam?on_conflict=tipo,ref,nome", {
    method: "POST",
    headers: { apikey: SR, authorization: "Bearer " + SR, "content-type": "application/json", prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(linha),
  });
  if (!res.ok) return r(500, { erro: "banco", det: (await res.text()).slice(0, 300) });
  return r(200, { ok: true, tipo, ref: linha.ref, nome, bytes: b.length });
});
