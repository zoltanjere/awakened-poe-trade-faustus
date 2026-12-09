import { shallowReactive, ref } from 'vue'
import { Host } from '@/web/background/IPC'
import { readWatchRates } from './faustus-rates'

export const EXCHANGE_CHECK_INTERVAL = 5 * 60 * 1000
export const faustusSearchRequest = ref(0)
export const faustusCardExpanded = ref(true)

interface LeaguePrices {
  rates?: ReturnType<typeof readWatchRates>
  loading: boolean
  error: boolean
  checkedAt: number
}

export const faustusPrices = shallowReactive(new Map<string, LeaguePrices>())

export async function refreshFaustus (league: string, manual = false) {
  const previous = faustusPrices.get(league)
  if (previous?.loading || (!manual && previous && Date.now() - previous.checkedAt < EXCHANGE_CHECK_INTERVAL)) return

  const checkedAt = Date.now()
  faustusPrices.set(league, { rates: previous?.rates, checkedAt, loading: true, error: false })
  try {
    const response = await Host.proxy(`faustus?league=${encodeURIComponent(league)}`, {
      cache: 'no-cache',
      signal: AbortSignal.timeout(15000)
    })
    if (!response.ok) throw new Error('Exchange feed unavailable')
    const rates = readWatchRates(await response.json())
    faustusPrices.set(league, { rates, checkedAt, loading: false, error: false })
  } catch {
    faustusPrices.set(league, { rates: previous?.rates, checkedAt, loading: false, error: true })
  }
}
