interface ExilesBaseQuote {
  chaos: number
  slug: string
}

function isPrice (value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

export function readWealthyExileQuotes (html: string, league: string) {
  const quotes = new Map<string, number>()
  // The public economy page includes the displayed rows in its Next.js response.
  const data = [...html.matchAll(/<script[^>]*>self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g)]
    .map(([, chunk]) => JSON.parse(chunk) as [number, unknown])
    .filter(([type, value]) => type === 1 && typeof value === 'string')
    .map(([, value]) => value)
    .join('')

  for (const [, serialized] of data.matchAll(/^[a-f\d]+:(\[.*\])$/gm)) {
    const root = flightProps(JSON.parse(serialized))
    if (root?.value !== league) continue
    const currencies = flightProps(root.children)
    const rows = flightProps(currencies?.children)?.value
    if (!Array.isArray(rows)) continue
    for (const row of rows) {
      if (typeof row?.name === 'string' && typeof row.category === 'string' && isPrice(row.value)) {
        quotes.set(row.name, row.value)
      }
    }
  }
  return quotes
}

function flightProps (node: unknown): Record<string, unknown> | undefined {
  if (Array.isArray(node) && node[0] === '$' && typeof node[3] === 'object' && node[3]) {
    return node[3] as Record<string, unknown>
  }
}

export function readExilesBaseQuotes (html: string, league: string) {
  const quotes = new Map<string, ExilesBaseQuote>()
  const page = html.match(/<script[^>]*\bdata-page="app"[^>]*>([\s\S]*?)<\/script>/)?.[1]
  if (!page) return quotes
  const props = JSON.parse(page)?.props
  if (props?.game !== 'poe1' || props.league?.name !== league ||
    props.base?.slug !== 'chaos-orb' || !Array.isArray(props.rows)) return quotes

  for (const row of props.rows) {
    const item = row?.item
    if (typeof item?.name === 'string' && typeof item.slug === 'string' &&
      /^[a-z0-9-]+$/.test(item.slug) && isPrice(row.price)) {
      quotes.set(item.name, { chaos: row.price, slug: item.slug })
    }
  }
  return quotes
}
