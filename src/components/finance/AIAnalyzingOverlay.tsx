import { useEffect, useState } from "react"
import { Sparkles } from "lucide-react"

const MESSAGES = [
  "Analisando seus gastos e entradas...",
  "Identificando categorias com IA...",
  "Reconhecendo padrões de pagamento...",
  "Limpando descrições dos extratos...",
  "Cruzando estabelecimentos e CNPJs...",
  "Gerando relatório financeiro...",
  "Quase lá, organizando tudo...",
]

const TYPING_MS = 35
const DELETING_MS = 18
const HOLD_MS = 900

export function AIAnalyzingOverlay({ count }: { count: number }) {
  const [msgIdx, setMsgIdx] = useState(0)
  const [text, setText] = useState("")
  const [phase, setPhase] = useState<"typing" | "holding" | "deleting">("typing")

  useEffect(() => {
    const target = MESSAGES[msgIdx]
    let timer: ReturnType<typeof setTimeout>
    if (phase === "typing") {
      if (text.length < target.length) {
        timer = setTimeout(() => setText(target.slice(0, text.length + 1)), TYPING_MS)
      } else {
        timer = setTimeout(() => setPhase("holding"), HOLD_MS)
      }
    } else if (phase === "holding") {
      timer = setTimeout(() => setPhase("deleting"), 50)
    } else {
      if (text.length > 0) {
        timer = setTimeout(() => setText(text.slice(0, -1)), DELETING_MS)
      } else {
        setMsgIdx((i) => (i + 1) % MESSAGES.length)
        setPhase("typing")
      }
    }
    return () => clearTimeout(timer)
  }, [text, phase, msgIdx])

  return (
    <div className="flex flex-col items-center justify-center gap-8 py-16">
      <div className="relative">
        <div className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
        <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Sparkles className="h-9 w-9 animate-pulse" />
        </div>
      </div>

      <div className="flex min-h-[3.5rem] flex-col items-center gap-1 text-center">
        <p className="text-base font-medium">
          {text}
          <span className="ml-0.5 inline-block w-[2px] animate-pulse bg-current align-middle" style={{ height: "1.05em" }} />
        </p>
        <p className="text-xs text-muted-foreground">
          Processando {count} {count === 1 ? "transação" : "transações"} com IA
        </p>
      </div>

      <div className="flex gap-1.5">
        {MESSAGES.map((_, i) => (
          <div
            key={i}
            className={`h-1.5 w-1.5 rounded-full transition-colors ${
              i === msgIdx ? "bg-primary" : "bg-muted-foreground/30"
            }`}
          />
        ))}
      </div>
    </div>
  )
}
