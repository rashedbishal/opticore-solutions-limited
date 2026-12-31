/** The server's limits for an announcement (AnnouncementController::store, admin and staff). */
export const TITLE_MAX = 160;
export const BODY_MAX = 5000;
export const TARGETS_MAX = 500;

/** Characters as the server counts them: without the spaces around the text, and an emoji as one. */
export const countCharacters = (text: string) => [...text.trim()].length;

/** What still has to change in the title or message before it can be sent, or null. */
export function textProblem(title: string, body: string): string | null {
    const long = countCharacters(title) - TITLE_MAX;
    const longBody = countCharacters(body) - BODY_MAX;

    if (long > 0) {
        return `Shorten the title by ${long}.`;
    }

    if (longBody > 0) {
        return `Shorten the message by ${longBody}.`;
    }

    if (!title.trim()) {
        return 'Write a title.';
    }

    return body.trim() ? null : 'Write a message.';
}
