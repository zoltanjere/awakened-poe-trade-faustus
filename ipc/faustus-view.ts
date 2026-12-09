export const FAUSTUS_BANNER_VIEWS = ['full', 'premium', 'price', 'recommendation'] as const
export type FaustusBannerView = typeof FAUSTUS_BANNER_VIEWS[number]
export const FAUSTUS_MARKET_VIEWS = ['ledger', 'chaos', 'stack', 'quick'] as const
export type FaustusMarketView = typeof FAUSTUS_MARKET_VIEWS[number]

export interface FaustusView {
  banner: FaustusBannerView
  market: FaustusMarketView
  panelExpanded: boolean
  marketExpanded: boolean
  orderExpanded: boolean
}

export function readFaustusView (value: unknown): FaustusView {
  const view = value as Partial<FaustusView> | null | undefined
  return {
    banner: FAUSTUS_BANNER_VIEWS.find(mode => mode === view?.banner) ?? 'full',
    market: FAUSTUS_MARKET_VIEWS.find(mode => mode === view?.market) ?? 'ledger',
    panelExpanded: view?.panelExpanded !== false,
    marketExpanded: view?.marketExpanded !== false,
    orderExpanded: view?.orderExpanded !== false
  }
}
