import { useEffect, useRef } from "react";
import { useMood } from "../../app/useMood";
import { createJar } from "../../lib/seasonJar";
import "./seasonJar.css";

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * The mood's jar on a Saving for item (src/lib/seasonJar.js). It fills to saved ÷ price; a bigger
 * amount drops the season in, Bought pours it out, anything else (an undo, a first show) just shows.
 */
export default function SeasonJar({ id, frac, bought }) {
  const { mood, effects } = useMood();
  const svgRef = useRef(null);
  const jarRef = useRef(null);
  const shown = useRef(null);
  const animate = effects && !reducedMotion();
  const target = bought ? 0 : Math.min(1, frac);

  useEffect(() => {
    const jar = createJar(svgRef.current, { mood, id });
    jarRef.current = jar;
    shown.current = null;
    return () => jar.destroy();
  }, [mood, id]);

  useEffect(() => {
    const jar = jarRef.current;
    const prev = shown.current;
    shown.current = { target, bought };
    if (!jar) return;
    if (prev && animate && bought && !prev.bought) jar.pour();
    else if (prev && animate && !bought && !prev.bought && target > prev.target) jar.fill(target);
    else jar.set(target, animate);
  }, [mood, id, target, bought, animate]);

  return <svg ref={svgRef} className={`season-jar${animate ? "" : " season-jar--still"}`} aria-hidden="true" />;
}
