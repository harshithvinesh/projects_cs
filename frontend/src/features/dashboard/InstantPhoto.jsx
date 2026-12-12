// The Latest purchase as a taped-on instant photo (demo: docs/design/mood-demos/six-more.html, idea 5):
// the purchase's category drawn in ink on a soft film colour, with the date written under it. A purchase
// this device hasn't shown yet starts dark and grey and slowly develops (per account; the demo per tab).
// Effects off or reduced motion: the photo is simply there.
import { useEffect, useState } from 'react';
import { Car, HeartPulse, House, Package, Receipt, ShoppingBag, TrendingUp, Utensils } from 'lucide-react';
import { useCurrentUser } from '../../app/useAuth';
import { effectsAllowed } from '../../lib/celebrate';
import './instantPhoto.css';

// Category icon names (backend/src/lib/defaultCategories.js) → the ink drawing in the photo.
const DRAWINGS = {
  utensils: Utensils,
  home: House,
  car: Car,
  receipt: Receipt,
  'shopping-bag': ShoppingBag,
  'heart-pulse': HeartPulse,
  'trending-up': TrendingUp,
};
// Soft film colours [top-left, bottom-right]; one per category name, so it stays the same.
const FILM = [
  ['#e2b37f', '#b9794a'],
  ['#b7cfa6', '#7aa07c'],
  ['#a9bddc', '#6f84b2'],
  ['#e5a99a', '#b56a5c'],
  ['#d9c88a', '#a8924c'],
  ['#c3b2d9', '#8a76ab'],
];
const shortDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

function film(name = '') {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FILM[h % FILM.length];
}

function seenStore(userId, isDemo) {
  if (!userId) return null;
  const store = isDemo ? sessionStorage : localStorage;
  const key = `kym:photo:${userId}`;
  return { get: () => store.getItem(key), set: (v) => store.setItem(key, v) };
}

export default function InstantPhoto({ purchase }) {
  const { data: user } = useCurrentUser();
  const userId = user?.id;
  const isDemo = Boolean(user?.isDemo);
  // Decided once per purchase shown: develop if this device hasn't seen this one yet.
  const [develop] = useState(() => effectsAllowed() && seenStore(userId, isDemo)?.get() !== purchase.id);

  // Remember it once it has developed (the Overview can remount cards while it loads, and a remount
  // shouldn't count as seen).
  useEffect(() => {
    const mark = () => seenStore(userId, isDemo)?.set(purchase.id);
    if (!develop) return mark();
    const t = setTimeout(mark, 4300);
    return () => clearTimeout(t);
  }, [develop, userId, isDemo, purchase.id]);

  const Drawing = DRAWINGS[purchase.category?.icon] || Package;
  const [a, b] = film(purchase.category?.name || purchase.title);

  return (
    <figure className={`photo${develop ? ' photo--develop' : ''}`} aria-hidden="true">
      <span className="photo__tape" />
      <span className="photo__img" style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}>
        <Drawing size={42} strokeWidth={1.5} />
      </span>
      <figcaption className="photo__cap">{shortDate.format(new Date(purchase.date))}</figcaption>
    </figure>
  );
}
