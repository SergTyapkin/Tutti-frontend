const currency = { style: 'currency', currency: 'RUB' }
const exactFormatter = new Intl.NumberFormat('ru-RU', currency)
const wholeFormatter = new Intl.NumberFormat('ru-RU', {
  ...currency,
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

export function formatMoney(kopecks) {
  return wholeFormatter.format(Math.abs(kopecks) < 50 ? 0 : kopecks / 100)
}

export function formatExactMoney(kopecks) {
  return exactFormatter.format(kopecks / 100)
}

export function parseMoney(value) {
  const match = /^(\d{1,10})(?:[,.](\d{1,2}))?$/.exec(String(value).trim())
  if (!match) return null
  const result = Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'))
  return result <= 100_000_000_000 ? result : null
}

export function moneyInput(kopecks) {
  const rubles = Math.floor(kopecks / 100)
  const fraction = kopecks % 100
  return fraction ? rubles + ',' + String(fraction).padStart(2, '0') : String(rubles)
}

export const balanceLabels = {
  top_up: 'Пополнение',
  charge: 'Списание за занятие',
  reversal: 'Возврат списания',
}
