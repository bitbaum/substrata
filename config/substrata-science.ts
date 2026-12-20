/**
 * Science: what would remove a bottleneck, and how far off it is.
 *
 * A map of constraints is only half useful. The other half is what could
 * relieve each one — a different material, a different process, a different
 * machine — and how close that is to being usable at scale.
 *
 * Readiness here is a JUDGEMENT on a nine-point scale, written by hand, with
 * the reasoning next to it. It is not a measurement and it is not a vendor's
 * claim. Where no source has been attached to a row, the page says the row is
 * unsourced rather than implying otherwise; attaching sources to these is the
 * next research pass.
 *
 * Every entry names the bottleneck it would relieve and the mechanism by
 * which it would. A test refuses an entry naming a bottleneck that is not in
 * the coverage universe, so this file cannot quietly invent a constraint.
 *
 * Created: 2026-09-15
 * Re-judged: 2026-12-20 (every hand-written row, against current sources)
 */

import type { IndustryId, TechnologyId } from './substrata-taxonomy';
import { scienceFromCandidate, sidecarRows, type ScienceCandidate } from '../lib/entry/candidate';
import scienceCandidates from './candidates/science.json';

/** The nine-point scale, stated on the page so a reader can argue with a number. */
export const READINESS_SCALE: readonly { level: number; label: string }[] = [
  { level: 1, label: 'Idea with a physical basis' },
  { level: 2, label: 'Concept worked out on paper' },
  { level: 3, label: 'Demonstrated in a laboratory' },
  { level: 4, label: 'Works as a component in a lab' },
  { level: 5, label: 'Works in a realistic setting' },
  { level: 6, label: 'Prototype at meaningful scale' },
  { level: 7, label: 'Pilot running in the real environment' },
  { level: 8, label: 'Qualified and entering production' },
  { level: 9, label: 'In production at scale' },
];

export interface Relief {
  /** Exact bottleneck name from the coverage universe. */
  bottleneck: string;
  /** How this would relieve it, in one line. */
  mechanism: string;
}

export interface ScienceEntry {
  id: string;
  name: string;
  front: TechnologyId;
  industries: IndustryId[];
  /** What it is, for someone who has never heard of it. */
  plain: string;
  relieves: Relief[];
  /** 1–9 on the scale above. A judgement. */
  readiness: number;
  /** Why that number, in one line. */
  readinessWhy: string;
  /** A source for the readiness claim, or null — in which case the page says unsourced. */
  source: string | null;
  /** What to watch for next. Null where nothing specific is known. */
  nextMilestone: string | null;
  /** Set only on a row folded in from config/candidates/ — a cheaper model's row nobody has promoted. */
  evidence?: 'candidate';
  judgedOn: string;
}

// Every hand-written row was re-judged against current sources on this date.
const ON = '2026-12-20';

