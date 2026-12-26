import { instrumentKey } from './instruments.js'

export const subjectColors = [
  { value: 'orange', label: 'Оранжевый', hex: '#ff873b' },
  { value: 'green', label: 'Зелёный', hex: '#48af81' },
  { value: 'blue', label: 'Синий', hex: '#629dd9' },
  { value: 'teal', label: 'Бирюзовый', hex: '#28aaa7' },
  { value: 'red', label: 'Коралловый', hex: '#e46d78' },
  { value: 'amber', label: 'Янтарный', hex: '#d8a82b' },
  { value: 'navy', label: 'Тёмно-синий', hex: '#345ca8' },
  { value: 'lime', label: 'Лаймовый', hex: '#93be35' },
  { value: 'pink', label: 'Розовый', hex: '#da58a2' },
  { value: 'sand', label: 'Песочный', hex: '#af8061' },
  { value: 'slate', label: 'Серо-голубой', hex: '#778b9c' },
]

const defaults = { ударные: 'orange', фортепиано: 'blue', вокал: 'red', гитара: 'green', сольфеджио: 'teal' }

export function subjectColor(name, catalog) {
  const key = instrumentKey(name || '')
  if (!key) return 'orange'
  // Keep the same defaults when more choices are added to the palette.
  const index = [...key].reduce((sum, character) => (sum * 31 + character.codePointAt(0)) % 6, 0)
  if (catalog[key]?.color) return catalog[key].color
  return Object.hasOwn(defaults, key) ? defaults[key] : subjectColors[index].value
}

export function subjectSwatch(value) {
  return subjectColors.find(color => color.value === value)?.hex
}
