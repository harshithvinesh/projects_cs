// Hover / focus effect for the important blocks: two waves roll up from the bottom, one after the
// other, turning the block from black to white while its label flips over. Pure CSS (welcome.css).
const WAVE = 'M0 12 Q 12.5 0 25 12 T 50 12 T 75 12 T 100 12 T 125 12 T 150 12 T 175 12 T 200 12 V100 H0 Z';

export default function Tide({ as: Tag = 'div', className = '', children, ...props }) {
  return (
    <Tag className={`tide ${className}`} {...props}>
      <span className="tide__waves" aria-hidden="true">
        <span className="tide__wave tide__wave--a">
          <svg viewBox="0 0 200 100" preserveAspectRatio="none">
            <path d={WAVE} />
          </svg>
        </span>
        <span className="tide__wave tide__wave--b">
          <svg viewBox="0 0 200 100" preserveAspectRatio="none">
            <path d={WAVE} />
          </svg>
        </span>
      </span>
      {children}
    </Tag>
  );
}
