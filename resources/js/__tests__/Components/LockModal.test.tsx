import { fireEvent, render, screen } from '@testing-library/react';
import { domMax, LazyMotion } from 'framer-motion';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CmsModal from '@/components/Admin/CmsModal';
import LockModal from '@/components/Security/LockModal';

const closed = vi.fn();

/** A CMS screen with a dialog open, as it is when the idle time runs out. */
function Screen() {
    const [locked, setLocked] = useState(false);
    const [secret, setSecret] = useState('');

    return (
        <LazyMotion features={domMax}>
            <div className="cms-glass">
                <LockModal
                    open={locked}
                    pin
                    secret={secret}
                    processing={false}
                    onSecret={setSecret}
                    onSubmit={() => {}}
                    onSignOut={() => {}}
                />
                <button onClick={() => setLocked(true)}>Lock</button>
                <CmsModal open onClose={closed} label="Edit brand">
                    <button>Save brand</button>
                </CmsModal>
            </div>
        </LazyMotion>
    );
}

describe('LockModal', () => {
    beforeEach(() => {
        // jsdom has no layout: every element counts as shown
        vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
            {},
        ] as unknown as DOMRectList);
        render(<Screen />);
        fireEvent.click(screen.getByText('Lock'));
    });

    afterEach(() => {
        vi.restoreAllMocks();
        closed.mockClear();
    });

    // that Tab stays inside is checked in a real browser (e2e/audit/calls.mjs): jsdom lists the fields in another order
    it('5.5.5 takes the focus and cannot be closed', () => {
        const pin = screen.getByLabelText('Enter your PIN to carry on.');
        expect(pin).toHaveFocus();
        fireEvent.change(pin, { target: { value: '1234' } });

        fireEvent.keyDown(document, { key: 'Escape' });
        expect(
            screen.getByRole('dialog', { name: 'Screen locked' }),
        ).toBeInTheDocument();
        expect(pin).toHaveValue('1234');
    });

    it('3.3.9 Tab and Shift+Tab stay inside the lock window', () => {
        const pin = screen.getByLabelText('Enter your PIN to carry on.');
        pin.focus();
        fireEvent.change(pin, { target: { value: '1234' } });
        const dialog = screen.getByRole('dialog', { name: 'Screen locked' });

        for (const key of ['Tab', 'Shift+Tab']) {
            fireEvent.keyDown(document, { key });
            expect(dialog.contains(document.activeElement)).toBe(true);
        }

        fireEvent.keyDown(document, { key: 'Escape' });
        expect(dialog).toBeInTheDocument();
    });

    it('5.5.6 lies above a dialog that was open, which no longer listens', () => {
        const dialogs = screen.getAllByRole('dialog');
        expect(dialogs.at(-1)).toHaveAccessibleName('Screen locked');

        fireEvent.keyDown(document, { key: 'Escape' });
        expect(closed).not.toHaveBeenCalled();
    });
});
