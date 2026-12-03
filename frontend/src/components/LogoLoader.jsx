import './LogoLoader.css';

// The KYM mark. K, Y and M rise, then the dot falls like a drop and ripples.
// - Default: a full-screen intro (~2.5 s) that fades away and calls onDone. Click to skip.
// - loop: an in-place loading indicator; the drop keeps falling and rippling until it unmounts.
export default function LogoLoader({ onDone, loop = false, label = 'Loading' }) {
  return (
    <div
      className={`kl ${loop ? 'kl--loop' : ''}`}
      role={loop ? 'status' : 'presentation'}
      aria-label={loop ? label : undefined}
      onClick={loop ? undefined : onDone}
      onAnimationEnd={(e) => {
        if (!loop && e.animationName === 'kl-out') onDone?.();
      }}
    >
      <div className="kl__mark" aria-hidden={loop || undefined}>
        {['K', 'Y', 'M'].map((letter, i) => (
          <span key={letter} className="kl__mask">
            <span className="kl__letter" style={{ '--i': i }}>
              {letter}
            </span>
          </span>
        ))}
        <span className="kl__drop">
          <i className="kl__dot" />
          <svg className="kl__rings" viewBox="-50 -50 100 100" aria-hidden="true">
            <ellipse rx="10" ry="4" style={{ '--i': 0 }} />
            <ellipse rx="10" ry="4" style={{ '--i': 1 }} />
            <ellipse rx="10" ry="4" style={{ '--i': 2 }} />
          </svg>
        </span>
      </div>
      <p className="kl__words" aria-hidden="true">
        <span>Know</span>
        <span>Your</span>
        <span>Money</span>
      </p>
      {!loop && <span className="kl__line" aria-hidden="true" />}
    </div>
  );
}
