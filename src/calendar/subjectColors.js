import { instrumentKey } from './instruments.js'

export const subjectColors = [
  { value: 'orange', label: 'Оранжевый', hex: '#ff873b' },
  { value: 'green', label: 'Зелёный', hex: '#48af81' },
  { value: 'blue', label: 'Синий', hex: '#629dd9' },
  { value: 'teal', label: 'Бирюзовый', hex: '#28aaa7' },
  { value: 'red', label: 'Коралловый', hex: '#e46d78' },
  { value: 'amber', label: 'Янтарный', hex: '#d8a82b' },
]

const defaults = { ударные: 'orange', фортепиано: 'blue', вокал: 'red', гитара: 'green', сольфеджио: 'teal' }

export function subjectColor(name, catalog) {
  const key = instrumentKey(name || '')
  if (!key) return 'orange'
  const index = [...key].reduce((sum, character) => (sum * 31 + character.codePointAt(0)) % subjectColors.length, 0)
  if (catalog[key]?.color) return catalog[key].color
  return Object.hasOwn(defaults, key) ? defaults[key] : subjectColors[index].value
}

export function subjectSwatch(value) {
  return subjectColors.find(color => color.value === value)?.hex
}
