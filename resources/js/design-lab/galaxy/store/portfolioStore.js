import { create } from 'zustand';
import { siteCopy } from '../content/siteCopy';

// UI state. The engine owns everything per-frame; it reports only discrete changes here
// (see Engine callbacks), so React re-renders a handful of times per second at most.
export const usePortfolioStore = create((set) => ({
    engine: null, // the running Engine (actions below call into it)
    cosmos: null, // the loaded cosmos.json (read-only)
    away: false, // flown off the portrait a little (dist > 8): the hero steps away
    far: false, // properly flying (dist > 60, not rewinding): the fly bar shows
    nowK: -1, // the lane piece still ahead of you (unbounded; ordinal = k mod works + 1)
    laneMax: -1, // the furthest lane piece reached (drives "N of M works")
    box: null, // the open glass box: { view: "project", project, media } | { view: "selected" | "about" | "contact" } | null

    setEngine: (engine) => set({ engine }),
    setCosmos: (cosmos) => set({ cosmos }),
    setFlags: (flags) => set(flags),
    setNow: (nowK) =>
        set((state) => ({ nowK, laneMax: Math.max(state.laneMax, nowK) })),
    setBox: (box) => set({ box }),
}));

// every work has a stable link: ?work=<media id>
function setUrl(id) {
    try {
        const url = new URL(location.href);
        if (id) url.searchParams.set('work', id);
        else url.searchParams.delete('work');
        history.replaceState(null, '', url);
    } catch {
        /* URL updates are best-effort */
    }
}

// work that doesn't change what you see waits until the click has been painted (keeps taps feeling instant)
const afterPaint = (fn) => requestAnimationFrame(() => setTimeout(fn, 0));

export const boxActions = {
    openProject(project, media) {
        const { cosmos, setBox } = usePortfolioStore.getState();
        if (!cosmos) return;
        const p = cosmos.projects[project],
            m = p.media[media] ?? p.media[0];
        setBox({ view: 'project', project, media });
        afterPaint(() => {
            setUrl(m.id);
            document.title = `${p.title} · ${siteCopy.brandName}`;
        });
    },
    // the side views share the box; their nav link toggles them
    // the top-bar links toggle their view; the phone menu (toggle = false) always opens it
    openSide(view, toggle = true) {
        const { box, setBox } = usePortfolioStore.getState();
        if (box?.view === view) {
            if (toggle) boxActions.close();
            return;
        }
        const wasProject = box?.view === 'project';
        setBox({ view });
        if (wasProject)
            afterPaint(() => {
                setUrl('');
                document.title = siteCopy.brandName;
            });
    },
    // ?open=about|contact|selected: open that view once the portrait has formed, and drop the parameter
    openFromUrl() {
        const view = new URLSearchParams(location.search).get('open');
        if (!['about', 'contact', 'selected'].includes(view)) return;
        try {
            const url = new URL(location.href);
            url.searchParams.delete('open');
            history.replaceState(null, '', url);
        } catch {
            /* best-effort */
        }
        setTimeout(() => boxActions.openSide(view), 1800);
    },
    close() {
        const { box, setBox } = usePortfolioStore.getState();
        if (!box) return;
        setBox(null);
        if (box.view === 'project')
            afterPaint(() => {
                setUrl('');
                document.title = siteCopy.brandName;
            });
    },
};

export const flightActions = {
    explore: () => {
        boxActions.close();
        usePortfolioStore.getState().engine?.explore();
    },
    work: () => {
        boxActions.close();
        usePortfolioStore.getState().engine?.work();
    },
    home: () => {
        boxActions.close();
        usePortfolioStore.getState().engine?.backToPortrait();
    },
    flyTo: (project) => {
        boxActions.close();
        usePortfolioStore.getState().engine?.flyToProject(project);
    },
};
