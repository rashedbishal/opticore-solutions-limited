import type { ReactNode } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { DatabaseBackup, Download, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { QUIET } from '@/cms-glass/buttons';
import { CmsErrorDialog } from '@/components/Admin/CmsErrorDialog';
import AdminLayout from '@/components/Layout/AdminLayout';
import { confirmPasswordThen } from '@/lib/confirmPassword';
import adminRoutes from '@/routes/admin';

const SECTION_TITLE =
    'mb-6 flex items-center gap-2 text-sm font-semibold text-white';
const CARD =
    'relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-8 backdrop-blur-sm';
const CARD_ACCENT =
    'pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent';

export default function ConfigurationIndex() {
    const isMother = Boolean(
        (usePage().props.auth as { user?: { is_super_admin?: boolean } }).user
            ?.is_super_admin,
    );
    const [backupErrors, setBackupErrors] = useState<string[]>([]);
    const [downloadingBackup, setDownloadingBackup] = useState(false);

    const handleDownloadBackup = async () => {
        setDownloadingBackup(true);
        setBackupErrors([]);

        try {
            const response = await fetch(
                adminRoutes.configuration.backup.url(),
                {
                    headers: {
                        Accept: 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                },
            );

            // the password box takes it from here, then asks for the file again
            if (response.status === 423) {
                confirmPasswordThen(() => void handleDownloadBackup());

                return;
            }

            if (!response.ok) {
                const body = await response.json().catch(() => null);
                setBackupErrors([
                    body?.message ?? 'Unable to generate the database backup.',
                ]);

                return;
            }

            const disposition = response.headers.get('Content-Disposition');
            const filename =
                disposition?.match(/filename="?([^"]+)"?/)?.[1] ??
                `opticore-backup-${new Date().toISOString().slice(0, 10)}.zip`;

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
        } catch {
            setBackupErrors(['Unable to generate the database backup.']);
        } finally {
            setDownloadingBackup(false);
        }
    };

    return (
        <div className="mx-auto max-w-3xl">
            <h1 className="mb-3 text-2xl font-bold text-white">
                Configuration
            </h1>
            <p className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                <Link
                    href={adminRoutes.configuration.agency.edit.url()}
                    className={QUIET}
                >
                    Agency settings (alert timings, limits) →
                </Link>
                <Link href="/admin/configuration/messages" className={QUIET}>
                    Email wording →
                </Link>
                <Link href="/admin/configuration/terms" className={QUIET}>
                    General terms →
                </Link>
                {isMother && (
                    <Link href="/admin/configuration/modules" className={QUIET}>
                        Module switches →
                    </Link>
                )}
                {isMother && (
                    <Link href="/admin/configuration/restore" className={QUIET}>
                        Restore a backup →
                    </Link>
                )}
            </p>
            <CmsErrorDialog
                messages={backupErrors}
                onClose={() => setBackupErrors([])}
            />

            {isMother && (
                <div className={`${CARD} mt-6`}>
                    <div className={CARD_ACCENT} />
                    <h2 className={SECTION_TITLE}>
                        <DatabaseBackup className="h-4 w-4 text-violet-400" />{' '}
                        Database Backup
                    </h2>
                    <p className="-mt-4 mb-6 text-xs text-zinc-500">
                        Downloads a zip containing a full, restorable SQL dump
                        of both databases (client and admin) as they stand right
                        now — whatever tables each has at the time, no manual
                        list to keep updated. Each file inside restores with{' '}
                        <code className="text-zinc-400">
                            psql -d dbname &lt; file.sql
                        </code>
                        . This can take a little while depending on database
                        size.
                    </p>
                    <button
                        type="button"
                        disabled={downloadingBackup}
                        onClick={handleDownloadBackup}
                        className="relative flex items-center justify-center gap-2 overflow-hidden rounded-lg border border-violet-400/30 bg-white/4 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:border-violet-400/50 hover:bg-violet-500/10 disabled:opacity-50"
                    >
                        {downloadingBackup ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" />{' '}
                                Generating Backup...
                            </>
                        ) : (
                            <>
                                <Download className="h-4 w-4" /> Download
                                Database Backup
                            </>
                        )}
                    </button>
                </div>
            )}
        </div>
    );
}

ConfigurationIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Configuration">{page}</AdminLayout>
);
