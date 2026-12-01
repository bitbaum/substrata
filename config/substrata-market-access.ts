interface MarketAccess {
  issuer: { label: string; url: string };
  venues: readonly { exchange: string; ticker: string; currency: string }[];
  funds: readonly { name: string; identifier: string; asOf: string; weight: number; url: string }[];
}

export const MARKET_ACCESS: Readonly<Partial<Record<string, MarketAccess>>> = {
  asml: {
    issuer: { label: 'ASML share information', url: 'https://investor.asml.com/share-information' },
    venues: [
      { exchange: 'Euronext Amsterdam', ticker: 'ASML', currency: 'EUR' },
      { exchange: 'Nasdaq', ticker: 'ASML', currency: 'USD' },
    ],
    funds: [
      {
        name: 'VanEck Semiconductor ETF',
        identifier: 'US-listed SMH',
        asOf: '2026-10-31',
        weight: 4.5,
        url: 'https://www.vaneck.com/us/en/investments/semiconductor-etf-smh-fact-sheet.pdf',
      },
      {
        name: 'VanEck Semiconductor UCITS ETF',
        identifier: 'IE00BMC38736',
        asOf: '2026-10-31',
        weight: 8.64,
        url: 'https://www.vaneck.com/no/en/library/fact-sheets/smh-fact-sheet.pdf#page=2',
      },
    ],
  },
};
