type SmudgeFlashProps = {
  visible: boolean
}

/** Brief centered notice when an accidental tap/smudge is ignored. */
export function SmudgeFlash({ visible }: SmudgeFlashProps) {
  if (!visible) {
    return null
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
      <div className="animate-in fade-in zoom-in-95 duration-150 rounded-none border border-border bg-background/90 px-4 py-3 text-center text-sm shadow-sm backdrop-blur-sm">
        <div className="font-medium">Smudge detected</div>
        <div className="mt-0.5 text-muted-foreground">Ignoring</div>
      </div>
    </div>
  )
}
