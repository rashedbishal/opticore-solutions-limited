/**
 * Start Now shows this page inside a frame on the home page and keeps it there (no reload), see
 * resources/js/new-home/parts/serviceModal.js. Inside the frame the page tells the home page where it is, so the address bar and the
 * title follow it, and the links that leave these pages open in the whole window.
 */
export const framed = () =>
    typeof window !== 'undefined' && window.self !== window.top;

/** For a plain link that leaves the services pages (the home page, the contact page, all prices). */
export const leaves = () => (framed() ? '_top' : undefined);

export const reportPath = () => {
    if (!framed()) {
        return;
    }

    // (after the page's own title has been set)
    window.setTimeout(
        () =>
            window.parent.postMessage(
                {
                    osl: 'path',
                    path: window.location.pathname,
                    title: document.title,
                },
                window.location.origin,
            ),
        60,
    );
};
