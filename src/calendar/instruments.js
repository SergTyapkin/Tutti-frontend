export function instrumentKey(name) {
  return name.trim().toLowerCase()
}

export function uniqueInstruments(names) {
  const distinct = new Map()
  for (const name of names) {
    const key = instrumentKey(name)
    if (key && !distinct.has(key)) distinct.set(key, name.trim())
  }
  return [...distinct.values()].sort((first, second) => first.localeCompare(second, 'ru'))
}
