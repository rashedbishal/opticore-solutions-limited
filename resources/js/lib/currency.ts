import { useSyncExternalStore } from 'react';

/**
 * Prices are kept in taka (BDT). A visitor may look at them in US dollars instead: the dollar amount is the price divided
 * by the rate (BDT per one dollar) that the server hands to the page. The choice is one for the whole site, remembered in
 * the browser, and every price on the page follows it. Without a rate only taka can be shown.
 */
export type Currency = 'BDT' | 'USD';

const KEY = 'osl-currency';
const listeners = new Set<() => void>();

const stored = (): Currency => {
    try {
        return window.localStorage.getItem(KEY) === 'USD' ? 'USD' : 'BDT';
    } catch {
        return 'BDT';
    }
};

const subscribe = (onChange: () => void) => {
    listeners.add(onChange);
    // (another tab changed the choice)
    window.addEventListener('storage', onChange);

    return () => {
        listeners.delete(onChange);
        window.removeEventListener('storage', onChange);
    };
};

/**
 * The chosen currency and a way to change it. The server and the first paint always start on BDT; the remembered choice is
 * applied as soon as the page is in the browser.
 */
export function useCurrency(
    rate: number | null,
): [Currency, (next: Currency) => void] {
    const chosen = useSyncExternalStore<Currency>(
        subscribe,
        stored,
        () => 'BDT',
    );
    const choose = (next: Currency) => {
        try {
            window.localStorage.setItem(KEY, next);
        } catch {
            // (a browser that keeps nothing: the choice then lasts only until the page is left)
        }

        listeners.forEach((notify) => notify());
    };

    return [rate !== null && rate > 0 ? chosen : 'BDT', choose];
}

/** The number in a price given as text ("3500", "৳3,500.50"), or null when it is not a plain amount. */
export const amountOf = (price: string | number | null | undefined) => {
    const digits = String(price ?? '').replace(/[,৳$\s]/g, '');

    return /^\d+(\.\d+)?$/.test(digits) ? Number(digits) : null;
};

/** ৳3,500, ৳3,500.50 or, from a lakh up, ৳10,00,000 (the grouping people in Bangladesh read; en-IN groups the same way) */
export const formatBdt = (amount: number) =>
    `৳${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** $27.95 */
export const formatUsd = (amount: number) =>
    `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** A price kept in taka, written in the chosen currency. */
export const formatPrice = (
    bdt: number,
    currency: Currency,
    rate: number | null,
) =>
    currency === 'USD' && rate !== null && rate > 0
        ? formatUsd(bdt / rate)
        : formatBdt(bdt);
