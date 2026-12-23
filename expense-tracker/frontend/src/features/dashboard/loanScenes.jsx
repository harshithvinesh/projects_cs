// The Loans card's drawings (F32, demo: docs/design/mood-demos/loans.html), on a 620 × 270 sheet.
// THINGS: what the loan bought, standing on GROUND and reaching up to `top`. backdrops: one big disc per mood
// behind it. la-tint is filled with the mood's colour, la-bg with the card's. Styles: loans.css.
export const GROUND = 242;

const SPOKES = [200, 424]
  .flatMap((x) =>
    Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      const at = (r, angle) => `${(x + r * Math.cos(angle)).toFixed(1)} ${(198 + r * Math.sin(angle)).toFixed(1)}`;
      return `M${at(9, a)}L${at(34, a + 0.25)}`;
    }),
  )
  .join('');

export const THINGS = {
  LAPTOP: {
    name: 'Laptop',
    top: 58,
    art: (
      <>
        <rect className="la-bg" x="196" y="58" width="228" height="152" rx="11" />
        <rect className="la-tint" x="206" y="68" width="208" height="132" rx="4" />
        <path d="M308 63h4" />
        <rect className="la-bg" x="222" y="84" width="112" height="78" rx="4" />
        <path d="M222 97h112M229 91h.1M236 91h.1M243 91h.1M234 110h52M234 120h76M234 130h40M234 140h64M234 150h30" />
        <rect className="la-bg" x="318" y="118" width="80" height="62" rx="4" />
        <path d="M328 170v-16M340 170v-28M352 170v-20M364 170v-36M376 170v-26M388 170v-10" />
        <path className="la-bg" d="M190 210h240l28 24q3 8-7 8H169q-10 0-7-8Z" />
        <path d="M204 217h212M198 223h224M280 230h60l3 6h-66Z" />
      </>
    ),
  },
  PHONE: {
    name: 'Phone',
    top: 30,
    art: (
      <>
        <rect className="la-bg" x="256" y="30" width="108" height="212" rx="20" />
        <rect className="la-tint" x="263" y="37" width="94" height="198" rx="14" />
        <rect className="la-bg" x="294" y="44" width="32" height="8" rx="4" />
        <path d="M364 84v26M256 78v14M256 100v22" />
        <path d="M288 78h44M296 88h28" />
        <rect className="la-bg" x="273" y="108" width="74" height="34" rx="8" />
        <path d="M282 119h.1M291 119h40M291 129h26" />
        <rect className="la-bg" x="273" y="149" width="74" height="26" rx="8" />
        <path d="M282 162h.1M291 158h44M291 166h20" />
        <rect className="la-bg" x="273" y="200" width="16" height="16" rx="5" />
        <rect className="la-bg" x="292.5" y="200" width="16" height="16" rx="5" />
        <rect className="la-bg" x="312" y="200" width="16" height="16" rx="5" />
        <rect className="la-bg" x="331" y="200" width="16" height="16" rx="5" />
        <path d="M298 227h24" />
      </>
    ),
  },
  BIKE: {
    name: 'Bike',
    top: 82,
    art: (
      <>
        <circle className="la-bg" cx="200" cy="198" r="44" />
        <circle cx="200" cy="198" r="34" />
        <circle className="la-bg" cx="424" cy="198" r="44" />
        <circle cx="424" cy="198" r="34" />
        <path strokeWidth="1.2" d={SPOKES} />
        <path className="la-tint" d="M152 178q14-36 54-34 22 2 34 18l-6 5q-14-14-32-14-30 0-42 28Z" />
        <path className="la-tint" d="M392 160q14-16 36-15 24 1 36 20l-6 4q-12-15-32-15-16 0-28 11Z" />
        <path d="M424 198L382 98M417 201L375 101" />
        <circle className="la-bg" cx="424" cy="198" r="8" />
        <path className="la-bg" d="M200 191h92v14h-92a7 7 0 0 1 0-14Z" />
        <path d="M246 146l-36 48M252 150l-34 46M256 152l28 60h66l30-88" />
        <path className="la-bg" d="M282 172h62l6 40q-2 14-16 14h-40q-14 0-16-14Z" />
        <circle className="la-bg" cx="300" cy="206" r="13" />
        <circle cx="300" cy="206" r="5" />
        <circle className="la-bg" cx="332" cy="208" r="9" />
        <path className="la-bg" d="M296 140h42l4 34h-50Z" />
        <path d="M294 147h46M293 154h48M292 161h50M291 168h52" />
        <path className="la-bg" d="M340 156q18 4 16 28l-6 34q-2 6-10 6H214q-8 0-8-6t8-6h122l8-32q0-10-8-12Z" />
        <path className="la-tint" d="M288 138q-4-28 24-34 38-8 66 6 8 14-6 24-10 6-26 6Z" />
        <path d="M302 126q20-12 58-8" />
        <path d="M330 103q4-7 14-7t13 6" />
        <path className="la-bg" d="M174 128q2-10 16-8 40 4 62 0 24-4 38 6l4 14H222q-34 2-48-12Z" />
        <path d="M190 128q50 8 96 2" />
        <path className="la-bg" d="M164 134l-14 6 4 12 16-6Z" />
        <path d="M380 100q-6-14-22-16l-16 2" />
        <path strokeWidth="5" d="M344 86l12-2" />
        <path d="M372 90l-2-8" />
        <circle className="la-bg" cx="398" cy="110" r="15" />
        <path d="M404 97q7 13 1 26" />
        <path d="M390 142l14-4 2 7-12 4Z" />
      </>
    ),
  },
  DEGREE: {
    name: 'Degree',
    top: 48,
    art: (
      <>
        <path className="la-bg" d="M202 210h210q8 0 8 16t-8 16H202q-10-2-10-16t10-16Z" />
        <path d="M206 217h206M206 235h206M206 226h190" />
        <path className="la-tint" d="M220 178h196q10 2 10 16t-10 16H220Z" />
        <path className="la-bg" d="M220 185h-6v18h6" />
        <path d="M394 178v32M382 178v32M250 194h84" />
        <path className="la-bg" d="M212 150h186q8 0 8 14t-8 14H212q-10-2-10-14t10-14Z" />
        <path d="M216 157h182M216 171h182M216 164h160" />
        <path className="la-bg" d="M256 98v34q22 18 54 18t54-18V98Z" />
        <path d="M256 122q22 16 54 16t54-16" />
        <path className="la-tint" d="M310 48l108 38-108 38L202 86Z" />
        <path d="M214 86l96 33 96-33" />
        <path d="M310 86l78 14v34" />
        <circle className="la-bg" cx="310" cy="86" r="4" />
        <path className="la-bg" d="M384 134h8l4 26h-16Z" />
        <path d="M385 142v18M391 142v18" />
      </>
    ),
  },
  HOME: {
    name: 'Home',
    top: 44,
    art: (
      <>
        <path className="la-bg" d="M190 114h152v128H190Z" />
        <path className="la-bg" d="M342 142h94v100h-94Z" />
        <path className="la-tint" d="M178 114l88-70 88 70Z" />
        <path d="M204 108l62-49 62 49" />
        <path className="la-bg" d="M308 70V48h18v36" />
        <path className="la-tint" d="M334 132h112v12H334Z" />
        <circle className="la-bg" cx="266" cy="90" r="9" />
        <path d="M266 81v18M257 90h18" />
        <rect className="la-bg" x="206" y="130" width="46" height="36" />
        <path d="M229 130v36M206 148h46M202 170h54" />
        <rect className="la-bg" x="282" y="130" width="46" height="36" />
        <path d="M305 130v36M282 148h46M278 170h54" />
        <rect className="la-bg" x="206" y="186" width="46" height="36" />
        <path d="M229 186v36M206 204h46M202 226h54" />
        <path className="la-tint" d="M284 184h38v58h-38Z" />
        <path d="M291 192h24v18h-24ZM314 220h.1M278 242v-4h50v4" />
        <rect className="la-bg" x="358" y="164" width="62" height="78" />
        <path d="M358 180h62M358 196h62M358 212h62M358 228h62" />
      </>
    ),
  },
  OTHER: {
    name: 'Something else',
    top: 92,
    art: (
      <>
        <path className="la-bg" d="M188 122H352V242H188Z" />
        <path className="la-bg" d="M352 122L428 92V212L352 242Z" />
        <path className="la-tint" d="M188 122L264 92H428L352 122Z" />
        <path className="la-bg" d="M254 122L330 92H358L282 122Z" />
        <path className="la-bg" d="M254 122h28v36l-5-5-4 5-5-5-5 5-4-5-5 5Z" />
        <rect className="la-bg" x="202" y="176" width="82" height="52" rx="3" />
        <path d="M210 186h40M210 193h52M210 200h30M270 184h6v8h-6Z" />
        <path strokeWidth="1.6" d="M211 208v13M215 208v13M222 208v13M226 208v13M229 208v13M236 208v13M243 208v13M246 208v13M253 208v13M260 208v13M264 208v13M271 208v13" />
        <path d="M310 206v-26M302 189l8-9 8 9M332 206v-26M324 189l8-9 8 9M298 213h46" />
        <path className="la-tint" d="M374 151l32-13q6-1 6 5t-6 8l-32 13q-6 1-6-5t6-8Z" />
        <path className="la-line" d="M360 232l60-24M360 224l60-24M194 128h54M288 128h58" />
      </>
    ),
  },
};

