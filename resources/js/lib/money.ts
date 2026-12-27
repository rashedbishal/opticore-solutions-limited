/** An amount as people read it: 1365152.9 → 1,365,152.90. Whole numbers may leave the cents out. */
export const money = (amount: string | number, cents = 2) =>
    Number.isFinite(Number(amount))
        ? Number(amount).toLocaleString('en-US', {
              minimumFractionDigits: cents,
              maximumFractionDigits: 2,
          })
        : '—';

/** A day as people read it: 27 Dec 2026. */
export const shortDate = (value: string) =>
    new Date(value).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
