export const ARTICLE_HTML_CLASSES = [
    'text-xs sm:text-[13px] leading-relaxed break-words',
    '[&_p]:mb-2.5 [&_p:last-child]:mb-0',
    '[&_h1]:text-base sm:[&_h1]:text-lg [&_h1]:font-bold [&_h1]:mt-3 [&_h1]:mb-2',
    '[&_h2]:text-sm sm:[&_h2]:text-base [&_h2]:font-bold [&_h2]:mt-3 [&_h2]:mb-1.5',
    '[&_h3]:text-xs sm:[&_h3]:text-sm [&_h3]:font-bold [&_h3]:mt-2.5 [&_h3]:mb-1',
    '[&_h4]:text-xs [&_h4]:font-bold [&_h4]:mt-2 [&_h4]:mb-1',
    '[&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-2 [&_ul]:space-y-1',
    '[&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-2 [&_ol]:space-y-1',
    '[&_li]:leading-relaxed',
    '[&_blockquote]:border-l-2 [&_blockquote]:border-amber-400 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-neutral-600 [&_blockquote]:my-2.5',
    '[&_a]:text-amber-600 [&_a]:underline [&_a]:font-semibold [&_a]:break-all hover:[&_a]:opacity-80',
    '[&_strong]:font-bold [&_b]:font-bold',
    '[&_em]:italic [&_i]:italic [&_u]:underline [&_s]:line-through [&_del]:line-through',
    '[&_code]:rounded [&_code]:bg-neutral-100 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[11px]',
    '[&_pre]:rounded-xl [&_pre]:bg-neutral-100 [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-[11px] [&_pre]:overflow-x-auto [&_pre]:my-2.5',
    '[&_hr]:my-3 [&_hr]:border-neutral-200',
].join(' ');

const HTML_TAG_REGEX = /<\/?(?:p|div|br|h[1-6]|ul|ol|li|strong|b|em|i|u|s|del|a|blockquote|code|pre|span|hr)\b[^>]*>/i;

const ALLOWED_TAGS = new Set([
    'P',
    'BR',
    'DIV',
    'SPAN',
    'H1',
    'H2',
    'H3',
    'H4',
    'STRONG',
    'B',
    'EM',
    'I',
    'U',
    'S',
    'DEL',
    'UL',
    'OL',
    'LI',
    'BLOCKQUOTE',
    'CODE',
    'PRE',
    'A',
    'HR',
]);

const DROP_TAGS = new Set([
    'SCRIPT',
    'STYLE',
    'IFRAME',
    'OBJECT',
    'EMBED',
    'SVG',
    'MATH',
    'FORM',
    'INPUT',
    'BUTTON',
    'TEXTAREA',
    'SELECT',
    'META',
    'LINK',
    'BASE',
]);

export function hasHtmlMarkup(content: string): boolean {
    return HTML_TAG_REGEX.test(content);
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

export function plainTextToEditorHtml(content: string): string {
    const trimmed = content.trim();
    if (!trimmed) {
        return '';
    }
    if (hasHtmlMarkup(trimmed)) {
        return sanitizeArticleHtml(trimmed);
    }

    return trimmed
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((line) => (line.trim() === '' ? '<p><br></p>' : `<p>${escapeHtml(line)}</p>`))
        .join('');
}

function isSafeHref(url: string): boolean {
    const trimmed = url.trim();
    if (!trimmed) {
        return false;
    }
    if (trimmed.startsWith('/')) {
        return !trimmed.startsWith('//');
    }

    return /^(https?:|mailto:|tel:)/i.test(trimmed);
}

export function sanitizeArticleHtml(rawHtml: string): string {
    if (!rawHtml.trim()) {
        return '';
    }

    if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
        return rawHtml;
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${rawHtml}</div>`, 'text/html');
    const root = doc.body.firstElementChild;

    if (!root) {
        return '';
    }

    const walk = (parent: Element) => {
        const children = Array.from(parent.childNodes);
        for (const node of children) {
            if (node.nodeType === Node.COMMENT_NODE) {
                parent.removeChild(node);
                continue;
            }

            if (node.nodeType !== Node.ELEMENT_NODE) {
                continue;
            }

            const el = node as Element;
            const tag = el.tagName.toUpperCase();

            if (DROP_TAGS.has(tag)) {
                parent.removeChild(el);
                continue;
            }

            walk(el);

            if (!ALLOWED_TAGS.has(tag)) {
                while (el.firstChild) {
                    parent.insertBefore(el.firstChild, el);
                }
                parent.removeChild(el);
                continue;
            }

            const safeHref = tag === 'A' ? el.getAttribute('href') : null;
            for (const attr of Array.from(el.attributes)) {
                el.removeAttribute(attr.name);
            }

            if (tag === 'A') {
                if (safeHref && isSafeHref(safeHref)) {
                    el.setAttribute('href', safeHref.trim());
                    el.setAttribute('target', '_blank');
                    el.setAttribute('rel', 'noopener noreferrer');
                } else {
                    while (el.firstChild) {
                        parent.insertBefore(el.firstChild, el);
                    }
                    parent.removeChild(el);
                }
            }
        }
    };

    walk(root);

    return root.innerHTML.trim();
}

export function extractPlainText(content: string): string {
    if (!content) {
        return '';
    }

    if (hasHtmlMarkup(content) && typeof window !== 'undefined' && typeof DOMParser !== 'undefined') {
        const doc = new DOMParser().parseFromString(content, 'text/html');
        return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
    }

    return content
        .replace(/<[^>]+>/g, ' ')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/!\[.*?\]\(.*?\)/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/[#>*_`~-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}
