// Drawings for the work and shopping bags (WorkArt.jsx, F16; demo: docs/design/mood-demos/business.html).
// Every shape is ink; "la-tint" fills with the mood's color, "la-bg" with the card's.

// What a category looks like, drawn up from the mouth of a bag (y = 0). The part below is inside the bag.
const ART = {
  'Software & hosting': (
    <>
      <rect className="la-bg" x="-20" y="-60" width="40" height="90" rx="4" />
      <path d="M-20-42h40M-20-24h40M-20-6h40" />
      <path className="la-tint" stroke="none" d="M-15-54h7v6h-7ZM-15-36h7v6h-7ZM-15-18h7v6h-7Z" />
      <path strokeWidth="1.4" d="M0-51h14M0-33h14M0-15h14" />
    </>
  ),
  Equipment: (
    <>
      <path d="M-2-34q-2-22 12-24 12-2 10-16" />
      <path className="la-bg" d="M12-88h16v14H12Z" />
      <path strokeWidth="3" d="M16-88v-8M24-88v-8" />
      <rect className="la-tint" x="-20" y="-34" width="34" height="64" rx="6" />
      <path strokeWidth="1.4" d="M-13-24h20M-13-17h13" />
    </>
  ),
  'Client travel': (
    <>
      <path className="la-bg" d="M-26-46l17-9 17 9 17-9V30H-26Z" />
      <path d="M-9-55V30M8-46V30" />
      <path strokeWidth="1.4" strokeDasharray="3 4" d="M-20-10q10-22 18-12t18-14" />
      <path className="la-tint" d="M16-36q-8-10 0-17 8 7 0 17Z" />
    </>
  ),
  Food: (
    <>
      <path className="la-bg" d="M4 20q-6-50 6-78 14 26 10 78Z" />
      <path d="M12-52v60M12-34l6-8M12-20l8-8M12-34l-6-8M12-20l-7-8" />
      <path className="la-tint" d="M-20 30V-48q2-16 11-20 9 4 11 20V30Z" />
      <path strokeWidth="1.6" d="M-15-44l11-8M-15-30l12-8M-15-16l12-8" />
    </>
  ),
  Shopping: (
    <>
      <rect className="la-bg" x="-25" y="-34" width="50" height="64" />
      <path className="la-tint" d="M-29-46h58v13h-58Z" />
      <path strokeWidth="1.4" d="M-17-22q8-2 12 4 6 7 16 7 5 1 5 5h-33Z" />
    </>
  ),
  Rent: (
    <>
      <path strokeWidth="1.6" d="M-3-34q-12-6-10-22M3-34q14-4 12-20" />
      <circle className="la-tint" cx="-14" cy="-70" r="14" />
      <circle className="la-bg" cx="-14" cy="-73" r="5" />
      <path className="la-bg" d="M8-88h20l6 8v24H2v-24Z" />
      <path strokeWidth="1.4" d="M9-70h18M9-63h12" />
      <path d="M-4-56V26M4-52V26M-4 26h8M4-14h8v8H4" />
    </>
  ),
  Bills: (
    <>
      <path className="la-bg" d="M-20-70l6 5 6-5 7 5 7-5 6 5 7-5V30h-39Z" />
      <path className="la-tint" d="M1-58l-11 19h8l-3 15 13-21H0l4-13Z" />
      <path strokeWidth="1.4" d="M-13-14h25M-13-7h18" />
    </>
  ),
  Health: (
    <>
      <path className="la-bg" d="M-17-46h34V30h-34Z" />
      <path className="la-tint" d="M-20-62h40v16h-40Z" />
      <path strokeWidth="1.4" d="M-12-62v16M-4-62v16M4-62v16M12-62v16" />
      <path className="la-tint" strokeWidth="1.4" d="M-4-38h8v8h8v8H4v8h-8v-8h-8v-8h8Z" />
    </>
  ),
  Investment: (
    <>
      <path d="M0-30q-2-20 0-34" />
      <path className="la-tint" d="M0-58q-22 0-24-20 22-2 24 20ZM0-64q0-22 22-24 4 22-22 24Z" />
      <path className="la-bg" d="M-20-32h40l-5 62h-30Z" />
      <path className="la-bg" d="M-23-38h46v11h-46Z" />
    </>
  ),
  Travel: (
    <>
      <path d="M-9-52v-16H9v16" />
      <path className="la-tint" d="M-24-44q0-8 8-8h32q8 0 8 8V30h-48Z" />
      <path strokeWidth="1.4" d="M-14-52V30M14-52V30" />
      <path className="la-bg" strokeWidth="1.4" d="M-7-34H7v14H-7Z" />
    </>
  ),
  OTHER: (
    <>
      <path className="la-bg" d="M-24-40h48V30h-48Z" />
      <path className="la-tint" d="M-28-50h56v13h-56Z" />
      <path d="M-5-50V30M5-50V30M0-50q-20-4-14-16 8-6 14 16ZM0-50q20-4 14-16-8-6-14 16Z" />
    </>
  ),
};
/** A category's drawing; anything without one is a wrapped parcel. */
export const thingFor = (name) => ART[name] ?? ART.OTHER;

export const HANDLES = (
  <>
      <path d="M82 176C58 40 312 40 288 176" />
      <path d="M91 172C72 53 298 53 279 172" />
      <path className="la-bg" d="M174 62h26v14h-26Z" />
      <path d="M394 168q0-62 50-62t50 62" />
      <path d="M401 168q0-54 43-54t43 54" />
  </>
);

export const BAGS = (
  <>
      <path className="la-tint" d="M76 172q0-8 8-8h202q8 0 8 8l4 82q0 8-8 8H80q-8 0-8-8Z" />
      <path strokeWidth="1.4" d="M80 174h210" strokeDasharray="5 4" />
      <path className="la-bg" d="M100 194h170v50q0 8-8 8H108q-8 0-8-8Z" />
      <path className="la-bg" d="M96 186h178v18q0 6-6 6H102q-6 0-6-6Z" />
      <path strokeWidth="1.4" strokeDasharray="5 4" d="M102 204h166M107 246h156" />
      <path className="la-bg" d="M122 184h15v40h-15ZM233 184h15v40h-15Z" />
      <path className="la-tint" d="M119 212h21v13h-21ZM230 212h21v13h-21Z" />
      <path d="M129 212v13M240 212v13" />
      <path strokeWidth="1.4" d="M166 224h38v14h-38ZM172 231h26" />
      <path className="la-bg" d="M348 164H540l8 98H340Z" />
      <path d="M540 164l-18 98M522 262l-10-34 28-64" strokeWidth="1.4" opacity=".6" />
      <path strokeWidth="1.4" strokeDasharray="5 4" d="M352 174h180" />
      <circle className="la-tint" cx="430" cy="216" r="25" />
      <path className="la-bg" strokeWidth="1.6" d="M430 233q-17-14 0-34 17 20 0 34Z" />
      <path strokeWidth="1.4" d="M430 238v-28M430 224l6-6M430 218l-6-6" />
      <path strokeWidth="1.4" d="M351 252h160" />
      <circle cx="394" cy="172" r="3" />
      <circle cx="494" cy="172" r="3" />
  </>
);
