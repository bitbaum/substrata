import type { ResourceId } from '@/config/substrata-resources';

interface DepositSurvey {
  resource: ResourceId;
  label: string;
  sites: readonly string[];
  publisher: string;
  year: number;
  source: string;
  map?: string;
}

// Survey evidence is kept separate from the production and reserves series.
const SURVEYS: Readonly<Record<string, readonly DepositSurvey[]>> = {
  gl: [
    {
      resource: 'rare-earths',
      label: 'Rare earth elements',
      sites: [
        'Kvanefjeld / Kuannersuit',
        'Kringlerne / Killavaat Alannguat',
        'Sørensen',
        'Zone 3',
        'Motzfeldt',
        'Sarfartoq',
      ],
      publisher: 'Geological Survey of Denmark and Greenland (GEUS)',
      year: 2023,
      source:
        'https://pub.geus.dk/en/publications/review-of-the-critical-raw-material-resource-potential-in-greenla/',
      map: 'https://data.geus.dk/pure-pdf/MiMa-R_2023_1_web.pdf#page=87',
    },
  ],
};

export function depositSurveys(iso2: string): readonly DepositSurvey[] {
  return SURVEYS[iso2.toLowerCase()] ?? [];
}
