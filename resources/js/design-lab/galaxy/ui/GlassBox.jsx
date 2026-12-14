import { useEffect, useMemo, useRef, useState } from 'react';
import { boxActions, usePortfolioStore } from '../store/portfolioStore';
import { AboutView, ContactView, Cta, SelectedView } from './SideViews';

const BASE = '/design-lab/galaxy-assets/';

// A case study is a project with a link (D29: the 6 Selected dummies carry "#"); other projects with the same
// name belong to it. Opening any of them shows the clicked piece first, then the study's other pieces under it.
function useCaseOf(cosmos) {
    return useMemo(() => {
        if (!cosmos) return [];
        const norm = (t) => t.toLowerCase().replace(/[^a-z0-9]/g, '');
        const byName = new Map();
        cosmos.projects.forEach((p, i) => {
            if (p.link) byName.set(norm(p.title), i);
        });
        return cosmos.projects.map((p, i) =>
            p.link ? i : (byName.get(norm(p.title)) ?? -1),
        );
    }, [cosmos]);
}

// anything taller than the usual 4:3 frame (square, portrait) sits in that frame, cropped; wider pieces keep their shape
const isCrop = (m) => m.w > 0 && m.h > 0 && m.w / m.h < 1.3;
const aspectOf = (m) => (isCrop(m) ? 4 / 3 : m.w / m.h);

// copy: a synchronous copy inside the click (works in Safari/iOS and older browsers), then the Clipboard API
function copySync(text) {
    const t = document.createElement('textarea');
    t.value = text;
    t.setAttribute('readonly', '');
    t.style.cssText =
        'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
    document.body.appendChild(t);
    const range = document.createRange();
    range.selectNodeContents(t);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    t.setSelectionRange(0, text.length);
    let ok = false;
    try {
        ok = document.execCommand('copy');
    } catch {
        ok = false;
    }
    t.remove();
    selection.removeAllRanges();
    return ok;
}

function ProjectView({ cosmos, caseOf, project, media, onCopied }) {
    const [copied, setCopied] = useState(false);
    const p = cosmos.projects[project];
    const m = p.media[media] ?? p.media[0];
    const study =
        caseOf[project] >= 0 ? cosmos.projects[caseOf[project]] : null;
    const all = study
        ? [
              m,
              ...(study === p ? p.media : [...p.media, ...study.media]).filter(
                  (x) => x !== m,
              ),
          ]
        : [m];
    const multi = all.length > 1;

    const copyLink = (event) => {
        event.preventDefault();
        const url = `${location.origin}${location.pathname}?work=${m.id}`;
        const done = () => {
            setCopied(true);
            onCopied();
            setTimeout(() => setCopied(false), 2000);
        };
        if (copySync(url)) {
            done();
            return;
        }
        if (navigator.clipboard?.writeText)
            navigator.clipboard
                .writeText(url)
                .then(done, () =>
                    navigator.share
                        ? navigator
                              .share({ url, title: document.title })
                              .catch(() => {})
                        : prompt('Copy this link', url),
                );
        else if (navigator.share)
            navigator.share({ url, title: document.title }).catch(() => {});
        else prompt('Copy this link', url);
    };

    return (
        <section className="view v-project" aria-labelledby="p-title">
            <div className="v-head">
                <button
                    type="button"
                    className="back-link"
                    data-close
                    aria-label="Close"
                    onClick={boxActions.close}
                >
                    <svg
                        className="ic-back"
                        width="14"
                        height="14"
                        viewBox="0 0 14 14"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M8.5 3 4.5 7l4 4" />
                    </svg>
                    <svg
                        className="ic-x"
                        width="14"
                        height="14"
                        viewBox="0 0 14 14"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        aria-hidden="true"
                    >
                        <path d="M3.5 3.5l7 7M10.5 3.5l-7 7" />
                    </svg>
                    <span>Close</span>
                </button>
                <div className="v-acts">
                    <button
                        type="button"
                        className={`back-link copy-link${copied ? 'done' : ''}`}
                        aria-label="Copy a link to this work"
                        onClick={copyLink}
                    >
                        <svg
                            width="14"
                            height="14"
                            viewBox="0 0 14 14"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <path d="M6 8a2.6 2.6 0 0 0 3.7 0l2-2a2.6 2.6 0 0 0-3.7-3.7l-.6.6" />
                            <path d="M8 6a2.6 2.6 0 0 0-3.7 0l-2 2A2.6 2.6 0 0 0 6 11.7l.6-.6" />
                        </svg>
                        <span>{copied ? 'Link copied' : 'Copy link'}</span>
                    </button>
                    {study && (
                        <a
                            className="link"
                            href={study.link}
                            target="_blank"
                            rel="noopener"
                        >
                            Read the case study
                        </a>
                    )}
                </div>
            </div>
            <div
                className={`p-scroll p-fit${multi ? 'multi' : ''}`}
                style={{ '--ar': String(aspectOf(m) || 4 / 3) }}
            >
                <p className="p-kind">
                    <span>{p.kind}</span>
                    <span className="p-count">
                        {multi ? `${all.length} pieces` : ''}
                    </span>
                </p>
                <h2 id="p-title">{p.title}</h2>
                <p className="desc">{p.description}</p>
                <ul className="tags">
                    {p.tags.map((t) => (
                        <li key={t}>{t}</li>
                    ))}
                </ul>
                <div className="stage">
                    <div className="gallery">
                        {all.map((x, n) => (
                            <figure
                                key={`${x.id}-${n}`}
                                className={isCrop(x) ? 'crop' : undefined}
                            >
                                <img
                                    src={`${BASE}${x.src}`}
                                    alt=""
                                    decoding="async"
                                    loading={n ? 'lazy' : undefined}
                                    onLoad={(e) =>
                                        e.currentTarget.classList.add('in')
                                    }
                                />
                            </figure>
                        ))}
                    </div>
                </div>
                <Cta />
            </div>
        </section>
    );
}

