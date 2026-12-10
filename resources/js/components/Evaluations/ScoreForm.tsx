import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';

export interface ScoreFormData {
    employee: { id: number; name: string };
    period: string;
    status: string | null;
    comment: string | null;
    criteria: {
        id: number;
        name: string;
        weight: number;
        score: string | null;
    }[];
}

/** Scores one person for one month. Used by HR and by Team Leaders. */
export default function ScoreForm({
    form,
    postUrl,
}: {
    form: ScoreFormData;
    postUrl: string;
}) {
    const [scores, setScores] = useState<Record<number, string>>(
        Object.fromEntries(form.criteria.map((c) => [c.id, c.score ?? ''])),
    );
    const [comment, setComment] = useState(form.comment ?? '');
    const errors = usePage().props.errors as Record<string, string | undefined>;
    const send = (submit: boolean) =>
        router.post(postUrl, { period: form.period, scores, comment, submit });

    return (
        <div className="mx-auto max-w-xl space-y-4">
            <h1 className="text-2xl font-bold">
                {form.employee.name} · {form.period}
            </h1>
            {form.criteria.length === 0 && (
                <p className="text-sm">
                    No criteria are set for this department yet. Ask HR.
                </p>
            )}
            {form.criteria.map((c) => (
                <div key={c.id}>
                    <label
                        htmlFor={`c-${c.id}`}
                        className="mb-1 block text-sm font-bold"
                    >
                        {c.name}{' '}
                        <span className="font-normal opacity-60">
                            (weight {c.weight}, score 0 to 10)
                        </span>
                    </label>
                    <input
                        id={`c-${c.id}`}
                        type="number"
                        min={0}
                        max={10}
                        step="0.5"
                        value={scores[c.id]}
                        onChange={(e) =>
                            setScores({ ...scores, [c.id]: e.target.value })
                        }
                        className="w-28 rounded-xl border border-theme bg-theme-surface px-3 py-2 text-sm"
                    />
                </div>
            ))}
            <div>
                <label
                    htmlFor="comment"
                    className="mb-1 block text-sm font-bold"
                >
                    Comment (the employee will see it)
                </label>
                <textarea
                    id="comment"
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    className="w-full rounded-xl border border-theme bg-theme-surface px-3 py-2 text-sm"
                />
            </div>
            {(errors.scores || errors.evaluation) && (
                <p className="text-sm text-red-500">
                    {errors.scores ?? errors.evaluation}
                </p>
            )}
            {form.status !== 'published' && form.criteria.length > 0 && (
                <div className="flex gap-3">
                    <button
                        type="button"
                        onClick={() => send(false)}
                        className="rounded-xl border border-theme px-5 py-2 text-xs font-bold"
                    >
                        Save draft
                    </button>
                    <button
                        type="button"
                        onClick={() => send(true)}
                        className="rounded-xl bg-foreground px-5 py-2 text-xs font-black tracking-widest text-background uppercase"
                    >
                        Submit to HR
                    </button>
                </div>
            )}
        </div>
    );
}
