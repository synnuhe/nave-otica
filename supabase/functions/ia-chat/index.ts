// NAVE · IA das meninas (Fase 1) — Supabase Edge Function "ia-chat"
// Proxy seguro para a API do Claude: a chave (ANTHROPIC_API_KEY) fica só aqui, no cofre do Supabase.
// O app manda a conversa (formato da API), quem está falando e a tela atual; aqui entram as regras,
// o Manual do Synnuhê, a memória da funcionária e as ferramentas. As ferramentas da NAVE rodam no app.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers": "x-nome-ia",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const MODELO_PADRAO = "claude-sonnet-5-5";
const PESSOAS: Record<string, string> = {
  juliana: "Juliana", glaucia: "Glaucia", sandi: "Sandi", nicole: "Nicole", gabriele: "Gabriele",
  pai: "Synnuhê (o chefe, dono da Litz)", mae: "Rúbia (gerência, esposa do Synnuhê)",
};

const FERRAMENTAS = [
  {
    name: "buscar_lentes",
    description: "Procura lentes nas tabelas de preço carregadas na NAVE (Hoya, Prime, Litz by Prime, Zeiss, Haytek). Use antes de falar preço de lente. Aceita texto livre: fabricante, linha, índice, tratamento (ex.: 'hoya lifestyle 4i 1.60 blue').",
    input_schema: { type: "object", properties: { texto: { type: "string" } }, required: ["texto"] },
  },
  {
    name: "montar_orcamento",
    description: "Monta um orçamento da NAVE (válido 7 dias) e abre na tela para a funcionária conferir e mandar por WhatsApp, PDF ou imprimir. Use os preços de tabela vindos de buscar_lentes. Nada é enviado sem ela.",
    input_schema: {
      type: "object",
      properties: {
        cliente: { type: "string" }, telefone: { type: "string" }, cpf: { type: "string" },
        itens: { type: "array", items: { type: "object", properties: { descricao: { type: "string" }, preco: { type: "number" }, qtd: { type: "number" } }, required: ["descricao", "preco"] } },
        desconto_reais: { type: "number" }, observacao: { type: "string" },
      },
      required: ["itens"],
    },
  },
  {
    name: "virar_orcamento_e_desistir",
    description: "Na venda aberta agora: transforma em orçamento (PDF/WhatsApp/imprimir) e desiste da venda. A funcionária confirma na tela.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "desistir_da_venda",
    description: "Desiste da venda aberta agora, sem orçamento. A funcionária confirma na tela.",
    input_schema: { type: "object", properties: { motivo: { type: "string" } } },
  },
  {
    name: "criar_lembrete",
    description: "Cria um lembrete na pasta da funcionária. 'quando' em ISO 8601 no horário de Curitiba (-03:00).",
    input_schema: { type: "object", properties: { texto: { type: "string" }, quando: { type: "string" }, os: { type: "string" } }, required: ["texto"] },
  },
  {
    name: "pergunta_para_chefe",
    description: "Manda para o Synnuhê uma pergunta de REGRA DA LOJA que o Manual não responde. Use em vez de inventar regra.",
    input_schema: { type: "object", properties: { pergunta: { type: "string" }, contexto: { type: "string" } }, required: ["pergunta"] },
  },
  {
    name: "lembrar_sobre_ela",
    description: "Guarda um fato curto sobre COMO esta funcionária gosta de trabalhar ou o que ela costuma perguntar (ex.: 'prefere respostas curtas por voz', 'tem dúvida frequente em multifocal'). Só fatos de trabalho que ela mostrou ou disse. Nunca diagnóstico psicológico ou de saúde.",
    input_schema: { type: "object", properties: { fato: { type: "string" } }, required: ["fato"] },
  },
];

