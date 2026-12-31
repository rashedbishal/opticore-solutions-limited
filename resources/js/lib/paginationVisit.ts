/**
 * Whether a visit only turns the page of the list that is on screen (the same address, another `page`): the CMS then
 * shows a skeleton over its tables instead of the page spinner.
 */
export function isPaginationVisit(visit: {
    url: URL;
    method: string;
}): boolean {
    if (visit.method.toLowerCase() !== 'get') {
        return false;
    }

    const here = new URL(window.location.href);

    return (
        visit.url.pathname === here.pathname &&
        visit.url.searchParams.get('page') !== here.searchParams.get('page')
    );
}
