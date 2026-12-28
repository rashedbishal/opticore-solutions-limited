import type { ReactNode } from 'react';
import { router } from '@inertiajs/react';
import { useState } from 'react';
import { QUIET_SMALL } from '@/cms-glass/buttons';

export interface Layout {
    order: string[];
    hidden: string[];
}

export interface Widget {
    key: string;
    title: string;
    body: ReactNode;
}

/**
 * The boxes of the staff home page, which each person can hide or reorder.
 */
export default function Widgets({
    widgets,
    layout,
}: {
    widgets: Widget[];
    layout: Layout;
}) {
    const [arranging, setArranging] = useState(false);
    const rank = (key: string) => {
        const at = layout.order.indexOf(key);

        return at === -1 ? layout.order.length + 1 : at;
    };
    const ordered = [...widgets].sort((a, b) => rank(a.key) - rank(b.key));

    const save = (order: string[], hidden: string[]) =>
        router.put(
            '/staff/home-layout',
            { order, hidden },
            { preserveScroll: true },
        );

    const keys = ordered.map((w) => w.key);

    const move = (index: number, by: number) => {
        const next = [...keys];
        [next[index], next[index + by]] = [next[index + by], next[index]];
        save(next, layout.hidden);
    };

    return (
        <>
            <button
                type="button"
                onClick={() => setArranging(!arranging)}
                className={`${QUIET_SMALL} mt-6`}
            >
                {arranging ? 'Done arranging' : 'Arrange this page'}
            </button>
            {/* in the wide column the boxes sit in two columns, in the person's own order */}
            {!arranging && (
                <div className="portal-split">
                    {ordered
                        .filter((widget) => !layout.hidden.includes(widget.key))
                        .map((widget) => (
                            <div key={widget.key}>{widget.body}</div>
                        ))}
                </div>
            )}
            {ordered.map((widget, index) => {
                const hidden = layout.hidden.includes(widget.key);

                if (!arranging) {
                    return null;
                }

                return (
                    <div
                        key={widget.key}
                        className="mt-3 flex items-center gap-3 rounded-xl border border-theme p-3 text-sm"
                    >
                        <span
                            className={`flex-1 ${hidden ? 'opacity-50' : ''}`}
                        >
                            {widget.title}
                        </span>
                        <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => move(index, -1)}
                            className={QUIET_SMALL}
                        >
                            Up
                        </button>
                        <button
                            type="button"
                            disabled={index === ordered.length - 1}
                            onClick={() => move(index, 1)}
                            className={QUIET_SMALL}
                        >
                            Down
                        </button>
                        <button
                            className={QUIET_SMALL}
                            type="button"
                            onClick={() =>
                                save(
                                    keys,
                                    hidden
                                        ? layout.hidden.filter(
                                              (k) => k !== widget.key,
                                          )
                                        : [...layout.hidden, widget.key],
                                )
                            }
                        >
                            {hidden ? 'Show' : 'Hide'}
                        </button>
                    </div>
                );
            })}
        </>
    );
}
