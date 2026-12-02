const fill = 'absolute inset-0';

/**
 * Full-viewport backdrops for each scene. The timeline cross-fades them;
 * the dune and flower scenes are drawn as SVG stand-ins for the photographs.
 */
export function SceneBackdrops() {
    return (
        <div className={`${fill} overflow-hidden`} aria-hidden="true">
            {/* Studio grey: lit from the left, falling to dark grey on the right. */}
            <div
                data-anim="bg-studio-a"
                className={`${fill} bg-[linear-gradient(100deg,#e4e5e8_0%,#c3c6ca_40%,#7d8389_75%,#3d4248_100%)]`}
            />
            {/* Same studio with the light swung to the right. */}
            <div
                data-anim="bg-studio-b"
                className={`${fill} bg-[linear-gradient(100deg,#6f747a_0%,#a8acb1_45%,#d3d5d8_80%,#c0c3c7_100%)] opacity-0`}
            />

            <div
                data-anim="bg-horizon"
                className={`${fill} bg-[linear-gradient(180deg,#b9bdc3_0%,#9a9fa6_49.8%,#2e2f32_50%,#1f2023_100%)] opacity-0`}
            />

            <div
                data-anim="bg-dark"
                className={`${fill} bg-[linear-gradient(135deg,#5d6269_0%,#2a2d31_35%,#111214_70%,#0b0b0c_100%)] opacity-0`}
            >
                <div
                    data-anim="bg-dark-glow"
                    className={`${fill} bg-[radial-gradient(60%_70%_at_100%_100%,rgb(205_210_235/0.85),transparent_70%)] opacity-0`}
                />
            </div>

            <svg
                data-anim="bg-dune"
                className={`${fill} h-full w-full opacity-0`}
                viewBox="0 0 1839 988"
                preserveAspectRatio="xMidYMid slice"
            >
                <defs>
                    <linearGradient id="dune-sky" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#d4d4d4" />
                        <stop offset="1" stopColor="#a9a9a9" />
                    </linearGradient>
                    <linearGradient id="dune-light" x1="0" y1="1" x2="1" y2="0">
                        <stop offset="0" stopColor="#f4f4f4" />
                        <stop offset="1" stopColor="#b9b9b9" />
                    </linearGradient>
                    <linearGradient id="dune-slope" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#3a3a3a" />
                        <stop offset="0.5" stopColor="#a2a2a2" />
                        <stop offset="1" stopColor="#5a5a5a" />
                    </linearGradient>
                    <filter
                        id="dune-soft"
                        x="-10%"
                        y="-10%"
                        width="120%"
                        height="120%"
                    >
                        <feGaussianBlur stdDeviation="6" />
                    </filter>
                </defs>
                <rect width="1839" height="988" fill="url(#dune-sky)" />
                {/* Distant ridge line. */}
                <path
                    d="M0 250 L90 236 L170 246 L260 232 L380 248 L520 262 L680 270 L840 290 L1000 300 L1180 318 L1380 340 L1560 352 L1839 344 L1839 988 L0 988 Z"
                    fill="#1c1c1c"
                />
                {/* Misty slope between the ridge and the dune. */}
                <path
                    d="M0 330 C 400 300, 900 330, 1500 420 L1839 470 L1839 988 L0 988 Z"
                    fill="url(#dune-slope)"
                    filter="url(#dune-soft)"
                />
                {/* Sunlit side of the dune, sweeping up to the right. */}
                <g transform="translate(-140 -150)">
                    <path
                        d="M300 1140 L300 988 C 520 860, 760 760, 980 690 C 1150 640, 1280 560, 1440 470 C 1350 600, 1200 720, 1040 820 C 960 870, 900 930, 870 988 L870 1140 Z"
                        fill="url(#dune-light)"
                    />
                    {/* Shadow side. */}
                    <path
                        d="M870 1140 L870 988 C 900 930, 960 870, 1040 820 C 1200 720, 1350 600, 1440 470 C 1620 520, 1839 600, 1990 640 L1990 1140 Z"
                        fill="#060606"
                    />
                </g>
            </svg>

            <svg
                data-anim="bg-flower"
                className={`${fill} h-full w-full opacity-0`}
                viewBox="0 0 1839 988"
                preserveAspectRatio="xMidYMid slice"
            >
                <defs>
                    <linearGradient id="flower-sky" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor="#6aa5e8" />
                        <stop offset="1" stopColor="#1f5cb5" />
                    </linearGradient>
                    <filter
                        id="flower-blur"
                        x="-30%"
                        y="-30%"
                        width="160%"
                        height="160%"
                    >
                        <feGaussianBlur stdDeviation="26" />
                    </filter>
                </defs>
                <rect width="1839" height="988" fill="url(#flower-sky)" />
                <g data-anim="flower-petals" filter="url(#flower-blur)">
                    <ellipse
                        cx="120"
                        cy="820"
                        rx="260"
                        ry="460"
                        fill="#efb612"
                        transform="rotate(-14 120 820)"
                    />
                    <path
                        transform="translate(-80 -110)"
                        d="M620 1100 C 640 720, 760 500, 900 440 C 1000 400, 1060 420, 1100 470 C 1180 400, 1320 300, 1460 220 C 1600 330, 1640 700, 1700 1100 Z"
                        fill="#f3c11a"
                    />
                    <ellipse
                        cx="1150"
                        cy="860"
                        rx="320"
                        ry="180"
                        fill="#d9960a"
                        opacity="0.75"
                    />
                </g>
            </svg>
        </div>
    );
}

/** Construction grid that briefly overlays the opening sphere. Sits inside the stage. */
export function SceneGrid() {
    return (
        <div
            data-anim="grid"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgb(80_85_95/0.45)_2px,transparent_2px),linear-gradient(to_bottom,rgb(80_85_95/0.45)_2px,transparent_2px)] bg-size-[394px_394px] bg-position-[127px_100px] opacity-0"
        />
    );
}
