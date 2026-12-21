export function usernameProblem(trimmed) {
  const length = [...trimmed].length
  if (length < 2) return 'Usernames need at least 2 characters.'
  if (length > 24) return 'Usernames can be at most 24 characters.'
  if (trimmed.includes('@')) return 'Usernames can’t contain @.'
  return ''
}
