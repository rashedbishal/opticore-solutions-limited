export type StatusTone = 'green' | 'amber' | 'red' | 'blue' | 'gray';

/**
 * One colour for each kind of status, the same on every CMS page:
 * green = done or approved, amber = waiting, red = late or failed, blue = in progress, grey = anything else.
 */
export function statusTone(status: string | null | undefined): StatusTone {
    const s = (status ?? '').toLowerCase().replace(/[_-]/g, ' ');

    if (s === '') {
        return 'gray';
    }

    if (/cancel|withdrawn|archiv|ended|inactive|closed|none/.test(s)) {
        return 'gray';
    }

    if (
        /overdue|reject|fail|declin|\blate\b|expired|block|absent|error|critical|unpaid|refus|suspend|denied|lost/.test(
            s,
        )
    ) {
        return 'red';
    }

    if (
        /approv|paid|complet|done|active|accept|publish|deliver|verif|finish|success|resolved|present|signed|won|ready|applied|confirmed/.test(
            s,
        )
    ) {
        return 'green';
    }

    if (/process|progress|running|sent|issued|start|ongoing|working|open/.test(s)) {
        return 'blue';
    }

    if (/pend|wait|draft|request|review|submit|schedul|hold|partial|await|new/.test(s)) {
        return 'amber';
    }

    return 'gray';
}

/** A small rounded status label with a dot, coloured by the status. */
export default function StatusChip({
    status,
    label,
}: {
    status: string | null | undefined;
    label?: string | null;
}) {
    const text = (label ?? status ?? '').toString().replace(/[_-]/g, ' ');

    if (text === '') {
        return <span className="text-theme-muted">—</span>;
    }

    return (
        <span className="cms-chip" data-tone={statusTone(status)}>
            {text}
        </span>
    );
}
