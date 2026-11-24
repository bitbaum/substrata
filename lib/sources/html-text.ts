/**
 * An HTML page as plain text, without building a DOM: scripts, styles and
 * comments dropped, every tag a space (block ends a newline), entities decoded.
 *
 * For filings read by pattern (a proxy statement's ownership table), where a
 * readability pass is not wanted and a DOM is too dear: a multi-MB proxy
 * parsed by linkedom + Readability left 50-130 MB of garbage per company that
 * V8 did not collect before the app passed its unit's MemoryHigh (768M), and
 * the kernel then throttled the whole site (appcron-substrata-prices, exit 28,
 * 2026-11-23). This is a few linear passes over the string.
 */

const NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ensp: ' ',
  emsp: ' ',
  thinsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  bull: '•',
  middot: '·',
  sect: '§',
  para: '¶',
  copy: '©',
  reg: '®',
  trade: '™',
  deg: '°',
  frac12: '½',
  frac14: '¼',
  frac34: '¾',
  sup1: '¹',
  sup2: '²',
  sup3: '³',
};

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (whole, body: string) => {
    if (body[0] === '#') {
      const code =
        body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : Number(body.slice(1));
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : ' ';
    }
    return NAMED[body.toLowerCase()] ?? whole;
  });
}

const BLOCK_END =
  /<\/?(?:p|div|tr|table|tbody|thead|li|ul|ol|h[1-6]|section|article|header|footer|blockquote|pre)\b[^>]*>|<br\s*\/?>/gi;

export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|head|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
      .replace(BLOCK_END, '\n')
      .replace(/<[^>]*>/g, ' '),
  )
    .replace(/[ \t\f\v ]+/g, ' ')
    .replace(/ ?\n[\s]*/g, '\n')
    .trim();
}