export const SCIENCE: readonly ScienceEntry[] = [
  {
    id: 'nanoimprint-lithography',
    name: 'Nanoimprint lithography',
    front: 'manufacturing',
    industries: ['semiconductors'],
    plain:
      'Printing chip patterns by pressing a patterned mask into resist like a stamp, instead of projecting an image through lenses and mirrors.',
    relieves: [
      {
        bottleneck: 'EUV lithography scanners',
        mechanism:
          'It patterns at leading-edge dimensions without an EUV scanner at all, so demand that today has exactly one supplier would have somewhere else to go.',
      },
      {
        bottleneck: 'EUV projection optics',
        mechanism:
          'Canon states the transfer "does not go through an optical mechanism", so the mirror stack that only one company can polish is not in the path.',
      },
    ],
    readiness: 6,
    readinessWhy:
      'Canon commercialised the FPA-1200NZ2C in October 2023 and shipped one to the Texas Institute for Electronics in 2024, at 14 nm minimum linewidth — equivalent to a 5 nm node. That is a real machine doing real patterning, but not volume logic production: throughput, defectivity and the supply of 1:1 imprint masks are the open questions, and a stamp touching the wafer fails differently from light. In July 2026 Canon said it had moved to production validation on customer wafers under line-like conditions; no chipmaker has announced volume production on it.',
    source: 'https://global.canon/en/ir/conference/pdf/conf2026q2e-note.pdf',
    nextMilestone:
      'A logic or memory maker putting NIL into volume production on a product line, rather than a research institute or a pilot.',
    judgedOn: ON,
  },
  {
    id: 'amorphous-transformer-cores',
    name: 'Amorphous metal transformer cores',
    front: 'energy',
    industries: ['power-grid'],
    plain:
      'Transformer cores wound from rapidly cooled metal ribbon that has no crystal structure, instead of the grain-oriented silicon steel the industry is short of.',
    relieves: [
      {
        bottleneck: 'Grain-oriented electrical steel (GOES)',
        mechanism:
          'Every distribution transformer built on amorphous ribbon is one that does not consume GOES — ABB reports about 70 percent lower no-load losses as well. It does not touch the large power transformers in the way: amorphous has lower saturation, so the core must be physically bigger, which is where the substitution stops.',
      },
    ],
    readiness: 9,
    readinessWhy:
      'In production at scale, but only for part of the problem. ABB has sold amorphous metal distribution transformers for two decades; the constraint is applicability rather than maturity, because the lower saturation induction means a larger core cross-section, larger coils and a larger footprint — acceptable on a pole, not on a grid-scale unit.',
    source:
      'https://library.e.abb.com/public/f28b7caf32af14e8c1257a25002f2717/40-47%202m221_EN_72dpi.pdf',
    nextMilestone:
      'An amorphous core qualified in a large power transformer rather than a distribution unit, which is the class the queue is actually for.',
    judgedOn: ON,
  },
  {
    id: 'hts-fusion-magnets',
    name: 'High-temperature superconducting magnets',
    front: 'energy',
    industries: ['power-grid', 'machinery'],
    plain:
      'Magnets wound from ceramic tape that carries current without resistance, strong enough to hold a fusion plasma in a machine small enough to build quickly.',
    relieves: [
      {
        bottleneck: 'REBCO superconducting tape, 12 mm',
        mechanism:
          'It does not relieve this bottleneck — it is the reason for it. Every fusion programme buying tape competes for the same few production lines.',
      },
    ],
    readiness: 6,
    readinessWhy:
      'Full-scale magnets have passed acceptance testing and are in serial production, validated by the US Department of Energy. No power plant has run on them. The constraint has moved from physics to tape supply.',
    source:
      'https://cfs.energy/news-and-media/us-department-of-energy-validates-commonwealth-fusion-systems-completion-of-magnet-tech/',
    nextMilestone:
      'A machine sustaining more fusion power out than heating power in, using these magnets.',
    judgedOn: ON,
  },
  {
    id: 'small-modular-reactors',
    name: 'Small modular reactors',
    front: 'energy',
    industries: ['power-grid', 'data-centres'],
    plain:
      'Nuclear reactors small enough to build in a factory and truck to site, rather than constructing each one in place.',
    relieves: [
      {
        bottleneck: 'Heavy-duty gas turbine order books',
        mechanism:
          'An alternative source of firm, always-on power that does not queue for a turbine slot.',
      },
      {
        bottleneck: 'Grid interconnection queues',
        mechanism:
          'Sited next to the load, it can skip the transmission queue that a distant plant cannot.',
      },
    ],
    readiness: 6,
    readinessWhy:
      'Designs are licensed or in licensing and first units are under construction; none is yet delivering power in a Western market. The furthest along, the first BWRX-300 at Darlington, will miss its October 2030 date and its budget, OPG said with its third-quarter 2026 results, and is being reassessed.',
    source:
      'https://www.nucnet.org/news/opg-begins-comprehensive-assessment-as-canada-smr-project-faces-delays-and-budget-overruns-11-4-2026',
    nextMilestone: 'A commercial unit delivering power to a datacentre-scale load.',
    judgedOn: ON,
  },
  {
    id: 'high-na-euv',
    name: 'High-numerical-aperture EUV',
    front: 'ai',
    industries: ['semiconductors'],
    plain:
      'The next generation of the machine that prints chip patterns, with larger optics that resolve finer features in one pass.',
    relieves: [
      {
        bottleneck: 'Leading-edge foundry capacity',
        mechanism:
          'Printing finer features in a single exposure removes multi-pass steps, so each machine produces more finished wafers.',
      },
    ],
    readiness: 8,
    readinessWhy:
      'Past development: ASML says Intel Foundry entered high-volume manufacturing on High-NA-patterned layers in 2026, at yields matching the previous generation. This row said "not yet volume production" until the source was read.',
    source:
      'https://www.asml.com/en/news/press-releases/2026/high-na-euv-reaches-new-readiness-milestone',
    nextMilestone: 'A product shipping in volume from a high-NA layer.',
    judgedOn: ON,
  },
  {
    id: 'dry-resist',
    name: 'Dry and metal-oxide photoresists',
    front: 'ai',
    industries: ['semiconductors', 'gases-chemicals'],
    plain:
      'A different chemistry for the light-sensitive layer on a wafer, deposited as a film rather than spun on as a liquid.',
    relieves: [
      {
        bottleneck: 'Photoresist formulation',
        mechanism:
          'A second chemical route to the same step, from a different and less concentrated supply base.',
      },
    ],
    readiness: 7,
    readinessWhy:
      'Scored 6 until re-read: a leading memory maker chose it as the production tool of record for its most advanced DRAM in 2025. Logic is still research (28 nm pitch at imec; a 2026 IBM programme for beyond 1 nm), and qualification is per process and per factory, which is the slow part.',
    source:
      'https://www.prnewswire.com/news-releases/breakthrough-euv-dry-photoresist-technology-from-lam-research-adopted-by-leading-memory-manufacturer-302363785.html',
    nextMilestone: 'A leading-edge node qualifying it for a production layer.',
    judgedOn: ON,
  },
  {
    id: 'hybrid-bonding',
    name: 'Hybrid bonding',
    front: 'ai',
    industries: ['semiconductors'],
    plain:
      'Joining two chips copper-to-copper with no bumps between them, so they behave more like one piece of silicon.',
    relieves: [
      {
        bottleneck: 'High-bandwidth memory stacking yield',
        mechanism:
          'Removes the bump layer that limits how many memory dies can be stacked and cooled.',
      },
      {
        bottleneck: 'Advanced packaging capacity',
        mechanism:
          'More function per package reduces how much packaging capacity a given amount of compute needs.',
      },
    ],
    readiness: 7,
    readinessWhy:
      'In production for some image sensors and logic stacks. Memory has slipped, not ramped: SK hynix keeps its existing bonding for HBM4E and points hybrid bonding at HBM5, which analysts place around 2029–2030.',
    source:
      'https://www.igorslab.de/en/sk-hynix-delays-hybrid-bonding-hbm4e-mr-muf-hbm5-turning-point/',
    nextMilestone: 'A memory generation shipping in volume on hybrid bonding.',
    judgedOn: ON,
  },
  {
    id: 'gan-power',
    name: 'Gallium nitride power conversion',
    front: 'energy',
    industries: ['semiconductors', 'data-centres'],
    plain:
      'Power electronics built on gallium nitride rather than silicon, which waste less energy as heat when converting voltage.',
    relieves: [
      {
        bottleneck: 'Large power transformer slots',
        mechanism:
          'Solid-state conversion at the rack and building level reduces, though does not remove, what the grid-facing transformer must do.',
      },
    ],
    readiness: 8,
    readinessWhy:
      'In volume production for consumer and datacentre power; higher-voltage grid use is earlier.',
    source: 'https://www.sec.gov/Archives/edgar/data/1821769/000182176925000021/nvts-20241231.htm',
    nextMilestone: 'Deployment at medium voltage in datacentre distribution.',
    judgedOn: ON,
  },
  {
    id: 'sic-200mm',
    name: '200 mm silicon carbide wafers',
    front: 'energy',
    industries: ['semiconductors', 'machinery'],
    plain:
      'Making silicon carbide crystals in bigger discs, so each one yields far more usable chips.',
    relieves: [
      {
        bottleneck: 'Silicon carbide substrate, 200 mm semi-insulating',
        mechanism: 'The larger wafer is the capacity increase: more die per boule at similar cost.',
      },
    ],
    readiness: 8,
    readinessWhy:
      'In production at several makers; Infineon moved its Wolfspeed supply from 150 mm to 200 mm in October 2026. Supply is ample rather than short, and Wolfspeed reports substrate prices pressed by Chinese competition.',
    source: 'https://www.infineon.com/press-release/2026/infpr202610-008',
    nextMilestone: 'Whether 300 mm follows, and whether demand returns to absorb the capacity.',
    judgedOn: ON,
  },
  {
    id: 'hts-transmission',
    name: 'Superconducting transmission cable',
    front: 'energy',
    industries: ['power-grid'],
    plain:
      'Power cables cooled so they lose nothing in transit, carrying far more current through a much smaller duct.',
    relieves: [
      {
        bottleneck: 'High-voltage cable and switchgear',
        mechanism:
          'Moves more power through existing rights of way, avoiding some new conventional cable entirely.',
      },
    ],
    readiness: 6,
    readinessWhy:
      'City-scale links have run for years as demonstrations; no routine procurement path exists.',
    source:
      'https://www.nexans.fr/en/business/power-transmission-distribution/superconductivity/chicago-protecting-US-power-grid.html',
    nextMilestone: 'A utility buying one as ordinary infrastructure rather than as a pilot.',
    judgedOn: ON,
  },
  {
    id: 'rare-earth-lean-motors',
    name: 'Rare-earth-lean and rare-earth-free motors',
    front: 'robotics',
    industries: ['machinery'],
    plain:
      'Motor designs that use less heavy rare earth, or none: ferrite magnets, wound rotors, and diffusion methods that place dysprosium only where it is needed.',
    relieves: [
      {
        bottleneck: 'Dysprosium metal',
        mechanism:
          'Cuts how much of the controlled element each motor needs, in some designs to zero.',
      },
      {
        bottleneck: 'Didymium (Nd-Pr) metal, magnet feed',
        mechanism:
          'Ferrite and wound-rotor designs avoid the rare-earth magnet entirely at a cost in size and weight.',
      },
    ],
    readiness: 8,
    readinessWhy:
      'Grain-boundary diffusion is standard practice and rare-earth-free traction motors are in production; the trade-off is mass and efficiency, not feasibility.',
    source:
      'https://www.renaultgroup.com/en/magazine/energy-and-powertrains/all-about-electric-motors-with-no-rare-earths/',
    nextMilestone: 'Whether humanoid and robotics programmes adopt them, where mass matters most.',
    judgedOn: ON,
  },
  {
    id: 'neon-recycling',
    name: 'On-site neon recycling and separation',
    front: 'manufacturing',
    industries: ['gases-chemicals', 'semiconductors'],
    plain:
      'Capturing and re-purifying the rare gas a chip factory uses, instead of buying it fresh from an air separation plant.',
    relieves: [
      {
        bottleneck: 'Neon, excimer laser grade',
        mechanism: 'Cuts demand per factory and decouples supply from one region’s steel industry.',
      },
    ],
    readiness: 7,
    readinessWhy:
      'Raised from 6 in December 2026: Samsung commercialised recovery at its Pyeongtaek P4 fab, aiming to reuse more than 80% of its neon, and plans it for further lines. Earlier: scored 8 here until the source was read. Two years after the shortage, a leading memory maker was still calling its own system an industry first, recovering 72.7% with 77% as a target — which was a working pilot at one firm. Two makers running it in production fabs is not yet an industry.',
    source:
      'https://www.gasworld.com/story/samsung-ramps-up-neon-recycling-to-strengthen-supply-security/2263649.article/',
    nextMilestone:
      'Whether recycling holds through the next demand step, or the 2022 squeeze repeats.',
    judgedOn: ON,
  },
  {
    id: 'synthetic-crucible-quartz',
    name: 'A fully synthetic crucible',
    front: 'manufacturing',
    industries: ['semiconductors', 'mining-materials'],
    plain:
      'Making the whole crystal-growing crucible from manufactured quartz, rather than only its inner lining.',
    relieves: [
      {
        bottleneck: 'Crucible-grade high-purity quartz sand',
        mechanism:
          'Would replace a geological concentration with a factory. Only the thin inner layer is synthetic today; the body of the crucible is still natural sand from a very small number of deposits, and that is the part the bottleneck is actually about.',
      },
    ],
    readiness: 4,
    readinessWhy:
      'This entry originally claimed the synthetic inner layer was the open question. The source says the opposite: fusing synthetic powder onto the inside of a natural-quartz crucible is established practice. So the relief is narrower and earlier than scored — replacing the natural BODY has no demonstrated production route.',
    source: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9919415/',
    nextMilestone: 'A crystal grower qualifying a synthetic inner layer in production.',
    judgedOn: ON,
  },
  {
    id: 'diamond-thermal',
    name: 'Diamond heat spreaders in production packaging',
    front: 'ai',
    industries: ['semiconductors', 'data-centres'],
    plain:
      'Putting a layer of laboratory-grown diamond next to the hottest part of a chip, because nothing else moves heat as fast.',
    relieves: [
      {
        bottleneck: 'CVD synthetic diamond heat spreader',
        mechanism:
          'Wider adoption is what would make this a bottleneck; today the constraint is cost, not supply.',
      },
      {
        bottleneck: 'Two-phase dielectric immersion coolant',
        mechanism: 'Better conduction at the die reduces how much the cooling fluid has to do.',
      },
    ],
    readiness: 5,
    readinessWhy:
      'Used in specialist radio-frequency and laser parts; not standard in high-volume logic packaging.',
    source: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12894734/',
    nextMilestone: 'A mainstream accelerator package adopting a diamond layer.',
    judgedOn: ON,
  },
  // Candidate rows (config/candidates/science.json), each flagged `evidence: 'candidate'`.
  ...sidecarRows<ScienceCandidate>(scienceCandidates).map(scienceFromCandidate),
];

export function scienceFor(bottleneck: string): ScienceEntry[] {
  return SCIENCE.filter((entry) => entry.relieves.some((r) => r.bottleneck === bottleneck));
}

export function readinessLabel(level: number): string {
  return READINESS_SCALE.find((s) => s.level === level)?.label ?? 'Unrated';
}

/** Three bands, for filtering without pretending the scale is precise. */
export type ReadinessBand = 'lab' | 'proving' | 'production';

export function readinessBand(level: number): ReadinessBand {
  if (level <= 4) return 'lab';
  if (level <= 7) return 'proving';
  return 'production';
}

export const READINESS_BAND_LABEL: Record<ReadinessBand, string> = {
  lab: 'In the lab',
  proving: 'Being proven',
  production: 'Reaching production',
};
