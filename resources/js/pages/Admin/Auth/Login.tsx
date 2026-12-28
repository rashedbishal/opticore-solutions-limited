import type { FormEventHandler, ReactNode } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    AnimatePresence,
    domAnimation,
    LazyMotion,
    m as motion,
} from 'framer-motion';
import { CheckCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import CmsLoadingOverlay from '@/components/Admin/CmsLoadingOverlay';
import CrtStaticIntro from '@/components/Admin/CrtStaticIntro';
import LoginScreen from '@/components/Auth/LoginScreen';

function SuccessDialog({
    name,
    onProceed,
}: {
    name: string;
    onProceed: () => void;
}) {
    const proceedRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const t = setTimeout(() => proceedRef.current?.focus(), 320);

        return () => clearTimeout(t);
    }, []);

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
            style={{
                backdropFilter: 'blur(4px)',
                background: 'rgba(0,0,0,0.55)',
            }}
        >
            <motion.div
                initial={{ opacity: 0, scale: 0.86, y: -20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: -10 }}
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                className="relative w-full max-w-sm overflow-hidden rounded-xl"
                style={{
                    background: 'linear-gradient(148deg, #0a1a10, #071210)',
                    border: '1px solid rgba(34,197,94,0.35)',
                    boxShadow:
                        '0 0 0 1px rgba(34,197,94,0.08), 0 32px 80px rgba(0,0,0,0.85), 0 0 70px rgba(34,197,94,0.14)',
                }}
            >
                {/* Top scan accent */}
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-green-500/70 to-transparent" />

                {/* Title bar */}
                <div
                    className="flex items-center px-4 py-2.5"
                    style={{
                        background:
                            'linear-gradient(90deg, rgba(34,197,94,0.14), rgba(34,197,94,0.05))',
                        borderBottom: '1px solid rgba(34,197,94,0.18)',
                    }}
                >
                    <div className="flex items-center gap-2.5">
                        {/* Traffic lights — green active */}
                        <div className="flex gap-1.5">
                            <div className="h-2.5 w-2.5 rounded-full bg-red-500/25" />
                            <div className="h-2.5 w-2.5 rounded-full bg-yellow-500/25" />
                            <div
                                className="h-2.5 w-2.5 rounded-full bg-green-500"
                                style={{
                                    boxShadow: '0 0 6px rgba(34,197,94,0.7)',
                                }}
                            />
                        </div>
                        <span className="font-mono text-[11px] tracking-[0.25em] text-green-400/80 uppercase">
                            ◈ Access Granted
                        </span>
                    </div>
                </div>

                {/* Body */}
                <div className="px-5 py-5">
                    <div className="flex items-start gap-4">
                        {/* Check icon */}
                        <div
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                            style={{
                                background: 'rgba(34,197,94,0.1)',
                                border: '1px solid rgba(34,197,94,0.28)',
                                boxShadow: '0 0 20px rgba(34,197,94,0.12)',
                            }}
                        >
                            <motion.div
                                animate={{ scale: [1, 1.12, 1] }}
                                transition={{
                                    duration: 1.8,
                                    repeat: Infinity,
                                    ease: 'easeInOut',
                                }}
                            >
                                <CheckCircle className="h-5 w-5 text-green-400" />
                            </motion.div>
                        </div>

                        <div className="flex-1 pt-0.5">
                            <p className="text-sm font-semibold text-white">
                                Authentication Successful
                            </p>
                            <p className="mt-1 text-xs text-green-300/70">
                                for{' '}
                                <span className="font-mono font-semibold text-green-300">
                                    {name}
                                </span>
                            </p>
                        </div>
                    </div>
                </div>

                {/* Divider */}
                <div className="mx-5 h-px bg-green-500/12" />

                {/* Footer */}
                <div className="flex justify-end px-5 py-3.5">
                    <motion.button
                        ref={proceedRef}
                        type="button"
                        onClick={onProceed}
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        className="relative overflow-hidden rounded-lg px-6 py-2 text-sm font-semibold text-white ring-2 ring-green-500/40 outline-none focus:ring-green-400/70"
                        style={{
                            background:
                                'linear-gradient(135deg, rgba(34,197,94,0.22), rgba(34,197,94,0.1))',
                            border: '1px solid rgba(34,197,94,0.4)',
                            boxShadow: '0 0 18px rgba(34,197,94,0.18)',
                        }}
                    >
                        <motion.span
                            animate={{ x: ['-100%', '180%'] }}
                            transition={{
                                duration: 1.6,
                                repeat: Infinity,
                                ease: 'linear',
                                repeatDelay: 0.8,
                            }}
                            className="pointer-events-none absolute inset-0 -skew-x-12 bg-gradient-to-r from-transparent via-green-400/15 to-transparent"
                        />
                        <span className="relative">Proceed</span>
                    </motion.button>
                </div>

                {/* Bottom accent */}
                <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-green-500/35 to-transparent" />
            </motion.div>
        </motion.div>
    );
}

export default function Login({ successName }: { successName?: string }) {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
    });

    const [signingIn, setSigningIn] = useState(false);
    const [showIntro, setShowIntro] = useState(true);

    const handleProceed = () => {
        document.body.classList.add('cms-active');
        setSigningIn(true);
        router.visit('/admin', {
            onError: () => {
                setSigningIn(false);
                document.body.classList.remove('cms-active');
            },
        });
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post('/admin/login');
    };

    return (
        <LazyMotion features={domAnimation}>
            <Head title="Secure Access" />

            {showIntro && (
                <CrtStaticIntro onComplete={() => setShowIntro(false)} />
            )}

            <AnimatePresence>
                {successName && (
                    <SuccessDialog
                        name={successName}
                        onProceed={handleProceed}
                    />
                )}
            </AnimatePresence>

            {successName && <CmsLoadingOverlay forceVisible={signingIn} />}

            <LoginScreen
                title="Admin sign in"
                email={data.email}
                password={data.password}
                onEmail={(v) => setData('email', v)}
                onPassword={(v) => setData('password', v)}
                onSubmit={submit}
                processing={processing}
                errors={errors}
                emailAutoComplete="off"
            />
        </LazyMotion>
    );
}

Login.layout = (page: ReactNode) => <>{page}</>;
