import { Check, ChevronsUpDown, Plus } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { useState } from "react"
import { useGroup } from "@/contexts/GroupContext"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

export function GroupSwitcher() {
  const { groups, activeGroup, setActiveGroup } = useGroup()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between bg-background"
        >
          <span className="truncate">
            {activeGroup ? activeGroup.name : "Sem grupo (pessoal)"}
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-1" align="start">
        <button
          onClick={() => {
            setActiveGroup(null)
            setOpen(false)
          }}
          className="flex w-full items-center justify-between rounded-sm px-3 py-2 text-sm hover:bg-accent"
        >
          <span>Pessoal (sem grupo)</span>
          {!activeGroup && <Check className="h-4 w-4" />}
        </button>
        {groups.length > 0 && <div className="my-1 h-px bg-border" />}
        {groups.map((g) => (
          <button
            key={g.id}
            onClick={() => {
              setActiveGroup(g)
              setOpen(false)
            }}
            className={cn(
              "flex w-full items-center justify-between rounded-sm px-3 py-2 text-sm hover:bg-accent",
              activeGroup?.id === g.id && "bg-accent/50"
            )}
          >
            <span className="truncate">{g.name}</span>
            {activeGroup?.id === g.id && <Check className="h-4 w-4" />}
          </button>
        ))}
        <div className="my-1 h-px bg-border" />
        <button
          onClick={() => {
            setOpen(false)
            navigate("/grupos")
          }}
          className="flex w-full items-center gap-2 rounded-sm px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Plus className="h-4 w-4" />
          Gerenciar grupos
        </button>
      </PopoverContent>
    </Popover>
  )
}
