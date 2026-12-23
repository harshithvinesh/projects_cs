const { z } = require('zod');

// Widgets the Overview board knows. Keep in sync with frontend/src/features/dashboard/board/layout.js.
const WIDGET_IDS = ['budget', 'earned', 'spent', 'saved', 'bars', 'heat', 'dues', 'todo', 'latest', 'recent', 'topcats', 'yoy', 'tds', 'target', 'saving', 'subs', 'loans', 'work'];
const COLS = 12;

const widgetId = z.enum(WIDGET_IDS);
const int = (min, max) => z.number().int().min(min).max(max);

const layoutItem = z
  .object({ id: widgetId, x: int(0, COLS - 1), y: int(0, 500), w: int(1, COLS), h: int(1, 12) })
  .strict()
  .refine((i) => i.x + i.w <= COLS, { message: `x + w must be at most ${COLS}`, path: ['w'] });

// { v: 1–7, desktop: [{ id, x, y, w, h }], phone: [id] | null } — see the editable Overview spec §5.5.
const layoutBody = z
  .object({
    v: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6), z.literal(7)]), // 1 = before the Budget card, 2 = before the Target card, 3 = before Saving for, 4 = before Subscriptions, 5 = before Loans, 6 = before Work (an older open tab)
    desktop: z.array(layoutItem).max(30),
    phone: z.array(widgetId).max(30).nullable(),
  })
  .strict()
  .superRefine((layout, ctx) => {
    const ids = layout.desktop.map((i) => i.id);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: 'custom', path: ['desktop'], message: 'Each widget can appear only once' });
    }
    if (layout.phone) {
      const phone = [...layout.phone].sort();
      const desktop = [...new Set(ids)].sort();
      if (phone.length !== desktop.length || phone.some((id, i) => id !== desktop[i])) {
        ctx.addIssue({ code: 'custom', path: ['phone'], message: 'Phone order must list the same widgets as the desktop layout' });
      }
    }
  });

module.exports = { WIDGET_IDS, layoutBody };
