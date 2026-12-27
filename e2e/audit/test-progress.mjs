// Counts the marks in docs/frontend-redesign/testing and writes the progress tables of its README.md.
// Run it after marking tests: node e2e/audit/test-progress.mjs
// It stops with an error when the two sets of documents no longer describe the same tests.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';

const DIR = 'docs/frontend-redesign/testing';
const PHASES = {
    1: 'A',
    2: 'A',
    3: 'A',
    4: 'B',
    5: 'B',
    6: 'C',
    7: 'C',
    13: 'E',
    14: 'E',
};
const problems = [];

function read(kind, marks) {
    return readdirSync(`${DIR}/${kind}`)
        .filter((f) => f.endsWith('.md'))
        .sort()
        .map((file) => {
            const lines = readFileSync(`${DIR}/${kind}/${file}`, 'utf8').split(
                '\n',
            );
            const title = lines[0].replace(
                /^# Chapter \d+: | \((manual|automated)\)$/g,
                '',
            );
            const tests = [];
            const left = [];

            for (const line of lines) {
                const cells = line.split('|').map((c) => c.trim());

                if (/^\d+\.\d+\.\d+$/.test(cells[2] ?? '')) {
                    const mark = marks.find((m) => cells[1].startsWith(m));

                    if (!mark) {
                        problems.push(
                            `${file} ${cells[2]}: unknown mark "${cells[1]}"`,
                        );
                    }

                    if (mark === '❌' && !/F-\d+/.test(cells[1])) {
                        problems.push(
                            `${file} ${cells[2]}: failed, but without a fault number`,
                        );
                    }

                    tests.push({
                        id: cells[2],
                        mark,
                        hand: cells[5] === '**Hand**',
                    });
                } else if (/^\d+\.\d+\.\d+$/.test(cells[1] ?? '')) {
                    left.push(cells[1]);
                }
            }

            return {
                file,
                number: Number(file.slice(0, 2)),
                title,
                tests,
                left,
            };
        });
}

const manual = read('manual', ['☐', '✅', '❌', '⏸']);
const automated = read('automated', ['☐', '◐', '✅', '❌']);

manual.forEach((chapter, i) => {
    const other = automated[i];
    const mine = chapter.tests.map((t) => t.id).sort();
    const theirs = [
        ...(other?.tests ?? []).map((t) => t.id),
        ...(other?.left ?? []),
    ].sort();

    if (new Set(mine).size !== mine.length) {
        problems.push(`${chapter.file}: a test number is used twice`);
    }

    if (mine.join() !== theirs.join()) {
        problems.push(
            `${chapter.file}: the manual and the automated chapter do not have the same tests`,
        );
    }
});

const table = (kind, chapters, marks, names) => {
    const rows = chapters.map(({ file, number, title, tests }) => {
        const counts = marks.map(
            (m) => tests.filter((t) => t.mark === m).length,
        );
        const hand =
            kind === 'manual' ? [tests.filter((t) => t.hand).length] : [];

        return {
            name: `| ${PHASES[number] ?? 'D'} | [${number}. ${title}](${kind}/${file})`,
            n: [tests.length, ...hand, ...counts],
        };
    });
    const sum = rows[0].n.map((_, i) => rows.reduce((s, r) => s + r.n[i], 0));
    const heads = [
        'Tests',
        ...(kind === 'manual' ? ['Hand only'] : []),
        ...names,
    ];

    return [
        `| Phase | Chapter | ${heads.join(' | ')} |`,
        `| --- | --- |${' --: |'.repeat(heads.length)}`,
        ...rows.map((r) => `${r.name} | ${r.n.join(' | ')} |`),
        `| | **All** | ${sum.map((v) => `**${v}**`).join(' | ')} |`,
    ].join('\n');
};

let readme = readFileSync(`${DIR}/README.md`, 'utf8');
const put = (name, text) => {
    readme = readme.replace(
        new RegExp(`(<!-- ${name} -->)[\\s\\S]*?(<!-- /${name} -->)`),
        (_, a, b) => `${a}\n\n${text}\n\n${b}`,
    );
};
put(
    'manual',
    table(
        'manual',
        manual,
        ['☐', '✅', '❌', '⏸'],
        ['Not run', 'Passed', 'Failed', 'Waiting'],
    ),
);
put(
    'automated',
    table(
        'automated',
        automated,
        ['☐', '◐', '✅', '❌'],
        ['To write', 'Partly', 'Passing', 'Failing'],
    ),
);
writeFileSync(`${DIR}/README.md`, readme);

const count = (list, mark) =>
    list.flatMap((c) => c.tests).filter((t) => t.mark === mark).length;
console.log(
    `Manual: ${count(manual, '✅')} of ${manual.flatMap((c) => c.tests).length} passed. ` +
        `Automated: ${count(automated, '✅')} of ${automated.flatMap((c) => c.tests).length} passing.`,
);

if (problems.length) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
}
