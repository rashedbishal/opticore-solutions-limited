/**
 * For requests made outside Inertia (a file download, say) that the server answers with "confirm your password":
 * `PasswordConfirmModal`, mounted by the layouts, takes the password and then runs `retry`.
 */
let show: ((retry: () => void) => void) | null = null;

export function onPasswordNeeded(handler: typeof show) {
    show = handler;
}

export const confirmPasswordThen = (retry: () => void) => show?.(retry);
