import type { ScoreFormData } from '@/components/Evaluations/ScoreForm';
import type { ReactNode } from 'react';
import { Head } from '@inertiajs/react';
import ScoreForm from '@/components/Evaluations/ScoreForm';
import StaffLayout from '@/components/Layout/StaffLayout';

export default function EvaluationScore({ form }: { form: ScoreFormData }) {
    return (
        <>
            <Head title="Evaluate" />
            <ScoreForm
                form={form}
                postUrl={`/staff/evaluations/team/${form.employee.id}`}
            />
        </>
    );
}

EvaluationScore.layout = (page: ReactNode) => <StaffLayout>{page}</StaffLayout>;