// Looks random, but is the same every time.
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i, ((i * 61) % 97) / 97, ((i * 37) % 89) / 89)).join('');

const DX = 416;
const DY = 112;
const DR = 92;
const disc = (id, inside, wash = 0.2) => (
  <>
    <clipPath id={id}>
      <circle cx={DX} cy={DY} r={DR} />
    </clipPath>
    <circle className="la-tint" stroke="none" opacity={wash} cx={DX} cy={DY} r={DR} />
    <g clipPath={`url(#${id})`}>{inside}</g>
  </>
);

const HALFTONE = many(17, (i) =>
  many(17, (j) => {
    const r = Math.max(0, (i + j - 12) / 9);
    return r ? `M${326 + i * 11 - r} ${22 + j * 11}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 -${2 * r} 0` : '';
  }),
);
const RAIN = many(60, (i, a, b) => `M${330 + a * 190} ${10 + b * 170}l-8 ${20 + a * 14}`);
const SNOW = many(46, (i, a, b) => `M${30 + a * 560} ${14 + b * 200}h.1`);
const STARS = many(26, (i, a, b) => {
  const x = 24 + a * 572;
  const y = 12 + b * 150;
  return Math.hypot(x - DX, y - DY) > DR + 8 ? `M${x} ${y}h.1` : '';
});
const FLOWERS = [[490, 22], [416, 66], [408, 92], [486, 96], [462, 74], [520, 44], [560, 28], [470, 24]];
const LEAVES = [[450, 72, 20], [506, 80, 60], [518, 16, -70], [478, 52, 10], [560, 28, 30], [540, 116, 120], [470, 150, 70], [566, 178, 150], [120, 150, 40], [84, 90, 100]];

