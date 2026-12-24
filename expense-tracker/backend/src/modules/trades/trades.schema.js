const { z } = require('zod');
const { id, paise } = require('../../lib/common');
const { istDayKey } = require('../../lib/dates');
const { amountOf } = require('../../lib/trades');

const MAX_PAISE = 2_000_000_000; // ₹2 crore a trade, like a transaction

const createBody = z
  .object({
    holdingId: id.optional(), // or a name: an existing holding's, or a new one's
    name: z.string().trim().min(1, 'What did you buy?').max(60).optional(),
    kind: z.enum(['STOCK', 'FUND', 'ETF', 'GOLD', 'OTHER']).default('STOCK'),
    side: z.enum(['BUY', 'SELL']),
    quantityMilli: z.number().int().positive('Enter how many').max(1_000_000_000, 'At most 10 lakh units a trade'),
    pricePaise: paise,
    chargesPaise: z.number().int().min(0).max(MAX_PAISE).default(0),
    date: z.coerce
      .date()
      .min(new Date('1990-01-01'), 'Check the year')
      .refine((d) => istDayKey(d) <= istDayKey(new Date()), "The date can't be in the future"),
  })
  .refine((b) => b.holdingId || b.name, { path: ['name'], message: 'What did you buy?' })
  .refine((b) => amountOf(b.quantityMilli, b.pricePaise) >= 1, { path: ['pricePaise'], message: 'That comes to nothing' })
  .refine((b) => amountOf(b.quantityMilli, b.pricePaise) <= MAX_PAISE, { path: ['pricePaise'], message: 'A trade can be up to ₹2 crore' });

const priceBody = z.object({ pricePaise: paise });

module.exports = { createBody, priceBody };
