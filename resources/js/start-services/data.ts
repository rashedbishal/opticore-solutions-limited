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
    items: {
        slug: string;
        name: string;
        line: string;
        /** The sub category's thumbnail (CMS: Sub Categories). */
        image?: string | null;
    }[];
}

/** Brand colours, in the order tiles take them when none is chosen. */
export const THEMES = ['lilac', 'sky', 'purple', 'cloud', 'navy', 'blue'];

export const themeOf = (service: Service, index: number) =>
    service.color ?? THEMES[index % THEMES.length];
