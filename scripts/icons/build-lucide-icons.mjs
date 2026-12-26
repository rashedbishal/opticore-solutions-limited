// Builds public/data/lucide-icons.json: every Lucide icon (aliases too, so the older names a category may already
// use keep working) as { "IconName": "<inner svg markup>" } on Lucide's 24 x 24 grid.
//   - the CMS icon picker reads it in the browser;
//   - the server reads it to validate a category's icon and to hand the home page the icons it draws.
// Run it again (npm run icons:build) after upgrading lucide-react.
import { writeFile } from 'node:fs/promises';
import * as lucide from 'lucide-react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const SKIP = new Set(['icons', 'createLucideIcon', 'Icon', 'default']);
const out = {};

for (const [name, component] of Object.entries(lucide)) {
    // an icon is a PascalCase export that is a component; "XxxIcon" and "LucideXxx" are only other spellings of Xxx
    if (SKIP.has(name) || !/^[A-Z][A-Za-z0-9]*$/.test(name)) {
        continue;
    }

    if (
        name.startsWith('Lucide') ||
        (name.endsWith('Icon') && name !== 'Icon')
    ) {
        continue;
    }

    if (
        !component ||
        typeof component !== 'object' ||
        !('render' in component)
    ) {
        continue;
    }

    const svg = renderToStaticMarkup(createElement(component));
    const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');

    if (inner) {
        out[name] = inner;
    }
}

const names = Object.keys(out).sort((a, b) => a.localeCompare(b));
const sorted = Object.fromEntries(names.map((n) => [n, out[n]]));

await writeFile('public/data/lucide-icons.json', JSON.stringify(sorted));
console.log(`${names.length} icons written to public/data/lucide-icons.json`);