export const backdrops = {
  CLASSIC: (id) =>
    disc(
      id,
      <>
      <path stroke="none" fill="var(--text)" opacity=".35" d={HALFTONE} />
      </>,
      0.1,
    ),
  RAINY: (id) =>
    disc(
      id,
      <>
      <path className="la-line" d={RAIN} />
      </>,
    ),
  SPRING: (id) => (
    <>
      {disc(id)}
      <path strokeWidth="2.4" d="M604 22q-60 6-104 36t-92 34M536 38q-20-16-46-16M500 58q0 22-14 38M452 80q-16-14-36-14" />
      {FLOWERS.map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${i * 40}) scale(${i % 3 ? 1 : 1.3})`}>
          {[0, 72, 144, 216, 288].map((r) => (
            <ellipse key={r} className={i % 2 ? 'la-bg' : 'la-tint'} strokeWidth="1.4" cy="-6" rx="4" ry="5.5" transform={`rotate(${r})`} />
          ))}
          <circle r="1.5" />
        </g>
      ))}
    </>
  ),
  SUNNY: (id) =>
    disc(
      id,
      <>
      <path stroke="var(--surface)" strokeWidth="3" d="M320 128h200M320 142h200M320 158h200" />
      <path stroke="var(--surface)" strokeWidth="5" d="M320 176h200M320 194h200" />
      </>,
      0.9,
    ),
  AUTUMN: (id) => (
    <>
      {disc(id)}
      <path strokeWidth="2.4" d="M604 14q-50 22-84 26t-70 30M548 34q-10-14-30-18M506 44q6 18 0 34" />
      {LEAVES.map(([x, y, turn], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <path className={i % 3 === 1 ? 'la-bg' : 'la-tint'} strokeWidth="1.4" d="M0 0q-12-12 0-30 12 18 0 30Z" />
          <path strokeWidth="1.4" d="M0 6v-28M0-8l5-5M0-12l-5-5" />
        </g>
      ))}
    </>
  ),
  WINTER: (id) => (
    <>
      {disc(
        id,
        <>
        <path className="la-tint" stroke="none" opacity=".5" d="M320 210V150l50-46 34 30 44-54 70 76v60Z" />
        <path d="M320 152l50-48 34 30 44-54 70 76M430 102l10 8 8-8 8 12 10-6M356 118l8 6 8-6 8 8" />
        </>,
      )}
      <path strokeWidth="4" d={SNOW} />
    </>
  ),
  NIGHT: (id) => (
    <>
      {disc(
        id,
        <>
        <path
          stroke="none"
          fill="var(--surface)"
          opacity=".28"
          d="M372 80a16 16 0 1 0 32 0a16 16 0 1 0-32 0M440 60a10 10 0 1 0 20 0a10 10 0 1 0-20 0M452 120a20 20 0 1 0 40 0a20 20 0 1 0-40 0M404 134a8 8 0 1 0 16 0a8 8 0 1 0-16 0"
        />
        </>,
        0.85,
      )}
      <path strokeWidth="3" d={STARS} />
    </>
  ),
};
