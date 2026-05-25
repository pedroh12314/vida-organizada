import type { TransactionType } from "@/lib/db-types"

export const INCOME_CATEGORIES = ["Salário", "Freelance", "Investimentos", "Vendas", "Transferência", "Outros"] as const
export const EXPENSE_CATEGORIES = [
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

export type IncomeCategory = (typeof INCOME_CATEGORIES)[number]
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]
export type AnyCategory = IncomeCategory | ExpenseCategory

interface Rule {
  category: AnyCategory
  // Cada termo é normalizado para minúsculas sem acento antes da comparação
  keywords: string[]
}

const EXPENSE_RULES: Rule[] = [
  {
    category: "Moradia",
    keywords: [
      "edp", "enel", "cemig", "light", "elektro", "cpfl", "coelba", "celesc", "energia",
      "sabesp", "cedae", "copasa", "embasa", "sanepar", "agua",
      "comgas", "naturgy", "gas natural", "gas sao paulo", "gas brasiliano",
      "condominio", "duplique", "imobiliaria", "aluguel", "iptu",
      "leroy merlin", "telhanorte", "obramax", "c&c", "tok stok",
      "casas bahia", "magazine luiza", "magalu",
    ],
  },
  {
    category: "Alimentação",
    keywords: [
      "ifood", "rappi", "uber eats",
      "carrefour", "extra", "pao de acucar", "assai", "atacadao", "sams club", "tenda atacado",
      "mercado", "hortif", "hortifruti", "padaria", "padoca", "acougue", "feira",
      "supermercado", "supermercados", "minuto pao", "dia supermercado",
      "restaurante", "pizzaria", "lanchonete", "hamburgueria", "cafe", "bar ",
      "mcdonalds", "mc donalds", "burger king", "subway", "kfc", "outback", "madero",
    ],
  },
  {
    category: "Transporte",
    keywords: [
      "uber", "99 app", "99app", "cabify", "blablacar", "indrive",
      "shell", "ipiranga", "petrobras", "br mania", "posto ", "auto posto",
      "estapar", "estacionamento", "zul ", "zona azul",
      "metro ", "cptm", "viaquatro", "viamobilidade", "bilhete unico",
      "localiza", "movida", "unidas",
    ],
  },
  {
    category: "Saúde",
    keywords: [
      "drogaria", "droga raia", "drogasil", "pacheco", "panvel", "pague menos", "farmacia",
      "unimed", "amil", "hapvida", "sulamerica saude", "bradesco saude", "porto seguro saude",
      "clinica", "hospital", "laboratorio", "dentista", "odonto", "psicologo", "psicologa",
    ],
  },
  {
    category: "Educação",
    keywords: [
      "udemy", "alura", "coursera", "edx", "rocketseat", "hotmart",
      "escola", "colegio", "universidade", "faculdade", "curso ", "anhanguera", "unip", "estacio",
      "duolingo", "babbel", "english live",
    ],
  },
  {
    category: "Assinaturas",
    keywords: [
      "netflix", "spotify", "amazon prime", "prime video", "disney", "disney+", "hbo", "max ",
      "youtube premium", "deezer", "tidal", "apple music", "apple.com/bill", "apple com bill",
      "icloud", "google one", "google storage", "microsoft", "office 365", "chatgpt", "openai",
      "claude", "anthropic", "github", "vercel", "cloudflare", "notion", "figma",
      "globoplay", "paramount", "discovery", "crunchyroll",
    ],
  },
  {
    category: "Lazer",
    keywords: [
      "cinema", "cinemark", "kinoplex", "uci ", "ingresso.com",
      "steam ", "playstation", "xbox", "nintendo", "blizzard", "epic games",
      "viagem", "airbnb", "booking", "decolar", "hoteis", "gol linhas", "latam", "azul linhas",
    ],
  },
  {
    category: "Compras",
    keywords: [
      "amazon", "mercado livre", "mercadolivre", "shopee", "aliexpress", "shein",
      "renner", "c&a", "riachuelo", "zara", "lojas americanas",
      "marketplace",
    ],
  },
  {
    category: "Cartão de crédito",
    keywords: [
      "pagamento de fatura", "fatura cartao", "fatura do cartao",
    ],
  },
]

const INCOME_RULES: Rule[] = [
  {
    category: "Salário",
    keywords: ["salario", "folha de pagamento", "folha pagamento", "vencimento", "remuneracao"],
  },
  {
    category: "Investimentos",
    keywords: [
      "rendimento", "dividendo", "jcp", "juros sobre capital",
      "resgate", "tesouro direto", "cdb", "fundo ", "xp investimentos", "rico ", "nuinvest",
    ],
  },
  {
    category: "Vendas",
    keywords: ["mercado pago", "pagseguro", "stone", "cielo", "rede ", "getnet", "shopify", "kiwify"],
  },
]

const DIACRITICS = /[̀-ͯ]/g

function normalize(s: string): string {
  return s.normalize("NFD").replace(DIACRITICS, "").toLowerCase()
}

export function autoCategorize(description: string, type: TransactionType): AnyCategory {
  const norm = " " + normalize(description) + " "
  const rules = type === "income" ? INCOME_RULES : EXPENSE_RULES
  for (const rule of rules) {
    for (const kw of rule.keywords) {
      const nkw = normalize(kw)
      // termo com espaço final é tratado como prefixo (ex.: "bar ", "uber")
      if (norm.includes(nkw)) return rule.category
    }
  }
  // Fallbacks por tipo de operação
  if (type === "income") {
    if (norm.includes("transferencia recebida") || norm.includes("pix")) return "Transferência"
    return "Outros"
  }
  if (norm.includes("transferencia enviada") || norm.includes("pix")) return "Transferência"
  return "Outros"
}

export const PAYMENT_METHODS = [
  "Pix",
  "Boleto",
  "Débito",
  "Cartão de crédito",
  "TED/DOC",
  "Dinheiro",
  "Outros",
] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export interface DescriptionParts {
  paymentMethod: PaymentMethod
  description: string
}

function trimDesc(s: string): string {
  // Corta ruído: CNPJ/CPF, números de agência/conta após o nome real do estabelecimento
  const cut = s.split(/ - (?:\d{2}\.\d{3}|\d{3}\.\d{3}|•••)/)[0]
  return cut.replace(/\s+/g, " ").trim().slice(0, 200)
}

function classifyPrefix(prefix: string): PaymentMethod {
  const n = normalize(prefix)
  if (n.includes("pix")) return "Pix"
  if (n.includes("boleto")) return "Boleto"
  if (n.includes("debito")) return "Débito"
  if (n.includes("fatura") || n.includes("cartao de credito")) return "Cartão de crédito"
  if (n.includes("transferencia")) return "TED/DOC"
  return "Outros"
}

export function extractPaymentMethod(raw: string): DescriptionParts {
  const trimmed = raw.trim()
  const idx = trimmed.indexOf(" - ")
  // Sem hífen: descrição auto-explicativa (ex.: "Pagamento de fatura")
  if (idx < 0) {
    const method = classifyPrefix(trimmed)
    const description = method === "Cartão de crédito" ? "Fatura do cartão" : trimmed
    return { paymentMethod: method, description }
  }
  const prefix = trimmed.slice(0, idx).trim()
  const rest = trimmed.slice(idx + 3).trim()
  return { paymentMethod: classifyPrefix(prefix), description: trimDesc(rest) }
}
