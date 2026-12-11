// The small mark for each mood (SVG inside a 24 × 24 box, stroke or fill in currentColor):
// in the nav's tint marker and on the Quick add receipt.
export const SEASON = {
  rainy: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11Z" fill="currentColor"/>',
  sunny: '<circle cx="12" cy="12" r="4.5" fill="currentColor"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3 19 19M5 19l1.7-1.7M17.3 6.7 19 5"/>',
  spring: [0, 72, 144, 216, 288].map((a) => `<ellipse cx="12" cy="6.5" rx="3" ry="4" fill="currentColor" stroke="none" transform="rotate(${a} 12 12)"/>`).join(''),
  autumn: '<path d="M12 19C4 15 5 7 12 2c7 5 8 13 0 17Z" fill="currentColor"/><path d="M12 19v4"/>',
  winter: '<path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17"/>',
  night: '<path d="M14 3a9 9 0 1 0 7 13A8 8 0 0 1 14 3Z" fill="currentColor"/>',
  classic: '<path d="M12 4c4 0 7 2.5 7 6.5 0 3-1.5 4-1 6.5.4 2-1.5 3.5-4 3-2-.4-2.5-2-5-2-3 0-5-2-5-5 0-5 4-9 8-9Z" fill="currentColor"/>',
};
