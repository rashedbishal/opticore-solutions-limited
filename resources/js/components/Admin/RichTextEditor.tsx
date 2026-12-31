import type { Editor } from '@tiptap/react';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import {
    Table,
    TableCell,
    TableHeader,
    TableRow,
} from '@tiptap/extension-table';
import TextAlign from '@tiptap/extension-text-align';
import { Color, FontSize, TextStyle } from '@tiptap/extension-text-style';
import Youtube from '@tiptap/extension-youtube';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
    AlignCenter,
    AlignJustify,
    AlignLeft,
    AlignRight,
    Bold,
    CodeXml,
    FileCode,
    Highlighter,
    ImagePlus,
    Italic,
    Link2,
    List,
    ListOrdered,
    Minus,
    Quote,
    Redo2,
    RemoveFormatting,
    Strikethrough,
    Table2,
    Underline as UnderlineIcon,
    Undo2,
    Unlink,
    Video as YoutubeIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/apiFetch';
import adminRoutes from '@/routes/admin';

/**
 * The blog content editor (a rich WYSIWYG): it works on, and saves, ordinary HTML. Pictures are uploaded at once (the
 * server converts them to WebP and keeps them temporary); they only become permanent when the post is saved, and a
 * picture taken out of the content is deleted from storage only then. The server cleans the HTML again on every save.
 */

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** A picture: where it is, what it shows (alt text), how wide it is, which side it sits on and its caption. */
const BlogImage = Image.extend({
    addAttributes() {
        return {
            src: { default: null },
            alt: { default: null },
            width: { default: null },
            align: { default: 'center' },
            caption: { default: '' },
        };
    },
    parseHTML() {
        return [
            {
                tag: 'figure',
                getAttrs: (element) => {
                    const figure = element as HTMLElement;
                    const img = figure.querySelector('img');

                    if (!img) {
                        return false;
                    }

                    const cls = figure.getAttribute('class') ?? '';

                    return {
                        src: img.getAttribute('src'),
                        alt: img.getAttribute('alt') || null,
                        width: figure.style.width || null,
                        align: cls.includes('img-left')
                            ? 'left'
                            : cls.includes('img-right')
                              ? 'right'
                              : 'center',
                        caption:
                            figure.querySelector('figcaption')?.textContent ??
                            '',
                    };
                },
            },
            {
                tag: 'img[src]',
                getAttrs: (element) => {
                    const img = element as HTMLElement;

                    return {
                        src: img.getAttribute('src'),
                        alt: img.getAttribute('alt') || null,
                        width: img.style.width || null,
                        align: 'center',
                        caption: '',
                    };
                },
            },
        ];
    },
    renderHTML({ node }) {
        const { src, alt, width, align, caption } = node.attrs;
        const figure: unknown[] = [
            'figure',
            {
                class: `img-${align}`,
                ...(width ? { style: `width: ${width};` } : {}),
            },
            ['img', { src, alt: alt ?? '' }],
        ];

        if (caption) {
            figure.push(['figcaption', {}, caption]);
        }

        return figure as never;
    },
});

