/**
 * Whether a visit only turns the page of the list that is on screen, or searches it (the same address, another `page` or `search`): the CMS then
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

    // (the page of the list, or what is searched in it: either way the rows are replaced)
    return (
        visit.url.pathname === here.pathname &&
        (visit.url.searchParams.get('page') !== here.searchParams.get('page') ||
            visit.url.searchParams.get('search') !==
                here.searchParams.get('search'))
    );
}
