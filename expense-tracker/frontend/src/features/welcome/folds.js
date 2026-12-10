// How far each folded page is open, from where it would sit on screen if everything were open.
// boxes: [{ top, height }]. Returns per page: open (0–1), the angle of its two halves, and how far
// up it moves because pages above are still folded; plus the total still folded.
export function foldStates(boxes, screen) {
  let folded = 0;
  const states = boxes.map(({ top, height }) => {
    const up = folded;
    const open = Math.min(1, Math.max(0, (screen * 0.74 - (top - up)) / (height * 1.2)));
    folded += height * (1 - open);
    return { open, up, angle: (Math.acos(open) * 180) / Math.PI };
  });
  return { states, folded };
}
