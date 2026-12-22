import type { ReactNode } from 'react';
import AdminLayout from '@/components/Layout/AdminLayout';
import { BlogForm } from './Edit';

export default function BlogCreate({ categories }: { categories: string[] }) {
    return <BlogForm categories={categories} />;
}

BlogCreate.layout = (page: ReactNode) => (
    <AdminLayout title="Add Blog">{page}</AdminLayout>
);
