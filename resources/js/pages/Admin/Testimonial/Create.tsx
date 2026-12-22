import type { ReactNode } from 'react';
import AdminLayout from '@/components/Layout/AdminLayout';
import { TestimonialForm } from './Edit';

export default function TestimonialCreate() {
    return <TestimonialForm />;
}

TestimonialCreate.layout = (page: ReactNode) => (
    <AdminLayout title="Add Testimonial">{page}</AdminLayout>
);
