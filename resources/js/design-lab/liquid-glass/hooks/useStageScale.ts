import { useEffect, useState } from 'react';
import { STAGE_H } from '../animations/shapes';

// The widest element (the glass sheet) is ~1410 px, so narrow screens fit that
// instead of the full 1839 px frame and let the empty edges crop.
const SAFE_W = 1500;

function computeScale() {
    return Math.min(window.innerWidth / SAFE_W, window.innerHeight / STAGE_H);
}

/** Scale factor that fits the fixed-size stage into the viewport. */
export function useStageScale() {
    const [scale, setScale] = useState(computeScale);

    useEffect(() => {
        const onResize = () => setScale(computeScale());
        window.addEventListener('resize', onResize);

        return () => window.removeEventListener('resize', onResize);
    }, []);

    return scale;
}