// The glass box on the left. The side views (Selected, About, Contact) stay mounted and are shown by data-view, so
// a half-written brief survives closing; a project keeps its content while the box fades out, then lets it go.
export default function GlassBox() {
    const cosmos = usePortfolioStore((s) => s.cosmos);
    const box = usePortfolioStore((s) => s.box);
    const caseOf = useCaseOf(cosmos);
    const [shown, setShown] = useState(null);
    const [toast, setToast] = useState(false);
    const toastTimer = useRef(0);

    // remember the last opened content (adjusted during render), and let it go 700 ms after the box closes
    if (box && box !== shown) setShown(box);
    useEffect(() => {
        if (box) return undefined;
        const id = setTimeout(() => setShown(null), 700);
        return () => clearTimeout(id);
    }, [box]);

    // phones (P10): the box is a sheet along the bottom; a single piece makes it only as tall as the piece needs
    // (never taller than the screen); a case study keeps the full height and scrolls
    const boxRef = useRef(null);
    useEffect(() => {
        const el = boxRef.current;
        if (!el) return undefined;
        const fit = () => {
            el.style.height = '';
            if (box?.view !== 'project' || innerWidth > 860) return;
            const scroll = el.querySelector('.v-project .p-fit'),
                stage = el.querySelector('.v-project .stage');
            const ar = scroll
                ? parseFloat(scroll.style.getPropertyValue('--ar'))
                : 0;
            if (!stage || !ar || scroll.classList.contains('multi')) return;
            const r = stage.getBoundingClientRect(),
                need = Math.min(r.height, r.width / ar);
            el.style.height = `${Math.round(el.getBoundingClientRect().height - (r.height - need))}px`;
        };
        const id = requestAnimationFrame(fit);
        addEventListener('resize', fit);
        return () => {
            cancelAnimationFrame(id);
            removeEventListener('resize', fit);
        };
    }, [box]);

    const onCopied = () => {
        setToast(true);
        clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(false), 1800);
    };

    const content = box ?? shown;
    return (
        <>
            <aside
                className="box"
                ref={boxRef}
                data-view={box ? box.view : 'closed'}
                aria-hidden={!box}
            >
                {cosmos && content?.view === 'project' && (
                    <ProjectView
                        key={`${content.project}-${content.media}`}
                        cosmos={cosmos}
                        caseOf={caseOf}
                        project={content.project}
                        media={content.media}
                        onCopied={onCopied}
                    />
                )}
                <SelectedView cosmos={cosmos} />
                <AboutView cosmos={cosmos} />
                <ContactView open={box?.view === 'contact'} />
            </aside>
            <div className={`copy-toast${toast ? 'on' : ''}`} role="status">
                Link copied
            </div>
        </>
    );
}
