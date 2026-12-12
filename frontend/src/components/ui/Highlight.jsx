// A highlighter swipe in the mood's tint behind an amount (the week's biggest spend). It swipes on when
// it first shows; with effects off or reduced motion it's simply there.
import { useState } from 'react';
import { effectsAllowed } from '../../lib/celebrate';
import './highlight.css';

export default function Highlight({ children }) {
  const [swipe] = useState(effectsAllowed);
  return <span className={`hl${swipe ? ' hl--swipe' : ''}`}>{children}</span>;
}

/** The small handwritten note that goes with it. */
export function HighlightNote() {
  return <span className="hl-note">biggest this week</span>;
}
