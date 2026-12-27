import { useSyncExternalStore } from 'react';

const never = () => () => {};

/**
 * False in the server's HTML, true once React runs the page. Forms with a
 * password keep their button off until then: a form sent earlier is sent by the
 * browser itself, which would put the password in the address.
 */
export default function useHydrated(): boolean {
    return useSyncExternalStore(
        never,
        () => true,
        () => false,
    );
}
