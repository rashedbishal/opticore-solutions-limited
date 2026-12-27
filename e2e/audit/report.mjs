// Groups the measured faults: node e2e/audit/report.mjs [area] [kind]
import { readdirSync, readFileSync } from 'node:fs';
import process from 'node:process';

const OUT = process.env.AUDIT_OUT ?? 'test-results/audit';
const [area = '', kind = ''] = process.argv.slice(2);
const files = readdirSync(OUT).filter(
    (f) =>
        /^(admin|staff|client|public)\.(?!session)\w+\.json$/.test(f) &&
        f.startsWith(area),
);
const groups = new Map();
let pages = 0;
const note = (key, path, sizes) => {
    const g = groups.get(key) ?? { paths: new Set(), sizes: new Set() };
    g.paths.add(path);
    sizes.forEach((s) => g.sizes.add(s));
    groups.set(key, g);
};

for (const file of files) {
    for (const entry of JSON.parse(readFileSync(`${OUT}/${file}`, 'utf8'))) {
        pages++;

        if (entry.failed) {
            note(`FAILED | ${entry.failed.slice(0, 120)}`, entry.path, []);
            continue;
        }

        if (entry.landed !== entry.path || entry.status !== 200) {
            note(`LANDED | ${entry.status} ${entry.landed}`, entry.path, []);
        }

        Object.entries(entry.faults).forEach(([k, s]) =>
            note(k, entry.path, s),
        );
        entry.semantics.forEach((s) =>
            note(`${s.kind} | ${s.el}`, entry.path, []),
        );
        entry.errors
            .filter((e) => !e.includes('Failed to send logs'))
            .forEach((e) => note(`ERROR | ${e}`, entry.path, []));
    }
}

const totals = {};

for (const [key, g] of groups) {
    const k = key.split(' | ')[0];
    totals[k] ??= { faults: 0, pages: new Set() };
    totals[k].faults++;
    g.paths.forEach((p) => totals[k].pages.add(p));
}

console.log(`${pages} pages`);
Object.entries(totals).forEach(([k, t]) =>
    console.log(`${k}: ${t.faults} different, on ${t.pages.size} pages`),
);
[...groups]
    .filter(([k]) => kind && new RegExp(`^(${kind}) `).test(k))
    .sort((a, b) => b[1].paths.size - a[1].paths.size)
    .forEach(([k, g]) => {
        const paths = [...g.paths];
        const sizes = [...g.sizes];
        console.log(
            `\n${k}\n  ${paths.length} pages: ${paths.slice(0, 4).join(' ')}\n  ${sizes.length} sizes: ${sizes.slice(0, 5).join(', ')}`,
        );
    });
