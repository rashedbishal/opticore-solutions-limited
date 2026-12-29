/**
 * The services as the CMS sends them (Category::startServices()). An empty
 * scene or colour is chosen automatically.
 */
export interface Service {
    slug: string;
    name: string;
    line: string;
    scene: string | null;
    color: string | null;
    /** The inner SVG of the service's Lucide icon, from the package itself. */
    icon: string | null;
    items: { slug: string; name: string; line: string }[];
}

/** Brand colours, in the order tiles take them when none is chosen. */
export const THEMES = ['lilac', 'sky', 'purple', 'cloud', 'navy', 'blue'];

export const themeOf = (service: Service, index: number) =>
    service.color ?? THEMES[index % THEMES.length];

/** Who is buying: it decides which price a package shows. Carried in the address as `?for=`. */
export type Customer = 'individual' | 'company';

export const customerFrom = (search: string): Customer | null => {
    const value = new URLSearchParams(search).get('for');

    return value === 'company' || value === 'individual' ? value : null;
};
