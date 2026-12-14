import { siteCopy } from '../content/siteCopy';
import {
    boxActions,
    flightActions,
    usePortfolioStore,
} from '../store/portfolioStore';

const fmt = (n) => n.toLocaleString('en');

// While flying (body.far): the piece in front of you on the left, the count and the way back on the right.
// The ordinal counts lane pieces (every image is one, decision D18); after a full pass it reads "Round 2" etc.
export default function FlyBar() {
    const cosmos = usePortfolioStore((s) => s.cosmos);
    const nowK = usePortfolioStore((s) => s.nowK);
    const laneMax = usePortfolioStore((s) => s.laneMax);
    const far = usePortfolioStore((s) => s.far);

    let ordinal = '',
        title = '',
        sub = '',
        counter = '',
        open = null;
    if (cosmos) {
        const L = cosmos.seq.length;
        counter =
            laneMax + 1 >= L
                ? `All ${fmt(L)} works seen`
                : `${fmt(Math.max(0, laneMax + 1))} of ${fmt(L)} works`;
        if (nowK >= 0) {
            const project =
                cosmos.projects[cosmos.images[cosmos.seq[nowK % L]][0]];
            const round = Math.floor(nowK / L) + 1;
            ordinal = String((nowK % L) + 1).padStart(3, '0');
            title = project.title;
            sub = [project.kind, round > 1 ? `Round ${round}` : '']
                .filter(Boolean)
                .join('  ·  ');
            const [pi, mi] = cosmos.images[cosmos.seq[nowK % L]];
            open = () => boxActions.openProject(pi, mi);
        }
    }

    return (
        // inert while hidden (D40): no keyboard focus on invisible controls
        <div className="flybar" inert={!far}>
            {/* the caption opens the piece it names */}
            <button
                className="now"
                type="button"
                aria-live="polite"
                onClick={open ?? undefined}
            >
                <span className="now-i">{ordinal}</span>
                <span className="now-txt">
                    <span className="now-t">{title}</span>
                    <span className="now-s">{sub}</span>
                </span>
            </button>
            <div className="flyright">
                <span>{counter}</span>
                <button id="back" type="button" onClick={flightActions.home}>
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
                        <path d="M2.5 3v3h3" />
                        <path d="M2.8 6A4.5 4.5 0 1 1 3.6 9.6" />
                    </svg>
                    {siteCopy.backHome}
                </button>
            </div>
        </div>
    );
}
