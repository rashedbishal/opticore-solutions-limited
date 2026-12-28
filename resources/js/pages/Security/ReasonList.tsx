import { Head, router } from '@inertiajs/react';
import { QUIET } from '@/cms-glass/buttons';
import { securityLayout } from '@/cms-glass/securityLayout';

export default function ReasonList({
    actions,
    required,
}: {
    actions: Record<string, string>;
    required: string[];
}) {
    return (
        <div className="mx-auto max-w-xl px-4 py-16 text-sm text-foreground">
            <Head title="Actions that need a reason" />
            <h1 className="text-3xl font-black">Actions that need a reason</h1>
            <p className="mt-1 text-theme-muted">
                Whoever does a ticked action must write why. It is kept in the
                change history.
            </p>
            <ul className="mt-6 space-y-2">
                {Object.entries(actions).map(([route, label]) => (
                    <li key={route}>
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={required.includes(route)}
                                onChange={(e) =>
                                    router.put(
                                        '/screen/reasons',
                                        {
                                            required: e.target.checked
                                                ? [...required, route]
                                                : required.filter(
                                                      (r) => r !== route,
                                                  ),
                                        },
                                        { preserveScroll: true },
                                    )
                                }
                            />
                            {label}
                        </label>
                    </li>
                ))}
            </ul>
            <a href="/admin" className={`${QUIET} mt-6`}>
                ← Back
            </a>
        </div>
    );
}

ReasonList.layout = securityLayout;
