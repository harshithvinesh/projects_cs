import { ROLES } from '../../lib/roles';
import './roles.css';

// Each role's belongings on one desk line (demo: docs/design/mood-demos/roles.html, Desk), drawn 120 × 100 and
// standing on y = 98. Pencil until picked, then inked, with .t coloured in the mood's tint and .nod moving once.
const ART = {
  STUDENT: (
    <>
      <path className="t" d="M20 98V50c0-15 9-23 24-23s24 8 24 23v48Z" />
      <path className="nod" d="M36 27v-6a8 8 0 0 1 16 0v6" />
      <path d="M29 98V74a4 4 0 0 1 4-4h22a4 4 0 0 1 4 4v24M29 81h30M44 81v6M32 48c4-5 20-5 24 0" />
      <path className="bg" d="M75 86h36v12H75a6 6 0 0 1 0-12Z" />
      <path d="M111 89H77M111 94H77" />
      <path className="t" d="M80 74h28v12H80a6 6 0 0 1 0-12Z" />
      <path d="M83 74V63h22v11M89 63v11" />
    </>
  ),
  FREELANCER: (
    <>
      <rect className="bg" x="16" y="38" width="68" height="46" rx="4" />
      <rect className="t" x="22" y="44" width="56" height="34" rx="1.5" />
      <path className="bg" d="M8 88h84l-4 10H12Z" />
      <path d="M42 92h16M29 69l9-9 8 6 15-14M54 52h7v7" />
      <path className="bg" d="M97 76h15v16a6 6 0 0 1-6 6h-3a6 6 0 0 1-6-6Z" />
      <path d="M112 80h2a4.5 4.5 0 0 1 0 9h-2" />
      <path className="nod" d="M101 70c-3-4 3-6 0-10M108 70c-3-4 3-6 0-10" />
    </>
  ),
  SALARIED: (
    <>
      <g className="nod">
        <path d="M22 6l17 34L56 6" />
        <rect className="bg" x="16" y="40" width="46" height="54" rx="5" />
        <path d="M34 46h10M29 88h20" />
        <circle className="t" cx="39" cy="61" r="7" />
        <path className="t" d="M26 82c1-9 6-12 13-12s12 3 13 12Z" />
      </g>
      <path className="bg" d="M74 84h36v10a4 4 0 0 1-4 4H78a4 4 0 0 1-4-4Z" />
      <path className="t" d="M74 70h36v14H74Z" />
      <path className="bg" d="M74 70v-8a5 5 0 0 1 5-5h26a5 5 0 0 1 5 5v8Z" />
      <path d="M80 57v-6a12 8 0 0 1 24 0v6M71 66v22M113 66v22" />
    </>
  ),
  INVESTOR: (
    <>
      <path className="bg" d="M33 74h36l-5 24H38Z" />
      <path className="t" d="M29 65h44v10H29Z" />
      <g className="nod">
        <path d="M51 65c-2-14 2-22 0-34M51 50c-9-1-17-6-21-15M51 44c9-1 17-7 20-17" />
        <path className="bg" d="M51 31c-8-6-7-17 0-25 7 8 8 19 0 25ZM30 35c-9 1-15-4-18-12 9-1 16 4 18 12ZM71 27c0-9 6-15 15-16 0 9-6 16-15 16Z" />
        <circle className="t" cx="36" cy="50" r="6" />
        <circle className="t" cx="67" cy="45" r="7" />
      </g>
      <path className="bg" d="M82 76v18c0 5 32 5 32 0V76" />
      <path d="M82 82c0 5 32 5 32 0M82 88c0 5 32 5 32 0" />
      <ellipse className="t" cx="98" cy="76" rx="16" ry="4" />
    </>
  ),
};

/** Four toggles on one desk line; several can be on. value: role ids, onChange(next ids). */
export default function RolePicker({ value, onChange, disabled = false }) {
  const toggle = (id) => onChange(ROLES.map((r) => r.id).filter((r) => (r === id ? !value.includes(r) : value.includes(r))));
  return (
    <div className="roles">
      <div className="roles-desk" role="group" aria-label="Who are you?">
        {ROLES.map((r) => (
          <button key={r.id} type="button" className="role" aria-pressed={value.includes(r.id)} disabled={disabled} onClick={() => toggle(r.id)}>
            <svg className="role__art" viewBox="0 0 120 100" aria-hidden="true">
              {ART[r.id]}
            </svg>
            <span className="role__name">{r.name}</span>
            <small className="role__line">{r.line}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
