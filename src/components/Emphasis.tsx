/** Turns *wrapped* words into the italic serif voice. */
export function Emphasis({ text }: { text: string }) {
  return <>{text.split(/\*([^*]+)\*/g).map((part, i) => (i % 2 ? <em key={i}>{part}</em> : part))}</>
}
