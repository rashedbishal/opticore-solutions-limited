import { siteCopy } from '../content/siteCopy';
import { flightActions, usePortfolioStore } from '../store/portfolioStore';

// The intro: the lead on the left and the call to action on the right, above the big name along the bottom.
// It steps away as you fly in (body.away). The name is the Opticore wordmark (decisions D13, D26).
export default function Hero() {
    const hidden = usePortfolioStore((s) => s.away || !!s.box); // body.away / body.boxed hide it: inert then (D40)
    return (
        <section className="hero" id="intro" inert={hidden}>
            <div className="hero-row">
                <p className="lead">{siteCopy.lead}</p>
                <button
                    type="button"
                    className="start"
                    onClick={flightActions.explore}
                >
                    <span>{siteCopy.explore}</span>
                    <i aria-hidden="true">
                        <svg
                            width="14"
                            height="14"
                            viewBox="0 0 14 14"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M7 2v10M3 8l4 4 4-4" />
                        </svg>
                    </i>
                </button>
            </div>
            <h1 className="bigname" aria-label={siteCopy.brandName}>
                <img
                    className="namesvg"
                    src="/design-lab/galaxy-assets/brand/wordmark.webp"
                    alt=""
                />
            </h1>
        </section>
    );
}
