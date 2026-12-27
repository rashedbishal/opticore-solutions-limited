import type { ScoreFormData } from '@/components/Evaluations/ScoreForm';
import type { ReactNode } from 'react';
import ScoreForm from '@/components/Evaluations/ScoreForm';
import AdminLayout from '@/components/Layout/AdminLayout';
import adminRoutes from '@/routes/admin';

export default function Score({ form }: { form: ScoreFormData }) {
    return (
        <div className="text-white">
            <h1 className="sr-only">Evaluate</h1>

            <ScoreForm
                form={form}
                postUrl={adminRoutes.evaluations.save.url(form.employee.id)}
            />
        </div>
    );
}

Score.layout = (page: ReactNode) => (
    <AdminLayout title="Evaluate">{page}</AdminLayout>
);
