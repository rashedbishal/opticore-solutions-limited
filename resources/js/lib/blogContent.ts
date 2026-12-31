// Kept apart from the editor itself (RichTextEditor.tsx, which is large and loaded only when it is needed).

/** Whether the editor holds nothing a reader would see. */
export function isEmptyContent(html: string): boolean {
    return (
        !/<(img|iframe|hr|table)\b/i.test(html) &&
        html
            .replace(/<[^>]*>/g, '')
            .replace(/&nbsp;/g, ' ')
            .trim() === ''
    );
}
