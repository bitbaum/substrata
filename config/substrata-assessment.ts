/**
 * The assessment: for every bottleneck, which stage of the loop it sits on,
 * how hard it binds, and when.
 *
 * The four tests are the mandate's own screen, each scored 0–3 where 3 is
 * worst for the loop: concentration (how few suppliers qualify), substitution
 * (how hard to replace), lead time (decision to new capacity), inelasticity
 * (can the buyer walk away). The sum, 0–12, is the binding score. The horizon
 * is when the row is expected to bind: now, within two years, or beyond.
 *
 * These are analyst judgements, not measurements. Every row says so, carries
 * the date it was judged, and a one-line rationale a reader can disagree
 * with. Observations (events) are what will move them; a score that never
 * moves against events is a score nobody is reading.
 *
 * Created: 2026-09-15
 * Re-judged: 2026-12-19
 */

import type { StageId } from './substrata-stages';

export type Horizon = 'now' | 'two-years' | 'beyond';

export interface BindingScore {
  concentration: 0 | 1 | 2 | 3;
  substitution: 0 | 1 | 2 | 3;
  leadTime: 0 | 1 | 2 | 3;
  inelasticity: 0 | 1 | 2 | 3;
}

export interface Assessment {
  /** Exact bottleneck name: a material title or a chokepoint name. */
  name: string;
  stage: StageId;
  score: BindingScore;
  horizon: Horizon;
  rationale: string;
  judgedOn: string;
}

// Every row was re-judged against current public sources on this date.
const ON = '2026-12-19';

function a(
  name: string,
  stage: StageId,
  [concentration, substitution, leadTime, inelasticity]: [
    BindingScore['concentration'],
    BindingScore['substitution'],
    BindingScore['leadTime'],
    BindingScore['inelasticity'],
  ],
  horizon: Horizon,
  rationale: string,
): Assessment {
  return {
    name,
    stage,
    score: { concentration, substitution, leadTime, inelasticity },
    horizon,
    rationale,
    judgedOn: ON,
  };
}