/** An old post is plain text with line breaks: show it as paragraphs. Content that is already HTML is left as it is. */
function toHtml(content: string): string {
    if (/<[a-z][\s\S]*>/i.test(content)) {
        return content;
    }

    return content
        .split(/\n{1,}/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map(
            (line) =>
                `<p>${line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`,
        )
        .join('');
}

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

const FONT_SIZES = [
    ['Small', '13px'],
    ['Normal', ''],
    ['Large', '20px'],
    ['Larger', '26px'],
    ['Huge', '34px'],
] as const;

function Btn({
    label,
    on,
    active = false,
    disabled = false,
    children,
}: {
    label: string;
    on: () => void;
    active?: boolean;
    disabled?: boolean;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            data-plain
            title={label}
            aria-label={label}
            aria-pressed={active}
            disabled={disabled}
            // (keeps the selection in the text while a toolbar button is pressed)
            onMouseDown={(e) => e.preventDefault()}
            onClick={on}
            className="rte-btn"
        >
            {children}
        </button>
    );
}

const Sep = () => <span className="rte-sep" aria-hidden="true" />;

export default function RichTextEditor({
    value,
    onChange,
    onBusyChange,
}: {
    value: string;
    onChange: (html: string) => void;
    /** true while a picture is being uploaded (the form should not be saved yet) */
    onBusyChange?: (busy: boolean) => void;
}) {
    const [source, setSource] = useState(false);
    const [sourceText, setSourceText] = useState('');
    const [panel, setPanel] = useState<null | 'link' | 'video'>(null);
    const [panelText, setPanelText] = useState('');
    const [message, setMessage] = useState<string | null>(null);
    const [uploading, setUploading] = useState(0);
    const fileInput = useRef<HTMLInputElement>(null);
    const editorRef = useRef<Editor | null>(null);

    const uploadAndInsert = async (file: File, at?: number) => {
        setMessage(null);

        if (!file.type.startsWith('image/')) {
            setMessage('Only pictures can be added here.');

            return;
        }

        if (file.size > MAX_IMAGE_BYTES) {
            setMessage('The picture is too big: at most 5 MB.');

            return;
        }

        setUploading((n) => n + 1);

        try {
            const body = new FormData();
            body.append('image', file);
            const { data } = await api.post<{ id: number; url: string }>(
                adminRoutes.blogs.images.store.url(),
                body,
            );
            const alt = file.name
                .replace(/\.[^.]+$/, '')
                .replace(/[-_]+/g, ' ');
            const chain = editorRef.current?.chain().focus();
            const node = {
                type: 'image',
                attrs: { src: data.url, alt, width: null, align: 'center' },
            };

            if (at !== undefined) {
                chain?.insertContentAt(at, node).run();
            } else {
                chain?.insertContent(node).run();
            }
        } catch (error) {
            const reason = (
                error as {
                    responseData?: { errors?: { image?: string[] } };
                }
            ).responseData?.errors?.image?.[0];

            setMessage(
                reason ?? 'The picture could not be uploaded. Try again.',
            );
        } finally {
            setUploading((n) => n - 1);
        }
    };

    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                heading: { levels: [1, 2, 3, 4] },
                link: {
                    openOnClick: false,
                    autolink: true,
                    HTMLAttributes: {
                        rel: 'noopener noreferrer',
                        target: '_blank',
                    },
                },
            }),
            TextStyle,
            Color,
            FontSize,
            Highlight.configure({ multicolor: true }),
            TextAlign.configure({ types: ['heading', 'paragraph'] }),
            Table.configure({ resizable: false }),
            TableRow,
            TableHeader,
            TableCell,
            BlogImage.configure({ allowBase64: false }),
            Youtube.configure({
                nocookie: true,
                width: 640,
                height: 360,
                controls: true,
            }),
        ],
        content: toHtml(value),
        editorProps: {
            attributes: {
                class: 'rte-content',
                'aria-label': 'Content',
                role: 'textbox',
            },
            handlePaste: (_view, event) => {
                const files = Array.from(
                    event.clipboardData?.files ?? [],
                ).filter((f) => f.type.startsWith('image/'));

                if (files.length === 0) {
                    return false;
                }

                files.forEach((f) => void uploadAndInsert(f));

                return true;
            },
            handleDrop: (view, event) => {
                const files = Array.from(
                    event.dataTransfer?.files ?? [],
                ).filter((f) => f.type.startsWith('image/'));

                if (files.length === 0) {
                    return false;
                }

                const at = view.posAtCoords({
                    left: event.clientX,
                    top: event.clientY,
                })?.pos;

                files.forEach((f) => void uploadAndInsert(f, at));

                return true;
            },
        },
        onUpdate: ({ editor: e }) => onChange(e.isEmpty ? '' : e.getHTML()),
    });

    useEffect(() => {
        editorRef.current = editor;
    }, [editor]);

    useEffect(() => {
        onBusyChange?.(uploading > 0);
    }, [uploading, onBusyChange]);

    const s = useEditorState({
        editor,
        selector: ({ editor: e }) =>
            e
                ? {
                      bold: e.isActive('bold'),
                      italic: e.isActive('italic'),
                      underline: e.isActive('underline'),
                      strike: e.isActive('strike'),
                      code: e.isActive('code'),
                      bullet: e.isActive('bulletList'),
                      ordered: e.isActive('orderedList'),
                      quote: e.isActive('blockquote'),
                      codeBlock: e.isActive('codeBlock'),
                      link: e.isActive('link'),
                      left: e.isActive({ textAlign: 'left' }),
                      center: e.isActive({ textAlign: 'center' }),
                      right: e.isActive({ textAlign: 'right' }),
                      justify: e.isActive({ textAlign: 'justify' }),
                      inTable: e.isActive('table'),
                      image: e.isActive('image'),
                      imageAttrs: e.isActive('image')
                          ? (e.getAttributes('image') as {
                                alt: string | null;
                                width: string | null;
                                align: string;
                                caption: string;
                            })
                          : null,
                      block: e.isActive('heading', { level: 1 })
                          ? 'h1'
                          : e.isActive('heading', { level: 2 })
                            ? 'h2'
                            : e.isActive('heading', { level: 3 })
                              ? 'h3'
                              : e.isActive('heading', { level: 4 })
                                ? 'h4'
                                : 'p',
                      fontSize:
                          (e.getAttributes('textStyle').fontSize as
                              | string
                              | undefined) ?? '',
                      color:
                          (e.getAttributes('textStyle').color as
                              | string
                              | undefined) ?? '#151a28',
                      canUndo: e.can().undo(),
                      canRedo: e.can().redo(),
                  }
                : null,
    });

    if (!editor || !s) {
        return null;
    }

    const toggleSource = () => {
        if (!source) {
            setSourceText(editor.getHTML());
            setSource(true);

            return;
        }

        editor.commands.setContent(toHtml(sourceText), { emitUpdate: true });
        setSource(false);
    };

    const openPanel = (kind: 'link' | 'video') => {
        setPanelText(
            kind === 'link'
                ? ((editor.getAttributes('link').href as string | undefined) ??
                      'https://')
                : '',
        );
        setPanel(panel === kind ? null : kind);
    };

    const applyPanel = () => {
        const text = panelText.trim();

        if (panel === 'link') {
            if (text === '') {
                editor
                    .chain()
                    .focus()
                    .extendMarkRange('link')
                    .unsetLink()
                    .run();
            } else if (/^(https?:\/\/|mailto:|tel:|\/)/i.test(text)) {
                editor
                    .chain()
                    .focus()
                    .extendMarkRange('link')
                    .setLink({ href: text })
                    .run();
            } else {
                setMessage(
                    'A link must start with https://, http://, mailto: or tel:',
                );

                return;
            }
        } else if (panel === 'video') {
            if (
                !/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(
                    text,
                )
            ) {
                setMessage(
                    'Paste a YouTube link, for example https://www.youtube.com/watch?v=…',
                );

                return;
            }

            editor.chain().focus().setYoutubeVideo({ src: text }).run();
        }

        setMessage(null);
        setPanel(null);
    };

    const image = s.imageAttrs;
    const setImage = (attrs: Record<string, unknown>) =>
        editor.chain().focus().updateAttributes('image', attrs).run();

    return (
        <div className="rte" data-plain-region>
            <div className="rte-toolbar" role="toolbar" aria-label="Formatting">
                <Btn
                    label="Undo"
                    on={() => editor.chain().focus().undo().run()}
                    disabled={!s.canUndo}
                >
                    <Undo2 />
                </Btn>
                <Btn
                    label="Redo"
                    on={() => editor.chain().focus().redo().run()}
                    disabled={!s.canRedo}
                >
                    <Redo2 />
                </Btn>
                <Sep />
                <select
                    data-plain
                    aria-label="Text style"
                    className="rte-select"
                    value={s.block}
                    onChange={(e) => {
                        const v = e.target.value;
                        const chain = editor.chain().focus();

                        if (v === 'p') {
                            chain.setParagraph().run();
                        } else {
                            chain
                                .setHeading({
                                    level: Number(v.slice(1)) as 1 | 2 | 3 | 4,
                                })
                                .run();
                        }
                    }}
                >
                    <option value="p">Paragraph</option>
                    <option value="h1">Heading 1</option>
                    <option value="h2">Heading 2</option>
                    <option value="h3">Heading 3</option>
                    <option value="h4">Heading 4</option>
                </select>
                <select
                    data-plain
                    aria-label="Text size"
                    className="rte-select"
                    value={s.fontSize}
                    onChange={(e) => {
                        const v = e.target.value;

                        if (v === '') {
                            editor.chain().focus().unsetFontSize().run();
                        } else {
                            editor.chain().focus().setFontSize(v).run();
                        }
                    }}
                >
                    {FONT_SIZES.map(([name, size]) => (
                        <option key={name} value={size}>
                            {name}
                        </option>
                    ))}
                </select>
                <Sep />
                <Btn
                    label="Bold"
                    active={s.bold}
                    on={() => editor.chain().focus().toggleBold().run()}
                >
                    <Bold />
                </Btn>
                <Btn
                    label="Italic"
                    active={s.italic}
                    on={() => editor.chain().focus().toggleItalic().run()}
                >
                    <Italic />
                </Btn>
                <Btn
                    label="Underline"
                    active={s.underline}
                    on={() => editor.chain().focus().toggleUnderline().run()}
                >
                    <UnderlineIcon />
                </Btn>
                <Btn
                    label="Strikethrough"
                    active={s.strike}
                    on={() => editor.chain().focus().toggleStrike().run()}
                >
                    <Strikethrough />
                </Btn>
                <Btn
                    label="Inline code"
                    active={s.code}
                    on={() => editor.chain().focus().toggleCode().run()}
                >
                    <CodeXml />
                </Btn>
                <label className="rte-btn rte-color" title="Text colour">
                    <span
                        aria-hidden="true"
                        style={{ borderBottomColor: s.color }}
                    >
                        A
                    </span>
                    <input
                        type="color"
                        data-plain
                        aria-label="Text colour"
                        value={
                            /^#[0-9a-f]{6}$/i.test(s.color)
                                ? s.color
                                : '#151a28'
                        }
                        onChange={(e) =>
                            editor
                                .chain()
                                .focus()
                                .setColor(e.target.value)
                                .run()
                        }
                    />
                </label>
                <label className="rte-btn rte-color" title="Highlight colour">
                    <Highlighter />
                    <input
                        type="color"
                        data-plain
                        aria-label="Highlight colour"
                        defaultValue="#fff3a3"
                        onChange={(e) =>
                            editor
                                .chain()
                                .focus()
                                .setHighlight({ color: e.target.value })
                                .run()
                        }
                    />
                </label>
                <Btn
                    label="Clear colour and highlight"
                    on={() =>
                        editor
                            .chain()
                            .focus()
                            .unsetColor()
                            .unsetHighlight()
                            .run()
                    }
                >
                    <RemoveFormatting />
                </Btn>
                <Sep />
                <Btn
                    label="Align left"
                    active={s.left}
                    on={() => editor.chain().focus().setTextAlign('left').run()}
                >
                    <AlignLeft />
                </Btn>
                <Btn
                    label="Align centre"
                    active={s.center}
                    on={() =>
                        editor.chain().focus().setTextAlign('center').run()
                    }
                >
                    <AlignCenter />
                </Btn>
                <Btn
                    label="Align right"
                    active={s.right}
                    on={() =>
                        editor.chain().focus().setTextAlign('right').run()
                    }
                >
                    <AlignRight />
                </Btn>
                <Btn
                    label="Justify"
                    active={s.justify}
                    on={() =>
                        editor.chain().focus().setTextAlign('justify').run()
                    }
                >
                    <AlignJustify />
                </Btn>
                <Sep />
                <Btn
                    label="Bulleted list"
                    active={s.bullet}
                    on={() => editor.chain().focus().toggleBulletList().run()}
                >
                    <List />
                </Btn>
                <Btn
                    label="Numbered list"
                    active={s.ordered}
                    on={() => editor.chain().focus().toggleOrderedList().run()}
                >
                    <ListOrdered />
                </Btn>
                <Btn
                    label="Quote"
                    active={s.quote}
                    on={() => editor.chain().focus().toggleBlockquote().run()}
                >
                    <Quote />
                </Btn>
                <Btn
                    label="Code block"
                    active={s.codeBlock}
                    on={() => editor.chain().focus().toggleCodeBlock().run()}
                >
                    <FileCode />
                </Btn>
                <Btn
                    label="Divider line"
                    on={() => editor.chain().focus().setHorizontalRule().run()}
                >
                    <Minus />
                </Btn>
                <Sep />
                <Btn
                    label="Link"
                    active={s.link || panel === 'link'}
                    on={() => openPanel('link')}
                >
                    <Link2 />
                </Btn>
                <Btn
                    label="Remove link"
                    disabled={!s.link}
                    on={() =>
                        editor
                            .chain()
                            .focus()
                            .extendMarkRange('link')
                            .unsetLink()
                            .run()
                    }
                >
                    <Unlink />
                </Btn>
                <Btn
                    label="Add picture"
                    disabled={uploading > 0}
                    on={() => fileInput.current?.click()}
                >
                    <ImagePlus />
                </Btn>
                <Btn
                    label="YouTube video"
                    active={panel === 'video'}
                    on={() => openPanel('video')}
                >
                    <YoutubeIcon />
                </Btn>
                <Btn
                    label="Insert table"
                    on={() =>
                        editor
                            .chain()
                            .focus()
                            .insertTable({
                                rows: 3,
                                cols: 3,
                                withHeaderRow: true,
                            })
                            .run()
                    }
                >
                    <Table2 />
                </Btn>
                <Sep />
                <Btn
                    label={source ? 'Back to the editor' : 'Show the HTML'}
                    active={source}
                    on={toggleSource}
                >
                    <span className="rte-text">HTML</span>
                </Btn>
                <input
                    ref={fileInput}
                    type="file"
                    data-plain
                    accept="image/*"
                    multiple
                    className="sr-only"
                    tabIndex={-1}
                    aria-label="Add picture"
                    onChange={(e) => {
                        Array.from(e.target.files ?? []).forEach(
                            (f) => void uploadAndInsert(f),
                        );
                        e.target.value = '';
                    }}
                />
            </div>

            {panel && (
                <div className="rte-panel">
                    <input
                        type="text"
                        data-plain
                        autoFocus
                        aria-label={
                            panel === 'link'
                                ? 'Link address'
                                : 'YouTube address'
                        }
                        placeholder={
                            panel === 'link'
                                ? 'https://…  (empty removes the link)'
                                : 'https://www.youtube.com/watch?v=…'
                        }
                        value={panelText}
                        onChange={(e) => setPanelText(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                applyPanel();
                            }

                            if (e.key === 'Escape') {
                                setPanel(null);
                            }
                        }}
                    />
                    <button
                        type="button"
                        data-plain
                        className="rte-go"
                        onClick={applyPanel}
                    >
                        {panel === 'link' ? 'Apply link' : 'Add video'}
                    </button>
                    <button
                        type="button"
                        data-plain
                        className="rte-cancel"
                        onClick={() => setPanel(null)}
                    >
                        Cancel
                    </button>
                </div>
            )}

            {s.inTable && (
                <div
                    className="rte-panel rte-table-tools"
                    role="toolbar"
                    aria-label="Table"
                >
                    {[
                        [
                            'Column before',
                            () =>
                                editor.chain().focus().addColumnBefore().run(),
                        ],
                        [
                            'Column after',
                            () => editor.chain().focus().addColumnAfter().run(),
                        ],
                        [
                            'Delete column',
                            () => editor.chain().focus().deleteColumn().run(),
                        ],
                        [
                            'Row above',
                            () => editor.chain().focus().addRowBefore().run(),
                        ],
                        [
                            'Row below',
                            () => editor.chain().focus().addRowAfter().run(),
                        ],
                        [
                            'Delete row',
                            () => editor.chain().focus().deleteRow().run(),
                        ],
                        [
                            'Header row',
                            () =>
                                editor.chain().focus().toggleHeaderRow().run(),
                        ],
                        [
                            'Merge cells',
                            () => editor.chain().focus().mergeCells().run(),
                        ],
                        [
                            'Split cell',
                            () => editor.chain().focus().splitCell().run(),
                        ],
                        [
                            'Delete table',
                            () => editor.chain().focus().deleteTable().run(),
                        ],
                    ].map(([label, run]) => (
                        <button
                            key={label as string}
                            type="button"
                            data-plain
                            className="rte-go"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={run as () => void}
                        >
                            {label as string}
                        </button>
                    ))}
                </div>
            )}

            {image && (
                <div
                    className="rte-panel rte-image-tools"
                    role="group"
                    aria-label="Picture"
                >
                    <label>
                        Description (alt text)
                        <input
                            type="text"
                            data-plain
                            value={image.alt ?? ''}
                            placeholder="Describe the picture"
                            onChange={(e) => setImage({ alt: e.target.value })}
                        />
                    </label>
                    <label>
                        Caption
                        <input
                            type="text"
                            data-plain
                            value={image.caption ?? ''}
                            placeholder="Shown under the picture"
                            onChange={(e) =>
                                setImage({ caption: e.target.value })
                            }
                        />
                    </label>
                    <div className="rte-image-row">
                        <span>Size</span>
                        {[
                            ['Small', '25%'],
                            ['Medium', '50%'],
                            ['Large', '75%'],
                            ['Full', null],
                        ].map(([name, w]) => (
                            <button
                                key={name as string}
                                type="button"
                                data-plain
                                className="rte-go"
                                aria-pressed={image.width === w}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => setImage({ width: w })}
                            >
                                {name as string}
                            </button>
                        ))}
                        <input
                            type="range"
                            data-plain
                            min={10}
                            max={100}
                            step={5}
                            aria-label="Picture width"
                            value={parseInt(image.width ?? '100', 10) || 100}
                            onChange={(e) =>
                                setImage({
                                    width:
                                        e.target.value === '100'
                                            ? null
                                            : `${e.target.value}%`,
                                })
                            }
                        />
                    </div>
                    <div className="rte-image-row">
                        <span>Position</span>
                        {[
                            ['Left', 'left'],
                            ['Centre', 'center'],
                            ['Right', 'right'],
                        ].map(([name, a]) => (
                            <button
                                key={a}
                                type="button"
                                data-plain
                                className="rte-go"
                                aria-pressed={image.align === a}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => setImage({ align: a })}
                            >
                                {name}
                            </button>
                        ))}
                        <button
                            type="button"
                            data-plain
                            className="rte-cancel"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() =>
                                editor.chain().focus().deleteSelection().run()
                            }
                        >
                            Remove picture
                        </button>
                    </div>
                </div>
            )}

            {(message || uploading > 0) && (
                <p
                    role={message ? 'alert' : 'status'}
                    className={message ? 'rte-note rte-error' : 'rte-note'}
                >
                    {message ?? 'Uploading the picture…'}
                </p>
            )}

            {source ? (
                <textarea
                    data-plain
                    aria-label="Content (HTML)"
                    className="rte-source"
                    value={sourceText}
                    onChange={(e) => {
                        setSourceText(e.target.value);
                        onChange(e.target.value);
                    }}
                    rows={16}
                />
            ) : (
                <EditorContent editor={editor} />
            )}
        </div>
    );
}
