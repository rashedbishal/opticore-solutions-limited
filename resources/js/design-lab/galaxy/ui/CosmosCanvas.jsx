import { useEffect, useRef } from 'react';
import { Engine } from '../engine/Engine.js';
import { boxActions, usePortfolioStore } from '../store/portfolioStore';
import { signature } from '../content/signature';
import { createLoaderController } from './loaderController';
import { createSignatureController } from './signatureController';

const BASE = '/design-lab/galaxy-assets/';

// The signature layer: liquid-ink filters, the soft zones (behind the intro text and the name) and the pen tip.
// Static markup, so it is written as one string; the controller animates it (src/ui/signatureController.js).
const STROKE =
    'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';
const SIGNATURE_SVG = `
  <defs>
    <filter id="sig-tipblur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.2"/></filter>
    <radialGradient id="sig-glowgrad"><stop offset="0" stop-color="#fff" stop-opacity="0.5"/><stop offset="0.3" stop-color="#fff" stop-opacity="0.14"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <filter id="sig-ink" x="-3%" y="-3%" width="106%" height="106%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="2" seed="7" result="wob"/>
      <feDisplacementMap in="SourceGraphic" in2="wob" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feGaussianBlur in="d" stdDeviation="1.35" result="b"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="21" result="n0"/>
      <feColorMatrix in="n0" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1 0 0 0 0" result="n"/>
      <feComposite in="b" in2="n" operator="arithmetic" k1="0" k2="1" k3="0.24" k4="-0.12" result="bn"/>
      <feColorMatrix in="bn" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 22 -8.4" result="goo"/>
      <feGaussianBlur in="goo" stdDeviation="1.2" result="bleed0"/>
      <feComponentTransfer in="bleed0" result="bleed"><feFuncA type="linear" slope="0.12"/></feComponentTransfer>
      <feComponentTransfer in="goo" result="ink"><feFuncA type="linear" slope="0.44"/></feComponentTransfer>
      <feMerge><feMergeNode in="bleed"/><feMergeNode in="ink"/></feMerge>
    </filter>
    <filter id="sig-soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="3.2"/></filter>
    <filter id="sig-feather" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>
    <mask id="sig-sharp" maskUnits="userSpaceOnUse" x="-500" y="-500" width="3000" height="2000"><rect x="-500" y="-500" width="3000" height="2000" fill="#fff"/><g filter="url(#sig-feather)"><rect class="sig-zone" fill="#000"/><rect class="sig-zone" fill="#000"/></g></mask>
    <mask id="sig-blur" maskUnits="userSpaceOnUse" x="-500" y="-500" width="3000" height="2000"><g filter="url(#sig-feather)"><rect class="sig-zone" fill="#fff"/><rect class="sig-zone" fill="#fff"/></g></mask>
  </defs>
  <g id="sig-rot">
    <path id="sig-stroke" d="${signature.d}" ${STROKE} mask="url(#sig-sharp)" filter="url(#sig-ink)"/>
    <path id="sig-tip" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" filter="url(#sig-tipblur)"/>
    <circle id="sig-glow" r="18" fill="url(#sig-glowgrad)"/>
    <g mask="url(#sig-blur)"><path id="sig-stroke-soft" d="${signature.d}" ${STROKE} filter="url(#sig-soft)" opacity="0.32"/></g>
  </g>`;

// The one React component that owns the 3D engine (decision D5). Everything inside the canvas is imperative, and so
// are the DOM pieces the engine drives every frame: the hover label, the loader and the signature.
export default function CosmosCanvas() {
    const canvasRef = useRef(null);
    const hudRef = useRef(null);
    const hudLabelRef = useRef(null);
    const loaderRef = useRef(null);
    const sigRef = useRef(null);

    useEffect(() => {
        const store = usePortfolioStore.getState();
        const loader = createLoaderController(loaderRef.current);
        const sig = createSignatureController(sigRef.current, signature.d);
        const engine = new Engine(canvasRef.current, {
            baseUrl: BASE,
            // the portrait is framed under the top row, and beside the glass box while one is open (read every frame)
            getLayout: () => ({
                top:
                    document.querySelector('.topbar')?.getBoundingClientRect()
                        .bottom ?? 0,
                box: usePortfolioStore.getState().box
                    ? (document
                          .querySelector('.box')
                          ?.getBoundingClientRect() ?? null)
                    : null,
            }),
            hud: { el: hudRef.current, label: hudLabelRef.current },
            loader,
            signature: sig,
            onReady: store.setCosmos,
            onArrive: boxActions.openFromUrl, // ?open=… waits until the portrait has formed, as on the reference
            onFlags: store.setFlags,
            onNow: store.setNow,
            onOpen: boxActions.openProject,
            onCloseRequest: boxActions.close,
        });
        store.setEngine(engine);
        engine.start().catch((error) => {
            console.error('cosmos engine failed to start', error);
            loaderRef.current?.setAttribute(
                'aria-label',
                'Could not load the work',
            );
        });
        if (import.meta.env.DEV) window.__cosmos = engine; // dev-only handle for QA in the browser console
        return () => {
            engine.dispose();
            loader.dispose();
            sig.dispose();
            usePortfolioStore.getState().setEngine(null);
        };
    }, []);

    return (
        <>
            <svg
                className="sig"
                ref={sigRef}
                viewBox={signature.viewBox}
                aria-hidden="true"
                focusable="false"
                dangerouslySetInnerHTML={{ __html: SIGNATURE_SVG }}
            />
            <canvas
                ref={canvasRef}
                className="cosmos-canvas"
                aria-hidden="true"
            />
            <div className="hud" ref={hudRef} hidden>
                <span ref={hudLabelRef} />
            </div>
            <div className="loader" ref={loaderRef} aria-label="Loading">
                <svg
                    className="ld-mark"
                    viewBox="0 0 454 453"
                    aria-hidden="true"
                >
                    <defs>
                        <mask
                            id="ld-m1"
                            maskUnits="userSpaceOnUse"
                            x="-100"
                            y="-100"
                            width="654"
                            height="653"
                        >
                            <path
                                className="ld-pen"
                                d="M95.4 178.1 A140 140 0 0 1 358.6 273.9 A140 140 0 0 1 95.4 178.1"
                                pathLength="1"
                                strokeWidth="200"
                            />
                        </mask>
                        <mask
                            id="ld-m2"
                            maskUnits="userSpaceOnUse"
                            x="-100"
                            y="-100"
                            width="654"
                            height="653"
                        >
                            <path
                                className="ld-pen"
                                d="M-20 222 L330 222"
                                pathLength="1"
                                strokeWidth="260"
                            />
                        </mask>
                    </defs>
                    <image
                        href={`${BASE}brand/icon-part1.webp`}
                        width="454"
                        height="453"
                        mask="url(#ld-m1)"
                    />
                    <image
                        href={`${BASE}brand/icon-part2.webp`}
                        width="454"
                        height="453"
                        mask="url(#ld-m2)"
                    />
                    <image
                        className="ld-full"
                        href={`${BASE}brand/icon.webp`}
                        width="454"
                        height="453"
                    />
                </svg>
            </div>
        </>
    );
}
