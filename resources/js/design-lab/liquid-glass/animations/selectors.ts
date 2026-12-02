/**
 * `[data-anim]` hooks shared by the components and the GSAP builders.
 * Selector strings resolve inside the gsap.context that useGSAP scopes to the app root.
 */
export const q = (name: string) => `[data-anim="${name}"]`;

export const SEL = {
    blob: q('blob'),
    bud: q('bud'),
    bridge: q('bridge'),
    sheet: q('sheet'),
    grid: q('grid'),
    studioLight: q('bg-studio-b'),
    controlIcons: q('control-icons'),
    menuItems: q('menu-item'),
    pagerIcons: q('pager-icons'),
    closeIcon: q('close-icon'),
    darkGlow: q('bg-dark-glow'),
    flowerPetals: q('flower-petals'),
    scene: (id: string) => q(`bg-${id}`),
};

export const BLURRED = { opacity: 0, filter: 'blur(16px)' };
export const SHARP = { opacity: 1, filter: 'blur(0px)' };
