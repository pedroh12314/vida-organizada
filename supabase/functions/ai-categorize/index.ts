// deno-lint-ignore-file no-explicit-any
import "jsr:@supabase/functions-js/edge-runtime.d.ts"

const OPENROUTER_KEY = Deno.env.get("OPENROUTER_KEY")
const MODEL = Deno.env.get("OPENROUTER_MODEL") ?? "google/gemini-2.0-flash-001"

const EXPENSE_CATEGORIES = [
  "Alimentação",
  "Moradia",
  "Transporte",
  "Lazer",
  "Saúde",
  "Educação",
  "Assinaturas",
  "Compras",
  "Cartão de crédito",
  "Transferência",
  "Outros",
] as const

const INCOME_CATEGORIES = [
  "Salário",
  "Freelance",
  "Investimentos",
  "Vendas",
  "Transferência",
  "Outros",
] as const

const PAYMENT_METHODS = [
  "Pix",
  "Boleto",
  "Débito",
  "Cartão de crédito",
  "TED/DOC",
  "Dinheiro",
  "Outros",
] as const

interface InputTx {
  index: number
  date: string
  type: "income" | "expense"
  amount: number
  rawDescription: string
}

interface ResultTx {
  index: number
  category: string
  paymentMethod: string
  description: string
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

function json(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { "Content-Type": "application/json", ...CORS, ...(init.headers ?? {}) },
  })
}

function systemPrompt(): string {
  return [
    "Você é um classificador financeiro brasileiro.",
    "Recebe uma lista de transações bancárias e retorna JSON com a categoria, método de pagamento e uma descrição curta limpa para cada uma.",
    "",
    `Categorias de DESPESA (use exatamente uma destas): ${EXPENSE_CATEGORIES.join(", ")}.`,
    `Categorias de ENTRADA (use exatamente uma destas): ${INCOME_CATEGORIES.join(", ")}.`,
    `Métodos de pagamento (use exatamente um destes): ${PAYMENT_METHODS.join(", ")}.`,
    "",
    "Regras:",
    "- Escolha a categoria pelo tipo correto (entrada vs despesa).",
    "- A descrição deve ser limpa: APENAS o nome do estabelecimento/pessoa, sem prefixos como \"Transferência enviada pelo Pix - \", sem CPF/CNPJ, sem agência/conta.",
    "- Para 'Pagamento de fatura', categoria = 'Cartão de crédito', descrição = 'Fatura do cartão'.",
    "- Para transferências entre contas próprias (mesmo nome em ambos os lados), categoria = 'Transferência'.",
    "- Não invente categorias fora da lista. Não invente métodos fora da lista.",
    "",
    "Responda APENAS em JSON válido no formato exato:",
    '{ "results": [ { "index": <int>, "category": <string>, "paymentMethod": <string>, "description": <string> }, ... ] }',
  ].join("\n")
}

function userPrompt(items: InputTx[]): string {
  const lines = items.map(
    (t) =>
      `[${t.index}] ${t.date} ${t.type === "income" ? "ENTRADA" : "DESPESA"} R$${t.amount.toFixed(
        2
      )} "${t.rawDescription.replace(/"/g, '\\"')}"`
  )
  return `Classifique estas ${items.length} transações:\n${lines.join("\n")}`
}

async function classify(items: InputTx[]): Promise<ResultTx[]> {
  if (items.length === 0) return []
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENROUTER_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://vida-organizada.app",
      "X-Title": "Vida Organizada",
    },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt() },
        { role: "user", content: userPrompt(items) },
      ],
    }),
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`OpenRouter ${res.status}: ${text.slice(0, 400)}`)
  }
  const data = await res.json()
  const content: string | undefined = data?.choices?.[0]?.message?.content
  if (!content) throw new Error("OpenRouter: resposta vazia")
  let parsed: any
  try {
    parsed = JSON.parse(content)
  } catch {
    // tenta extrair JSON entre crases ou primeira { ... }
    const m = content.match(/\{[\s\S]*\}/)
    if (!m) throw new Error("OpenRouter: JSON inválido")
    parsed = JSON.parse(m[0])
  }
  const results: ResultTx[] = Array.isArray(parsed?.results) ? parsed.results : []
  return results
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS })
  if (req.method !== "POST") return json({ error: "Método não permitido" }, { status: 405 })
  if (!OPENROUTER_KEY) return json({ error: "OPENROUTER_KEY não configurada" }, { status: 500 })

  let body: any
  try {
    body = await req.json()
  } catch {
    return json({ error: "JSON inválido" }, { status: 400 })
  }

  const transactions: InputTx[] = Array.isArray(body?.transactions) ? body.transactions : []
  if (transactions.length === 0) return json({ results: [] })
  if (transactions.length > 200) {
    return json({ error: "Máximo de 200 transações por chamada" }, { status: 400 })
  }

  try {
    const results = await classify(transactions)
    return json({ results, model: MODEL })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro desconhecido"
    return json({ error: msg }, { status: 502 })
  }
})
