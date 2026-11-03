import { RiMoonLine, RiComputerLine, RiSunLine } from "@remixicon/react"

import { Button } from "@/components/ui/button"
import { useTheme } from "@/components/theme-provider"
import { cn } from "cn"

const OPTIONS = [
  { value: "light" as const, label: "Light", icon: RiSunLine },
  { value: "dark" as const, label: "Dark", icon: RiMoonLine },
  { value: "system" as const, label: "System", icon: RiComputerLine },
]

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme()

  return (
    <div
      className={cn(
        "inline-flex gap-0.5 rounded-none border border-border p-0.5",
        className
      )}
      role="group"
      aria-label="Color theme"
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <Button
          key={value}
          type="button"
          size="xs"
          variant={theme === value ? "secondary" : "ghost"}
          aria-pressed={theme === value}
          aria-label={label}
          title={label}
          onClick={() => setTheme(value)}
        >
          <Icon />
          <span className="sr-only">{label}</span>
        </Button>
      ))}
    </div>
  )
}
