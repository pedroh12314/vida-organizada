import type { TransactionType } from "@/lib/db-types"

export type BankId = "nubank" | "itau" | "bradesco" | "santander" | "inter" | "bb" | "caixa"

export interface BankConfig {
  id: BankId
  name: string
  acceptedFormats: string[]
  instructions: string[]
  parse: (text: string) => ParsedTransaction[]
}

export interface ParsedTransaction {
  externalId: string
  date: string // ISO YYYY-MM-DD
  type: TransactionType
  amount: number // positivo
  rawDescription: string
}

const NUBANK_HEADER = "Data,Valor,Identificador,Descrição"

function parseBrlDate(s: string): string {
  const [d, m, y] = s.trim().split("/")
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`
}

function splitNubankLine(line: string): [string, string, string, string] | null {
  // Formato: Data,Valor,Identificador,Descrição — descrição pode conter vírgulas
  const i1 = line.indexOf(",")
  if (i1 < 0) return null
  const i2 = line.indexOf(",", i1 + 1)
  if (i2 < 0) return null
  const i3 = line.indexOf(",", i2 + 1)
  if (i3 < 0) return null
  return [
    line.slice(0, i1),
    line.slice(i1 + 1, i2),
    line.slice(i2 + 1, i3),
    line.slice(i3 + 1),
  ]
}

function parseNubank(text: string): ParsedTransaction[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  if (lines.length === 0) return []
  const first = lines[0].replace(/^﻿/, "")
  const startIdx = first.toLowerCase().startsWith("data,valor") ? 1 : 0
  const out: ParsedTransaction[] = []
  for (let i = startIdx; i < lines.length; i++) {
    const parts = splitNubankLine(lines[i])
    if (!parts) continue
    const [dateStr, valueStr, id, desc] = parts
    const num = Number(valueStr.replace(",", "."))
    if (!isFinite(num) || num === 0) continue
    out.push({
      externalId: id.trim(),
      date: parseBrlDate(dateStr),
      type: num >= 0 ? "income" : "expense",
      amount: Math.abs(num),
      rawDescription: desc.trim(),
    })
  }
  return out
}

export const BANKS: BankConfig[] = [
  {
    id: "nubank",
    name: "Nubank (conta)",
    acceptedFormats: [".csv"],
    instructions: [
      "Na página inicial do app, entre na área da conta do Nubank.",
      "No menu de ações, arraste para a esquerda e toque em \"Exportar Extrato\".",
      "Selecione o mês desejado (disponíveis desde a abertura da conta).",
      "Toque em \"Exportar Extrato\".",
      "Você receberá no e-mail cadastrado os arquivos em PDF, OFX e CSV.",
      "Selecione aqui um ou mais arquivos .csv (pode importar vários meses de uma vez).",
    ],
    parse: parseNubank,
  },
  {
    id: "itau",
    name: "Itaú (em breve)",
    acceptedFormats: [".csv", ".ofx"],
    instructions: ["Suporte para Itaú ainda não disponível."],
    parse: () => {
      throw new Error("Banco ainda não suportado.")
    },
  },
  {
    id: "bradesco",
    name: "Bradesco (em breve)",
    acceptedFormats: [".csv", ".ofx"],
    instructions: ["Suporte para Bradesco ainda não disponível."],
    parse: () => {
      throw new Error("Banco ainda não suportado.")
    },
  },
  {
    id: "santander",
    name: "Santander (em breve)",
    acceptedFormats: [".csv", ".ofx"],
    instructions: ["Suporte para Santander ainda não disponível."],
    parse: () => {
      throw new Error("Banco ainda não suportado.")
    },
  },
  {
    id: "inter",
    name: "Inter (em breve)",
    acceptedFormats: [".csv", ".ofx"],
    instructions: ["Suporte para Inter ainda não disponível."],
    parse: () => {
      throw new Error("Banco ainda não suportado.")
    },
  },
  {
    id: "bb",
    name: "Banco do Brasil (em breve)",
    acceptedFormats: [".csv", ".ofx"],
    instructions: ["Suporte para Banco do Brasil ainda não disponível."],
    parse: () => {
      throw new Error("Banco ainda não suportado.")
    },
  },
  {
    id: "caixa",
    name: "Caixa (em breve)",
    acceptedFormats: [".csv", ".ofx"],
    instructions: ["Suporte para Caixa ainda não disponível."],
    parse: () => {
      throw new Error("Banco ainda não suportado.")
    },
  },
]

export function getBank(id: BankId): BankConfig {
  const b = BANKS.find((b) => b.id === id)
  if (!b) throw new Error(`Banco desconhecido: ${id}`)
  return b
}

// Útil para testes manuais
export const __internal = { parseNubank, NUBANK_HEADER }
