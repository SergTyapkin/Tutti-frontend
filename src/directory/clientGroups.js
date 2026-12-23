export function groupLabel(group, client) {
  const names = group.clients.map(id => client(id)?.name).filter(Boolean)
  const title = names.slice(0, 2).join(', ')
  const remaining = names.length - 2
  return remaining > 0 ? title + ' +' + remaining : title
}
