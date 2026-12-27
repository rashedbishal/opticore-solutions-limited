import type { ReactNode } from 'react';
import { Link } from '@inertiajs/react';
import { m as motion } from 'framer-motion';
import AdminLayout from '@/components/Layout/AdminLayout';

interface HomeProps {
    sections: {
        key: string;
        label: string;
        description: string;
        moduleCount: number;
    }[];
}

export default function Home({ sections }: HomeProps) {
    return (
        <>
            <h1 className="sr-only">Sections</h1>
            {/* auto-rows-fr: every card is as tall as the tallest, so the line above the module count sits at the same
        height on all of them */}
            <div className="grid auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {sections.map((section, index) => (
                    // the entrance moves a wrapper: the card itself is glass and is moved by the glass layer's springs
                    <motion.div
                        key={section.key}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: index * 0.08 }}
                        className="flex"
                    >
                        <Link
                            href={`/admin/sections/${section.key}`}
                            data-gl-sheet=""
                            className="relative flex w-full flex-col overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-5 backdrop-blur-sm"
                        >
                            <h2 className="text-lg font-bold text-white">
                                {section.label}
                            </h2>
                            <p className="mt-1.5 flex-1 text-sm text-slate-400">
                                {section.description}
                            </p>
                            <span className="mt-4 block border-t border-violet-500/10 pt-3 font-mono text-[10px] tracking-[0.15em] text-slate-500 uppercase">
                                {section.moduleCount}{' '}
                                {section.moduleCount === 1
                                    ? 'module'
                                    : 'modules'}
                            </span>
                        </Link>
                    </motion.div>
                ))}
            </div>
        </>
    );
}

Home.layout = (page: ReactNode) => (
    <AdminLayout title="Sections" hideSidebar>
        {page}
    </AdminLayout>
);
