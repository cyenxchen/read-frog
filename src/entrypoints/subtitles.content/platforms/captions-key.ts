/** Both YouTube's and X's players turn their captions on and off with a bare `C`. */
export function isCaptionsKey(event: KeyboardEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return false
  return event.code === "KeyC" || event.key.toLowerCase() === "c"
}
