import { useEffect, useLayoutEffect, useRef } from 'react';
import { penDraw, penPrepare, penReset } from './penDraw.js';

/**
 * Draw an SVG chart by pen the first time it comes into view (PRD F30). drawKey: draw again when it
 * changes (e.g. Monthly ↔ FY). Hides the marks before paint so nothing flashes in first.
 */
export function usePenDraw(svgRef, drawKey, options) {
  const ready = useRef(false);
  useLayoutEffect(() => {
    ready.current = penPrepare(svgRef.current);
  }, [svgRef, drawKey]);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !ready.current) return undefined;
    let stop = null;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        stop = penDraw(svg, options);
      },
      { threshold: 0.35 },
    );
    io.observe(svg);
    return () => {
      io.disconnect();
      if (stop) stop();
      else penReset(svg);
    };
    // options is a plain settings object; drawing again is keyed on drawKey only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [svgRef, drawKey]);
}