export const ASSESSMENTS: readonly Assessment[] = [
  // ---------- Materials & tools ----------
  a(
    'High-purity tin, EUV droplet grade',
    'materials',
    [2, 3, 2, 3],
    'beyond',
    'Commodity tin set a record price in January 2026 and has eased since; a droplet source uses little of it, and no shortage of the high-purity grade is reported. No substitute for the droplet. Who qualifies as a supplier is not public.',
  ),
  a(
    'Neon, excimer laser grade',
    'materials',
    [2, 3, 2, 3],
    'two-years',
    '2022 showed the map: separation rides on steelmaking and half of it sat in Ukraine. Supply has spread since (POSCO opened a rare-gas plant in 2026, chipmaker qualification from 2027) and no shortage is reported; a shock would still land on a by-product.',
  ),
  a(
    'Ruthenium, sputtering and ALD grade',
    'materials',
    [3, 2, 3, 2],
    'now',
    'A by-product of PGM mining, mostly South African, so supply cannot answer demand. The price set records in 2026, about three times its early-2025 level, on hard-disk demand and a forecast deficit. Ruthenium interconnect at leading nodes is still to come.',
  ),
  a(
    'Electronic-grade polysilicon',
    'materials',
    [2, 3, 2, 3],
    'beyond',
    'Five producers at eleven nines; capacity is being added (Tokuyama Vietnam, OCI). US import duties took effect in December 2026 and Wacker says it has no plans to close its US plant; its semiconductor-grade volumes are growing. Not binding.',
  ),
  a(
    '300 mm prime silicon wafers',
    'materials',
    [3, 3, 2, 3],
    'now',
    'Producers now say it themselves: GlobalWafers reports constraints on advanced 300 mm products, SUMCO is reported unable to meet requested volumes and calls expansion uneconomic at current prices. Contract prices have not yet followed. The corpus tracks five producers; their pages establish production, not global coverage or market share.',
  ),
  a(
    'Crucible-grade high-purity quartz sand',
    'materials',
    [3, 2, 3, 3],
    'now',
    'One deposit at Spruce Pine supplies most inner-layer crucible sand; a 2024 hurricane closed it for weeks, and The Quartz Corp shut a plant there in 2026 on solar losses. Substitutes are synthetic and slow to qualify. The US funding offered to Sibelco in October 2026 is for research, not capacity.',
  ),
  a(
    'Gallium, refined',
    'materials',
    [3, 1, 2, 2],
    'now',
    'China refines nearly all primary gallium and licenses every shipment; its ban on US-bound exports is paused only until 27 January 2027. Plants outside China (Alcoa, Rio Tinto, Korea Zinc) are due in 2027 and 2028. Substitution is possible for some uses, not for GaN.',
  ),
  a(
    'CVD synthetic diamond heat spreader',
    'materials',
    [2, 1, 1, 1],
    'beyond',
    'Several growers, and copper or SiC do the job for most parts today. Diamond-cooled servers and a 200 mm crystal were shown in 2026, none in a volume accelerator. Binds only if diamond becomes the standard spreader for high-power dies.',
  ),
  a(
    'Silicon carbide substrate, 200 mm semi-insulating',
    'materials',
    [2, 2, 2, 2],
    'beyond',
    'Capacity was overbuilt for automotive: SK Siltron closed its US wafer plant in 2026, and Chinese wafers are reported at about a third of Western prices. Not binding; silicon carbide for AI packaging is at the sampling stage. Watch for the datacentre power story to reverse it.',
  ),
  a(
    'Two-phase dielectric immersion coolant',
    'energy',
    [2, 2, 1, 1],
    'two-years',
    'The main supplier left fluorochemicals. The announced replacement, from Chemours, awaits a US EPA decision, and the EU restriction on PFAS is advancing. Single-phase and water alternatives exist; the two-phase niche still needs an approved source.',
  ),
  a(
    'Grain-oriented electrical steel (GOES)',
    'energy',
    [2, 3, 3, 3],
    'now',
    'Every large transformer needs it, few mills make it, and a mill takes years. The EU put provisional import quotas on it in September 2026; the only US mill is adding up to a quarter more output, due in early 2028. The transformer queue is partly a GOES queue.',
  ),
  a(
    'REBCO superconducting tape, 12 mm',
    'energy',
    [3, 2, 3, 2],
    'two-years',
    'A handful of tape makers, mostly in Japan and China; every fusion magnet programme is a customer. One 2026 order, from Commonwealth Fusion Systems to Fujikura, is for more than 10,000 km. Expansions land from 2027. LTS substitutes at lower field.',
  ),
  a(
    'Liquid helium (He-4)',
    'energy',
    [2, 3, 3, 3],
    'now',
    'Qatar, the US and Russia; no substitute below 4 K. Qatar declared force majeure in March 2026 after strikes on Ras Laffan and spot prices doubled. Output has partly returned, but shipping containers are short and repairs to the damaged units are expected to run to 2029.',
  ),
  a(
    'Didymium (Nd-Pr) metal, magnet feed',
    'actuation',
    [3, 2, 3, 2],
    'now',
    'Mining and separation are spreading: MP Materials and Lynas report rising Nd-Pr output. Most separation and nearly all metal-making are still Chinese, and the controls China paused are suspended only until 10 January 2027. Ferrite and induction motors substitute at a cost.',
  ),
  a(
    'Dysprosium metal',
    'actuation',
    [3, 2, 3, 2],
    'now',
    'Heavy rare earth, Chinese and licensed per shipment since April 2025; in late 2026 Europe paid about sixteen times the Chinese price. Output outside China is tens of tonnes (Lynas, with MP Materials and Energy Fuels to follow). Grain-boundary diffusion reduces the need but does not remove it.',
  ),

  // ---------- Compute ----------
  a(
    'EUV lithography scanners',
    'compute',
    [3, 3, 3, 3],
    'now',
    'One maker, which said in October 2026 that its planned supply for 2027 and 2028 will not meet demand. No second source is near production: a Chinese light-source prototype is years from it. The definition of a chokepoint.',
  ),
  a(
    'EUV projection optics',
    'compute',
    [3, 3, 3, 3],
    'now',
    'One optics maker inside the one scanner maker. It is adding production space in Oberkochen and Wetzlar, but the constraint is know-how, and it does not copy.',
  ),
  a(
    'Advanced packaging capacity',
    'compute',
    [3, 2, 3, 3],
    'now',
    'Accelerator output is set by CoWoS-class capacity, allocated ahead and still short of demand: TSMC said so again in October 2026. Alternatives (ASE, Intel EMIB) are growing but reach volume in 2027 and 2028. The allocation is the scarce good.',
  ),
  a(
    'High-bandwidth memory stacking yield',
    'compute',
    [3, 2, 2, 3],
    'now',
    'Three suppliers, and yield is knowledge. Every accelerator ships with it, and all three say 2027 demand exceeds supply. A fourth maker, in China, has begun small-scale production a generation behind.',
  ),
  a(
    'Leading-edge foundry capacity',
    'compute',
    [3, 2, 3, 3],
    'now',
    'A handful of fabs at the newest node; new capacity costs tens of billions of dollars a year. TSMC said in October 2026 that demand is still far above what it can supply. Samsung in Texas and Intel are starting; Rapidus is reported behind schedule.',
  ),
  a(
    'Photoresist formulation',
    'compute',
    [3, 3, 3, 3],
    'now',
    'Japanese chemistry, qualified per process per fab. It bound twice in 2026 without any export measure: a solvent shortage in April, then price rises and longer lead times reported in the fourth quarter as demand outran capacity. Export policy remains the larger risk.',
  ),

  // ---------- Energy ----------
  a(
    'Large power transformer slots',
    'energy',
    [2, 3, 3, 3],
    'now',
    'Lead times past three years for the largest units and no datacentre without one. Wood Mackenzie estimates a 15% US shortfall in 2026; new plants arrive in 2027 and 2028. One of the gates on announced compute, alongside chips.',
  ),
  a(
    'Grid interconnection queues',
    'permission',
    [2, 3, 3, 3],
    'now',
    'An administrative queue measured in years between a signed site and a live megawatt. Relief is a rule change, not a factory: US regulators found the large-load rules unjust in June 2026 and had approved no replacement by December, and Texas paused new datacentre connections.',
  ),
  a(
    'Heavy-duty gas turbine order books',
    'energy',
    [3, 2, 3, 2],
    'now',
    'Three large makers, with order books years ahead of what they can build; the largest is taking reservations for 2032. Orders slowed in late 2026 and capacity is being added, but the fastest route to firm power is still full.',
  ),
  a(
    'High-voltage cable and switchgear',
    'energy',
    [2, 3, 3, 3],
    'now',
    'Cable backlogs are years of output; one large maker’s fell in 2026 as projects were delivered, and new factories are due in 2027. High-voltage breaker waits passed two years. Neither answers a demand shock quickly.',
  ),

  // ---------- Actuation ----------
  a(
    'Rare-earth magnet sintering',
    'actuation',
    [3, 2, 3, 2],
    'now',
    'Downstream of the mine and concentrated in one jurisdiction. Where the 2025 export controls actually bit. Plants outside China started up in 2026 (Neo in Estonia; MP Materials qualified magnets for GM), still small beside Chinese output.',
  ),
  a(
    'Precision reduction drives',
    'actuation',
    [2, 2, 2, 3],
    'two-years',
    'Harmonic and cycloidal drives from few qualified suppliers, but supply is keeping up: Harmonic Drive added shifts to hold lead times, and Leaderdrive deferred an expansion to 2028 with capacity to spare. A humanoid ramp is still the demand shock.',
  ),
  a(
    'Robot-grade encoders and force sensors',
    'actuation',
    [2, 2, 2, 2],
    'beyond',
    'Narrow supply, per-application qualification, but several suppliers and no single point of failure.',
  ),

  // ---------- Talent ----------
  a(
    'Semiconductor process engineers',
    'talent',
    [2, 3, 3, 3],
    'now',
    'The constraint nobody can buy. Fab ramps move at the speed of people who have done one before.',
  ),
  a(
    'Battery-grade lithium chemicals',
    'materials',
    [2, 2, 3, 3],
    'two-years',
    'Not short today: lithium carbonate fell from above 200,000 yuan a tonne in May 2026 to about 85,000 by late November as inventories proved larger than surveyed and storage installations slowed. Conversion plants are still the wait when demand returns.',
  ),
  a(
    'Uranium conversion and enrichment',
    'energy',
    [3, 3, 3, 2],
    'two-years',
    'Few converters and enrichers. New US enrichment is licensed or announced (Urenco, Centrus, Global Laser Enrichment) but the large additions produce from 2029 or later, after US waivers for Russian material end in 2028. A reactor announcement is not a fuel-cycle announcement.',
  ),
  a(
    'Laser powder-bed fusion machines',
    'actuation',
    [2, 2, 2, 3],
    'two-years',
    'Several machine makers, but qualification per alloy per part is the real queue. From December 2026 the US defence department may not buy new machines from China-tied makers, which narrows the field for that buyer only.',
  ),
  a(
    'SMR first-of-a-kind licensing',
    'permission',
    [2, 3, 3, 2],
    'beyond',
    'The licence is no longer the slow part: the US regulator issued three construction permits in 2026. The first plant is: Ontario dropped the 2030 date for its first unit over first-of-a-kind engineering. Relief is a built plant, not a factory for reactors. Measured in a decade.',
  ),
];

export function bindingScore(score: BindingScore): number {
  return score.concentration + score.substitution + score.leadTime + score.inelasticity;
}

/** The four tests, in the order they are summed, as the site names them. */
export const SCORE_TESTS = [
  ['concentration', 'How few suppliers qualify'],
  ['substitution', 'How hard to replace'],
  ['leadTime', 'Decision to new capacity'],
  ['inelasticity', 'Can the buyer walk away'],
] as const satisfies readonly (readonly [keyof BindingScore, string])[];

/** A test's 0–3 in words. Ordinal: 3 is the worst a test can score, not "three times" 1. */
export const SCORE_WORDS = ['none', 'mild', 'serious', 'the worst on this test'] as const;

export const HORIZON_LABEL: Record<Horizon, string> = {
  now: 'Binding now',
  'two-years': 'Within two years',
  beyond: 'Beyond two years',
};

const BY_NAME = new Map(ASSESSMENTS.map((item) => [item.name, item]));

export function assessmentFor(name: string): Assessment | undefined {
  return BY_NAME.get(name);
}
