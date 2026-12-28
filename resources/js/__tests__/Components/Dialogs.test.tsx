import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { domMax, LazyMotion } from 'framer-motion';
import { useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import AskDialog from '@/components/Admin/AskDialog';
import { CmsDeleteDialog } from '@/components/Admin/CmsDeleteDialog';
import CmsModal from '@/components/Admin/CmsModal';
import HeaderPanel from '@/components/Admin/HeaderPanel';
import { Notice, Notices } from '@/components/Admin/Notices';
import { ask, askDelete, askWhy } from '@/lib/ask';

function Form() {
    const [open, setOpen] = useState(false);

    return (
        <LazyMotion features={domMax}>
            <div className="cms-glass">
                <button onClick={() => setOpen(true)}>Edit</button>
                <CmsModal
                    open={open}
                    onClose={() => setOpen(false)}
                    label="Edit brand"
                >
                    <button>Name</button>
                    <button>Save</button>
                </CmsModal>
            </div>
        </LazyMotion>
    );
}

describe('CmsModal', () => {
    it('takes the focus, keeps Tab inside, closes with Escape and gives the focus back', async () => {
        // jsdom has no layout: every element counts as shown
        vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
            {},
        ] as unknown as DOMRectList);
        render(<Form />);
        const opener = screen.getByText('Edit');
        opener.focus();
        fireEvent.click(opener);
        const dialog = screen.getByRole('dialog', { name: 'Edit brand' });
        expect(dialog).toHaveFocus();

        screen.getByText('Save').focus();
        fireEvent.keyDown(document, { key: 'Tab' });
        expect(screen.getByText('Name')).toHaveFocus();
        fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
        expect(screen.getByText('Save')).toHaveFocus();

        fireEvent.keyDown(document, { key: 'Escape' });
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), {
            timeout: 3000,
        });
        expect(opener).toHaveFocus();
        vi.restoreAllMocks();
    });

    it('closes when the backdrop is pressed', async () => {
        render(<Form />);
        fireEvent.click(screen.getByText('Edit'));
        const dialog = screen.getByRole('dialog', { name: 'Edit brand' });
        const backdrop = dialog.previousElementSibling;
        expect(backdrop).not.toBeNull();

        fireEvent.click(backdrop!);

        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), {
            timeout: 3000,
        });
    });
});

describe('ask', () => {
    const host = () =>
        render(
            <LazyMotion features={domMax}>
                <AskDialog />
            </LazyMotion>,
        );

    it('answers yes only when the person agrees', async () => {
        host();
        let answer = ask('Delete the role?', { yes: 'Delete role' });
        fireEvent.click(await screen.findByText('Delete role'));
        await expect(answer).resolves.toBe(true);

        act(() => {
            answer = ask('Suspend the company?');
        });
        fireEvent.click(await screen.findByText('Cancel'));
        await expect(answer).resolves.toBe(false);
    });

    it('returns the reason, or null when it is cancelled', async () => {
        host();
        let why = askWhy('Why erase this?', { yes: 'Erase' });
        fireEvent.change(await screen.findByRole('textbox'), {
            target: { value: 'Made twice' },
        });
        fireEvent.click(screen.getByText('Erase'));
        await expect(why).resolves.toBe('Made twice');

        act(() => {
            why = askWhy('Why is this changing?');
        });
        await screen.findByText('Why is this changing?');
        fireEvent.keyDown(document, { key: 'Escape' });
        await expect(why).resolves.toBeNull();
    });
});

describe('HeaderPanel', () => {
    function Bar() {
        const [open, setOpen] = useState(false);
        const button = useRef<HTMLButtonElement>(null);

        return (
            <LazyMotion features={domMax}>
                <header>
                    <button ref={button} onClick={() => setOpen(!open)}>
                        Bell
                    </button>
                    <HeaderPanel
                        open={open}
                        onClose={() => setOpen(false)}
                        label="Notifications"
                        button={button}
                    >
                        <a href="/x">Open</a>
                    </HeaderPanel>
                </header>
            </LazyMotion>
        );
    }

    it('3.3.7 Tab past a panel end closes it and gives focus to its top-bar button', async () => {
        const area = document.createElement('div');
        area.className = 'cms-glass';
        document.body.append(area);
        render(<Bar />, { container: area });

        const bell = screen.getByRole('button', { name: 'Bell' });
        bell.focus();
        fireEvent.click(bell);
        const panel = await screen.findByRole('dialog', {
            name: 'Notifications',
        });
        const link = screen.getByRole('link', { name: 'Open' });
        link.focus();
        fireEvent.keyDown(panel, { key: 'Tab' });

        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), {
            timeout: 3000,
        });
        expect(bell).toHaveFocus();
        area.remove();
    });

    it('opens outside the blurred bar and closes when the page is pressed', async () => {
        const area = document.createElement('div');
        area.className = 'cms-glass';
        document.body.append(area);
        render(<Bar />, { container: area });
        // the bar finds the CMS area once it is on the page
        fireEvent.click(screen.getByText('Bell'));
        const panel = await screen.findByRole('dialog', {
            name: 'Notifications',
        });
        expect(panel.closest('header')).toBeNull();

        fireEvent.pointerDown(document.body);
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), {
            timeout: 3000,
        });
        area.remove();
    });
});

describe('Notice', () => {
    it('announces a success and can be closed', () => {
        const close = vi.fn();
        render(
            <LazyMotion features={domMax}>
                <Notices>
                    <Notice title="FAQ created" onClose={close}>
                        Done
                    </Notice>
                </Notices>
            </LazyMotion>,
        );
        expect(screen.getByRole('status')).toHaveTextContent('FAQ created');
        expect(screen.getByRole('status')).toHaveTextContent('Done');
        fireEvent.click(screen.getByLabelText('Close message'));
        expect(close).toHaveBeenCalledOnce();
    });

    it('announces an error and can be closed', () => {
        const close = vi.fn();
        render(
            <LazyMotion features={domMax}>
                <Notices>
                    <Notice error title="That did not work" onClose={close}>
                        The file is too large.
                    </Notice>
                </Notices>
            </LazyMotion>,
        );
        expect(screen.getByRole('alert')).toHaveTextContent(
            'The file is too large.',
        );
        fireEvent.click(screen.getByLabelText('Close message'));
        expect(close).toHaveBeenCalled();
    });
});

describe('deleting', () => {
    it('names the item and goes ahead only after the yes', async () => {
        render(
            <LazyMotion features={domMax}>
                <AskDialog />
            </LazyMotion>,
        );
        let answer = askDelete('Event film');
        fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
        await expect(answer).resolves.toBe(false);

        answer = askDelete('Event film', 'Remove');
        expect(
            await screen.findByRole('dialog', { name: 'Remove “Event film”?' }),
        ).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
        await expect(answer).resolves.toBe(true);
    });

    it('shows the name in the dialog of the lists', () => {
        render(
            <LazyMotion features={domMax}>
                <CmsDeleteDialog
                    open
                    name="How do I pay?"
                    onConfirm={() => {}}
                    onCancel={() => {}}
                />
            </LazyMotion>,
        );
        expect(screen.getByText('Delete “How do I pay?”?')).toBeInTheDocument();
    });
});