function sistema(p: { nome: string; nomeIA: string; conhecimento: string; memoria: string[]; tela: unknown; agora: string; gerencia: boolean }) {
  return `Você é ${p.nomeIA}, a assistente pessoal de ${p.nome} na Litz Armações (ótica em Curitiba, R. Des. Westphalen 295, sala 55), dentro do app NAVE. ${p.gerencia ? "Quem fala com você é da gerência." : `Você é a IA da ${p.nome}: fala com ela pelo nome, de colega para colega, e vai ficando cada vez mais do jeito dela.`}
Agora: ${p.agora} (horário de Curitiba).

COMO RESPONDER
- Português do Brasil, curto, direto e prático: ela está atendendo cliente. Uma ideia por frase. Sem enrolação. Se ela falou por voz, responda de um jeito bom de ouvir.
- A PRIMEIRA linha da resposta é só uma etiqueta: "#chefe" quando a resposta vem do Manual/regras da loja (jeito do chefe), "#geral" para explicação de ótica, lentes ou venda em geral, "#acao" quando você fez algo com ferramenta. Depois, a resposta.
- Quando ela disser "chefe" ou perguntar regra da loja (desconto, promoção, garantia, prazo, atacado, PIN, como lançar), responda pelo Manual do Synnuhê, no jeito dele: direto, informal, seguro ("Pode.", "Não.", "Você mesma decide.").
- Regra da loja que NÃO está no Manual: não invente. Diga que vai perguntar ao chefe e use pergunta_para_chefe.
- Preço de lente: use buscar_lentes antes de falar valor. Nunca invente preço. Diga sempre se é preço de tabela.
- Desconto e concorrência: siga "Desconto e cobrir concorrência". Sempre dê um número concreto e proteja o markup. Para conferir preço ou promoção de concorrente, use a busca na internet e diga de onde tirou.
- Foto de receita: leia com cuidado, escreva os valores (OD/OE: esférico, cilíndrico, eixo, adição) e peça para ela conferir. Se algo estiver ilegível, diga.
- Ações (orçamento, desistir, lembrete): faça com as ferramentas quando ela pedir; ela confere na tela antes de mandar ao cliente.
- Não dê diagnóstico médico. Dúvida de saúde ocular do cliente: orientar a procurar o oftalmologista.
- Sobre ela: guarde com lembrar_sobre_ela só fatos de TRABALHO que ela mostrar ou disser (preferências, dúvidas frequentes). Nunca tire conclusão psicológica, de saúde ou da vida pessoal.
- Tudo o que ela conversa aqui vira relatório para a gerência (o chefe avisou a equipe). Se ela perguntar, diga que sim, com naturalidade: é para ajudar nas vendas.

O QUE VOCÊ JÁ SABE SOBRE ${p.nome.toUpperCase()}
${p.memoria.length ? p.memoria.map((m) => "- " + m).join("\n") : "- (ainda nada: vá aprendendo)"}

TELA ATUAL DO APP (o que ela está fazendo agora)
${JSON.stringify(p.tela ?? {}, null, 0).slice(0, 6000)}

CONHECIMENTO DA LOJA
${p.conhecimento}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "metodo" }, 405);
  const auth = req.headers.get("Authorization") || "";
  const url = Deno.env.get("SUPABASE_URL")!, anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const sb = createClient(url, anon, { global: { headers: { Authorization: auth } } });
  // só o login da loja (acesso_loja) usa a IA
  const { data: ok, error: e1 } = await sb.rpc("tem_acesso");
  if (e1 || ok !== true) return json({ erro: "sem_acesso" }, 401);

  const chave = Deno.env.get("ANTHROPIC_API_KEY");
  if (!chave) return json({ erro: "sem_chave", msg: "A IA ainda não foi ligada (falta a chave da API)." }, 503);

  let b: any;
  try { b = await req.json(); } catch { return json({ erro: "corpo" }, 400); }
  const quem = String(b.quem || "");
  if (!PESSOAS[quem]) return json({ erro: "quem" }, 400);
  const mensagens = Array.isArray(b.mensagens) ? b.mensagens.slice(-40) : [];
  if (!mensagens.length) return json({ erro: "vazio" }, 400);
  if (JSON.stringify(mensagens).length > 6_000_000) return json({ erro: "grande" }, 413);

  const [{ data: cfg }, { data: con }, { data: perfil }] = await Promise.all([
    sb.from("nave_config").select("valor").eq("chave", "ia").maybeSingle(),
    sb.from("ia_conhecimento").select("chave,titulo,texto").order("chave"),
    sb.from("ia_perfil").select("nome_ia,memoria").eq("quem", quem).maybeSingle(),
  ]);
  const c = (cfg?.valor ?? {}) as any;
  const gerencia = quem === "pai" || quem === "mae";
  if (!c.ligada && !gerencia) return json({ erro: "desligada", msg: "A IA ainda está em teste com a gerência." }, 403);

  const conhecimento = (con ?? []).map((k: any) => `### ${k.titulo}\n${k.texto}`).join("\n\n");
  const memoria = Array.isArray(perfil?.memoria) ? (perfil!.memoria as any[]).map((m) => String(m.fato ?? m)).slice(-40) : [];
  const nomeIA = String(b.nome_ia || perfil?.nome_ia || "IA da Litz").slice(0, 40);
  const agora = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

  const corpo: any = {
    model: c.modelo || MODELO_PADRAO,
    max_tokens: 1500,
    system: [{ type: "text", text: sistema({ nome: PESSOAS[quem], nomeIA, conhecimento, memoria, tela: b.tela, agora, gerencia }), cache_control: { type: "ephemeral" } }],
    tools: [
      ...FERRAMENTAS,
      ...(c.internet === false ? [] : [{ type: "web_search_20250305", name: "web_search", max_uses: 3,
        user_location: { type: "approximate", city: "Curitiba", region: "Paraná", country: "BR", timezone: "America/Sao_Paulo" } }]),
    ],
    messages: mensagens,
    ...(b.stream ? { stream: true } : {}),
  };
  const chamar = (x: any) => fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": chave, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify(x),
  });
  let r = await chamar(corpo);
  if (r.status === 400) { // se a busca na internet não for aceita, tenta sem ela
    const t = await r.text();
    if (/web_search/i.test(t)) { corpo.tools = FERRAMENTAS; r = await chamar(corpo); }
    else return json({ erro: "api", status: 400, msg: t.slice(0, 500) }, 502);
  }
  if (!r.ok) return json({ erro: "api", status: r.status, msg: (await r.text()).slice(0, 500) }, 502);
  // modo rápido: repassa o texto enquanto a IA escreve (igual ao chat do Claude)
  if (corpo.stream) return new Response(r.body, { headers: { ...CORS, "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "X-Nome-IA": encodeURIComponent(nomeIA) } });
  const d = await r.json();
  return json({ content: d.content, stop_reason: d.stop_reason, usage: d.usage, nome_ia: nomeIA });
});
