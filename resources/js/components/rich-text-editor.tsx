import { useCallback, useEffect, useRef, useState } from 'react';
import {
    Bold,
    Italic,
    Link2,
    Link2Off,
    List,
    ListOrdered,
    Quote,
    Redo2,
    RemoveFormatting,
    Strikethrough,
    Underline,
    Undo2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    ARTICLE_HTML_CLASSES,
    extractPlainText,
    plainTextToEditorHtml,
} from '@/lib/rich-text';
import { cn } from '@/lib/utils';

interface RichTextEditorProps {
    id?: string;
    value: string;
    onChange: (nextHtml: string) => void;
    placeholder?: string;
    className?: string;
}

interface ToolbarState {
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strike: boolean;
    unorderedList: boolean;
    orderedList: boolean;
    block: 'p' | 'h2' | 'h3' | 'blockquote';
}

const INITIAL_TOOLBAR_STATE: ToolbarState = {
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    unorderedList: false,
    orderedList: false,
    block: 'p',
};

function ToolbarButton({
    active = false,
    title,
    onClick,
    children,
}: {
    active?: boolean;
    title: string;
    onClick: () => void;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            title={title}
            aria-label={title}
            onMouseDown={(e) => {
                // Prevent stealing focus & selection from contentEditable
                e.preventDefault();
            }}
            onClick={onClick}
            className={cn(
                'inline-flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-xs font-semibold transition-colors cursor-pointer',
                active
                    ? 'bg-primary text-primary-foreground shadow-2xs'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
        >
            {children}
        </button>
    );
}

export function RichTextEditor({
    id,
    value,
    onChange,
    placeholder = 'Tulis isi artikel bantuan lengkap di sini...',
    className,
}: RichTextEditorProps) {
    const editorRef = useRef<HTMLDivElement>(null);
    const lastEmittedRef = useRef<string | null>(null);
    const savedSelectionRef = useRef<Range | null>(null);

    const [toolbar, setToolbar] = useState<ToolbarState>(INITIAL_TOOLBAR_STATE);
    const [showLinkInput, setShowLinkInput] = useState(false);
    const [linkUrl, setLinkUrl] = useState('');

    const syncToolbarState = useCallback(() => {
        if (typeof document === 'undefined' || !editorRef.current) return;

        const selection = document.getSelection();
        if (!selection || !editorRef.current.contains(selection.anchorNode)) {
            return;
        }

        const rawBlock = String(document.queryCommandValue('formatBlock') || 'p')
            .replace(/[<>]/g, '')
            .toLowerCase();

        const block: ToolbarState['block'] =
            rawBlock === 'h2' || rawBlock === 'h3' || rawBlock === 'blockquote'
                ? rawBlock
                : 'p';

        setToolbar({
            bold: document.queryCommandState('bold'),
            italic: document.queryCommandState('italic'),
            underline: document.queryCommandState('underline'),
            strike: document.queryCommandState('strikeThrough'),
            unorderedList: document.queryCommandState('insertUnorderedList'),
            orderedList: document.queryCommandState('insertOrderedList'),
            block,
        });
    }, []);

    useEffect(() => {
        if (!editorRef.current) return;

        if (value === lastEmittedRef.current) {
            return;
        }

        const normalizedHtml = plainTextToEditorHtml(value);
        editorRef.current.innerHTML = normalizedHtml;
        lastEmittedRef.current = normalizedHtml;
    }, [value]);

    useEffect(() => {
        const handleSelectionChange = () => {
            syncToolbarState();
        };

        document.addEventListener('selectionchange', handleSelectionChange);
        return () => {
            document.removeEventListener('selectionchange', handleSelectionChange);
        };
    }, [syncToolbarState]);

    const emitChange = useCallback(() => {
        if (!editorRef.current) return;

        const rawHtml = editorRef.current.innerHTML;
        const plain = extractPlainText(rawHtml);
        const normalized = plain === '' ? '' : rawHtml;

        lastEmittedRef.current = normalized;
        onChange(normalized);
        syncToolbarState();
    }, [onChange, syncToolbarState]);

    const runCommand = (command: string, commandValue?: string) => {
        if (!editorRef.current) return;

        editorRef.current.focus();
        try {
            document.execCommand('defaultParagraphSeparator', false, 'p');
        } catch {
            // Some browsers ignore defaultParagraphSeparator
        }
        document.execCommand(command, false, commandValue);
        emitChange();
    };

    const toggleBlock = (tag: 'p' | 'h2' | 'h3' | 'blockquote') => {
        const nextTag = toolbar.block === tag && tag !== 'p' ? 'p' : tag;
        runCommand('formatBlock', nextTag);
    };

    const handleOpenLinkBar = () => {
        if (showLinkInput) {
            setShowLinkInput(false);
            return;
        }

        const selection = document.getSelection();
        if (selection && selection.rangeCount > 0 && editorRef.current?.contains(selection.anchorNode)) {
            savedSelectionRef.current = selection.getRangeAt(0).cloneRange();
        } else {
            savedSelectionRef.current = null;
        }

        setLinkUrl('https://');
        setShowLinkInput(true);
    };

    const handleApplyLink = () => {
        const trimmed = linkUrl.trim();
        if (!trimmed || trimmed === 'https://' || trimmed === 'http://') {
            setShowLinkInput(false);
            return;
        }

        const safeUrl = /^(https?:|mailto:|tel:|\/)/i.test(trimmed)
            ? trimmed
            : `https://${trimmed}`;

        if (!editorRef.current) return;
        editorRef.current.focus();

        const selection = document.getSelection();
        if (selection && savedSelectionRef.current) {
            selection.removeAllRanges();
            selection.addRange(savedSelectionRef.current);
        }

        if (selection && selection.isCollapsed) {
            document.execCommand(
                'insertHTML',
                false,
                `<a href="${safeUrl.replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer">${safeUrl}</a>`
            );
        } else {
            document.execCommand('createLink', false, safeUrl);
            editorRef.current.querySelectorAll('a').forEach((anchor) => {
                anchor.setAttribute('target', '_blank');
                anchor.setAttribute('rel', 'noopener noreferrer');
            });
        }

        savedSelectionRef.current = null;
        setShowLinkInput(false);
        setLinkUrl('');
        emitChange();
    };

    const isEmpty = extractPlainText(value) === '';

    return (
        <div
            className={cn(
                'rounded-xl border border-input bg-background shadow-2xs overflow-hidden focus-within:ring-2 focus-within:ring-ring/40 focus-within:border-primary/60 transition-all',
                className
            )}
        >
            {/* Formatting Toolbar */}
            <div className="flex flex-wrap items-center gap-0.5 border-b border-border/70 bg-muted/35 px-2 py-1.5">
                <ToolbarButton title="Urungkan (Undo)" onClick={() => runCommand('undo')}>
                    <Undo2 className="size-3.5" />
                </ToolbarButton>
                <ToolbarButton title="Ulangi (Redo)" onClick={() => runCommand('redo')}>
                    <Redo2 className="size-3.5" />
                </ToolbarButton>

                <span className="mx-1 h-4 w-px bg-border/80" />

                <ToolbarButton
                    active={toolbar.block === 'p'}
                    title="Teks Normal"
                    onClick={() => toggleBlock('p')}
                >
                    <span>Normal</span>
                </ToolbarButton>
                <ToolbarButton
                    active={toolbar.block === 'h2'}
                    title="Judul Besar (Heading 2)"
                    onClick={() => toggleBlock('h2')}
                >
                    <span>H2</span>
                </ToolbarButton>
                <ToolbarButton
                    active={toolbar.block === 'h3'}
                    title="Subjudul (Heading 3)"
                    onClick={() => toggleBlock('h3')}
                >
                    <span>H3</span>
                </ToolbarButton>

                <span className="mx-1 h-4 w-px bg-border/80" />

                <ToolbarButton
                    active={toolbar.bold}
                    title="Tebal (Bold)"
                    onClick={() => runCommand('bold')}
                >
                    <Bold className="size-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    active={toolbar.italic}
                    title="Miring (Italic)"
                    onClick={() => runCommand('italic')}
                >
                    <Italic className="size-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    active={toolbar.underline}
                    title="Garis Bawah (Underline)"
                    onClick={() => runCommand('underline')}
                >
                    <Underline className="size-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    active={toolbar.strike}
                    title="Coret (Strikethrough)"
                    onClick={() => runCommand('strikeThrough')}
                >
                    <Strikethrough className="size-3.5" />
                </ToolbarButton>

                <span className="mx-1 h-4 w-px bg-border/80" />

                <ToolbarButton
                    active={toolbar.unorderedList}
                    title="Daftar Poin (Bullet List)"
                    onClick={() => runCommand('insertUnorderedList')}
                >
                    <List className="size-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    active={toolbar.orderedList}
                    title="Daftar Bernomor (Numbered List)"
                    onClick={() => runCommand('insertOrderedList')}
                >
                    <ListOrdered className="size-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    active={toolbar.block === 'blockquote'}
                    title="Kutipan (Quote)"
                    onClick={() => toggleBlock('blockquote')}
                >
                    <Quote className="size-3.5" />
                </ToolbarButton>

                <span className="mx-1 h-4 w-px bg-border/80" />

                <ToolbarButton
                    active={showLinkInput}
                    title="Sisipkan Tautan (Link)"
                    onClick={handleOpenLinkBar}
                >
                    <Link2 className="size-3.5" />
                </ToolbarButton>
                <ToolbarButton title="Hapus Tautan" onClick={() => runCommand('unlink')}>
                    <Link2Off className="size-3.5" />
                </ToolbarButton>
                <ToolbarButton title="Bersihkan Format" onClick={() => runCommand('removeFormat')}>
                    <RemoveFormatting className="size-3.5" />
                </ToolbarButton>
            </div>

            {/* Inline URL bar */}
            {showLinkInput && (
                <div className="flex flex-wrap items-center gap-2 border-b border-border/70 bg-muted/20 px-3 py-2">
                    <Input
                        type="url"
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                handleApplyLink();
                            }
                            if (e.key === 'Escape') {
                                setShowLinkInput(false);
                            }
                        }}
                        placeholder="https://contoh.com"
                        className="h-8 flex-1 min-w-[180px] text-xs rounded-lg bg-background"
                        autoFocus
                    />
                    <Button
                        type="button"
                        size="sm"
                        onClick={handleApplyLink}
                        className="h-8 px-3 text-xs font-semibold rounded-lg cursor-pointer"
                    >
                        Pasang Link
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowLinkInput(false)}
                        className="h-8 px-2.5 text-xs rounded-lg cursor-pointer"
                    >
                        Batal
                    </Button>
                </div>
            )}

            {/* Editable WYSIWYG Canvas */}
            <div className="relative">
                {isEmpty && (
                    <div className="pointer-events-none absolute left-3.5 top-3 text-xs text-muted-foreground/80 select-none">
                        {placeholder}
                    </div>
                )}

                <div
                    id={id}
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    onFocus={() => {
                        try {
                            document.execCommand('defaultParagraphSeparator', false, 'p');
                        } catch {
                            // Ignore unsupported command
                        }
                    }}
                    onInput={emitChange}
                    onKeyUp={syncToolbarState}
                    onMouseUp={syncToolbarState}
                    className={cn(
                        'min-h-[240px] max-h-[380px] overflow-y-auto px-3.5 py-3 text-foreground focus:outline-none',
                        ARTICLE_HTML_CLASSES,
                        '[&_blockquote]:text-muted-foreground [&_code]:bg-muted [&_pre]:bg-muted [&_hr]:border-border'
                    )}
                />
            </div>
        </div>
    );
}
