const COLORS = ['#6b4a2b', '#8a5a2e', '#5b4636', '#7c5b3a', '#94673a', '#4f3b2a', '#a0703f']

export default function Avatar({ name, size = 44 }) {
  const letter = (name && [...name.trim()][0]?.toUpperCase()) || '?'
  let hash = 0
  for (const char of name ?? '') hash = (hash * 31 + char.codePointAt(0)) >>> 0
  const background = name ? COLORS[hash % COLORS.length] : '#b7a78f'

  return (
    <span className="avatar" style={{ '--avatar-size': `${size}px`, background }} aria-hidden="true">
      {letter}
    </span>
  )
}