import type { FormEvent } from 'react';
import { useForm } from '@inertiajs/react';
import { KeyRound, Trash2, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import {
    CmsDialogActions,
    CmsDialogHead,
    DIALOG_DANGER_BUTTON,
    DIALOG_LABEL,
} from '@/components/Admin/CmsDialog';
import CmsModal from '@/components/Admin/CmsModal';
import { INPUT } from '@/components/Admin/Leads/ui';
import { CancelAction } from '@/components/Admin/RowActions';
import useEscapeKey from '@/hooks/useEscapeKey';
import files from '@/routes/admin/application-log/files';

type Step = 'warning' | 'first' | 'second';

interface Props {
    fileName: string;
    onClose: () => void;
}

/**
 * Deleting a whole dated log file: a warning, then the mother admin's
 * password, then the password again. The server checks both.
 */
export default function DeleteLogFileDialog({ fileName, onClose }: Props) {
    useEscapeKey(onClose, true);
    const [step, setStep] = useState<Step>('warning');
    const form = useForm({
        file: fileName,
        password: '',
        password_again: '',
    });

    // A wrong first password sends the mother admin back to that step.
    const shownStep: Step =
        step === 'second' && form.errors.password ? 'first' : step;

    const next = (event: FormEvent) => {
        event.preventDefault();

        if (shownStep === 'warning') {
            setStep('first');

            return;
        }

        if (shownStep === 'first') {
            form.clearErrors('password');
            setStep('second');

            return;
        }

        form.delete(files.destroy.url(), {
            preserveScroll: true,
            onSuccess: () => onClose(),
            onError: (errors) => {
                if (errors.password) {
                    form.setData('password_again', '');
                    setStep('first');
                }
            },
        });
    };

    const titles: Record<Step, string> = {
        warning: 'Delete log file',
        first: 'Step 1 of 2 · Your password',
        second: 'Step 2 of 2 · Your password again',
    };

    return (
        <CmsModal
            open
            onClose={onClose}
            label="Delete log file"
            className="max-w-sm"
            z="z-[200]"
        >
            <form onSubmit={next}>
                <CmsDialogHead
                    tone="danger"
                    icon={shownStep === 'warning' ? TriangleAlert : KeyRound}
                    title={titles[shownStep]}
                >
                    {shownStep === 'warning' && (
                        <>
                            Delete{' '}
                            <span className="font-mono text-white">
                                {fileName}
                            </span>{' '}
                            for good? The whole file and everything in it will
                            be gone. This can't be undone. You'll be asked for
                            your password twice.
                        </>
                    )}
                </CmsDialogHead>

                {shownStep === 'first' && (
                    <div className="mt-5">
                        <label htmlFor="log-password" className={DIALOG_LABEL}>
                            Mother admin password
                        </label>
                        <input
                            id="log-password"
                            type="password"
                            autoComplete="current-password"
                            autoFocus
                            value={form.data.password}
                            onChange={(e) =>
                                form.setData('password', e.target.value)
                            }
                            className={INPUT}
                        />
                        {form.errors.password && (
                            <p className="mt-2 text-xs text-red-400">
                                {form.errors.password}
                            </p>
                        )}
                    </div>
                )}

                {shownStep === 'second' && (
                    <div className="mt-5">
                        <label
                            htmlFor="log-password-again"
                            className={DIALOG_LABEL}
                        >
                            Enter your password again to confirm
                        </label>
                        <input
                            id="log-password-again"
                            type="password"
                            autoComplete="current-password"
                            autoFocus
                            value={form.data.password_again}
                            onChange={(e) =>
                                form.setData('password_again', e.target.value)
                            }
                            className={INPUT}
                        />
                        {form.errors.password_again && (
                            <p className="mt-2 text-xs text-red-400">
                                {form.errors.password_again}
                            </p>
                        )}
                    </div>
                )}

                <CmsDialogActions>
                    <CancelAction label="Cancel" onClick={onClose} />
                    <button
                        type="submit"
                        disabled={
                            form.processing ||
                            (shownStep === 'first' &&
                                form.data.password === '') ||
                            (shownStep === 'second' &&
                                form.data.password_again === '')
                        }
                        className={DIALOG_DANGER_BUTTON}
                    >
                        {shownStep === 'second' ? (
                            <>
                                <Trash2 className="h-4 w-4" /> Delete file
                            </>
                        ) : (
                            'Continue'
                        )}
                    </button>
                </CmsDialogActions>
            </form>
        </CmsModal>
    );
}
