/* global process */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const buildDir = path.resolve('public', 'build', 'assets');
// The Design Lab galaxy demo includes the plain Three.js renderer. Keep a
// small margin above its current gzip size while retaining the guard against
// accidental bundle growth.
const largestJsBudgetGzipBytes = 128 * 1024;
const topFiveJsBudgetGzipBytes = 310 * 1024;
const cssBudgetGzipBytes = 50 * 1024;

// The new home page (resources/js/new-home) is its own entry that the website's other pages never load, and it
// carries the demo's whole scripted scene; it is left out of these budgets, which guard the shared site bundles.
// The blog content editor (Tiptap and ProseMirror) is a CMS-only chunk that is fetched only when the blog form opens
// (`lazy()` in Admin/Blog/Edit.tsx); no visitor to the website ever loads it, so it is left out as well.
const excludedEntries = [
    'resources/js/new-home/main.tsx',
    'resources/js/components/Admin/RichTextEditor.tsx',
];

const formatKiB = (bytes) => `${(bytes / 1024).toFixed(2)} KiB`;

const readAsset = async (filePath) => {
    const fullPath = path.join(buildDir, filePath);
    const content = await readFile(fullPath);

    return {
        name: filePath,
        rawBytes: content.length,
        gzipBytes: gzipSync(content).length,
    };
};

const main = async () => {
    const assets = await readdir(buildDir);
    const manifest = JSON.parse(
        await readFile(
            path.resolve('public', 'build', 'manifest.json'),
            'utf8',
        ),
    );
    const excludedFiles = new Set(
        excludedEntries
            .map((entry) => manifest[entry]?.file)
            .filter(Boolean)
            .map((file) => path.basename(file)),
    );
    const jsAssets = assets.filter(
        (name) => name.endsWith('.js') && !excludedFiles.has(name),
    );
    const appCss = assets.find((name) => /^app-.*\.css$/.test(name));

    if (jsAssets.length === 0 || !appCss) {
        throw new Error(
            'Unable to find built JS/CSS bundles. Run `npm run build` first.',
        );
    }

    const [allJs, css] = await Promise.all([
        Promise.all(jsAssets.map((name) => readAsset(name))),
        readAsset(appCss),
    ]);
    const topFiveJs = allJs
        .sort((a, b) => b.gzipBytes - a.gzipBytes)
        .slice(0, 5);
    const largestJs = topFiveJs[0];
    const topFiveTotal = topFiveJs.reduce(
        (sum, asset) => sum + asset.gzipBytes,
        0,
    );

    console.log(
        `[perf] largest js (${largestJs.name}) raw=${formatKiB(largestJs.rawBytes)} gzip=${formatKiB(largestJs.gzipBytes)} budget=${formatKiB(largestJsBudgetGzipBytes)}`,
    );
    console.log(
        `[perf] top5 js gzip total=${formatKiB(topFiveTotal)} budget=${formatKiB(topFiveJsBudgetGzipBytes)}`,
    );
    console.log(
        `[perf] app css raw=${formatKiB(css.rawBytes)} gzip=${formatKiB(css.gzipBytes)} budget=${formatKiB(cssBudgetGzipBytes)}`,
    );

    const errors = [];

    if (largestJs.gzipBytes > largestJsBudgetGzipBytes) {
        errors.push(
            `Largest JS chunk budget exceeded by ${formatKiB(largestJs.gzipBytes - largestJsBudgetGzipBytes)}.`,
        );
    }

    if (topFiveTotal > topFiveJsBudgetGzipBytes) {
        errors.push(
            `Top 5 JS chunks budget exceeded by ${formatKiB(topFiveTotal - topFiveJsBudgetGzipBytes)}.`,
        );
    }

    if (css.gzipBytes > cssBudgetGzipBytes) {
        errors.push(
            `CSS bundle budget exceeded by ${formatKiB(css.gzipBytes - cssBudgetGzipBytes)}.`,
        );
    }

    if (errors.length > 0) {
        throw new Error(errors.join(' '));
    }
};

main().catch((error) => {
    console.error(`[perf] ${error.message}`);
    process.exit(1);
});
