// K, Y and M rise into place, then the dot falls like a drop, hits the line and ripples outwards
// before the page shows through. About 2 s; click to skip. Styles in welcome.css (.kl).
export default function LogoLoader({ onDone }) {
  return (
    <div
      className="kl"
      role="presentation"
      onClick={onDone}
      onAnimationEnd={(e) => {
        if (e.animationName === 'kl-out') onDone();
      }}
    >
      <div className="kl__mark" aria-label="KYM">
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
      <p className="kl__words">
        <span>Know</span>
        <span>Your</span>
        <span>Money</span>
      </p>
      <span className="kl__line" aria-hidden="true" />
    </div>
  );
}
