import Link from '@/components/link';
import { countryResources } from '@/lib/resources/country';
import { depositSurveys } from '@/lib/resources/deposits';

export function ResourceDeposits({ iso2 }: { iso2: string }) {
  const surveys = depositSurveys(iso2);
  if (!surveys.length) return null;
  const { measured } = countryResources(iso2);

  return (
    <div className="mt-3">
      {surveys.map((survey) => (
        <div key={survey.resource} className="resource-line">
          <p>
            <strong>{survey.label} deposits</strong> · {survey.publisher}, {survey.year}
          </p>
          <ul className="ml-5 list-disc">
            {survey.sites.map((site) => (
              <li key={site}>{site}</li>
            ))}
          </ul>
          <p>
            These are documented deposits. Production and reserve figures are reported separately.
          </p>
          <p className="flex flex-wrap gap-x-4">
            {measured.some(
              (row) => row.resource === survey.resource && row.reserves?.current.status === 'value',
            ) && (
              <Link
                className="link-target text-accent hover:underline"
                href={`/atlas?${new URLSearchParams({ view: 'world', country: iso2, resource: survey.resource, measure: 'reserves' })}`}
              >
                View reserves on the globe
              </Link>
            )}
            <a className="link-target text-accent hover:underline" href={survey.source}>
              Read the survey
            </a>
            {survey.map && (
              <a className="link-target text-accent hover:underline" href={survey.map}>
                Open the geological map
              </a>
            )}
            <Link
              className="link-target text-accent hover:underline"
              href={`/resources/${survey.resource}`}
            >
              Compare world production and reserves
            </Link>
          </p>
        </div>
      ))}
    </div>
  );
}
