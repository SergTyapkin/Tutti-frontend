export function matchesClient(client, query, status = '') {
  const values = [client.name, client.phone, client.keywords, client.comment, status].filter(Boolean)
  const haystack = values.join(' ').toLocaleLowerCase('ru')
  const phone = client.phone?.replace(/\D/g, '') || ''
  const terms = query.toLocaleLowerCase('ru').match(/\+?[\d()][\d()+ -]*\d|\S+/g) || []
  return terms.every(term => {
    const digits = term.replace(/\D/g, '')
    return haystack.includes(term) || (/^[\d()+ -]+$/.test(term) && digits && phone.includes(digits))
  })
}
