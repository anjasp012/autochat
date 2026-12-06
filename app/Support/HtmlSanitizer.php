<?php

namespace App\Support;

use DOMDocument;
use DOMElement;
use DOMNode;

class HtmlSanitizer
{
    /**
     * Tags stripped together with their inner contents.
     *
     * @var array<int, string>
     */
    private const DROP_CONTENT_TAGS = [
        'script',
        'style',
        'iframe',
        'object',
        'embed',
        'svg',
        'math',
        'form',
        'input',
        'button',
        'textarea',
        'select',
        'meta',
        'link',
        'base',
    ];

    /**
     * Tags permitted inside help center article bodies.
     *
     * @var array<int, string>
     */
    private const ALLOWED_TAGS = [
        'p',
        'br',
        'div',
        'span',
        'h1',
        'h2',
        'h3',
        'h4',
        'strong',
        'b',
        'em',
        'i',
        'u',
        's',
        'del',
        'ul',
        'ol',
        'li',
        'blockquote',
        'code',
        'pre',
        'a',
        'hr',
    ];

    /**
     * Sanitize help article content while preserving plain text and safe formatting HTML.
     */
    public static function sanitizeArticle(string $content): string
    {
        $trimmed = trim($content);
        if ($trimmed === '') {
            return '';
        }

        if (strip_tags($trimmed) === $trimmed) {
            return $trimmed;
        }

        $previousUseErrors = libxml_use_internal_errors(true);

        $dom = new DOMDocument('1.0', 'UTF-8');
        $wrapped = '<?xml encoding="utf-8" ?><div id="sanitizer-root">'.$trimmed.'</div>';
        $dom->loadHTML($wrapped, LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD);

        libxml_clear_errors();
        libxml_use_internal_errors($previousUseErrors);

        $root = $dom->getElementById('sanitizer-root');
        if (! $root) {
            return strip_tags($trimmed);
        }

        self::sanitizeChildren($root, $dom);

        $output = '';
        foreach ($root->childNodes as $child) {
            $output .= $dom->saveHTML($child);
        }

        return trim($output);
    }

    /**
     * Extract trimmed plain text from rich HTML or Markdown content.
     */
    public static function toPlainText(string $content): string
    {
        $plain = html_entity_decode(strip_tags($content), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $plain = str_replace("\u{00A0}", ' ', $plain);

        return trim($plain);
    }

    /**
     * Recursively sanitize child nodes under the given parent element.
     */
    private static function sanitizeChildren(DOMNode $parent, DOMDocument $dom): void
    {
        $children = iterator_to_array($parent->childNodes);

        foreach ($children as $node) {
            if ($node->nodeType === XML_COMMENT_NODE) {
                $parent->removeChild($node);

                continue;
            }

            if (! $node instanceof DOMElement) {
                continue;
            }

            $tag = strtolower($node->tagName);

            if (in_array($tag, self::DROP_CONTENT_TAGS, true)) {
                $parent->removeChild($node);

                continue;
            }

            self::sanitizeChildren($node, $dom);

            if (! in_array($tag, self::ALLOWED_TAGS, true)) {
                self::unwrapNode($node, $parent);

                continue;
            }

            self::sanitizeAttributes($node, $tag);
        }
    }

    /**
     * Keep only safe attributes on allowed elements.
     */
    private static function sanitizeAttributes(DOMElement $element, string $tag): void
    {
        $safeHref = null;
        if ($tag === 'a' && $element->hasAttribute('href')) {
            $candidate = trim($element->getAttribute('href'));
            if (self::isSafeUrl($candidate)) {
                $safeHref = $candidate;
            }
        }

        $attributeNames = [];
        foreach ($element->attributes as $attribute) {
            $attributeNames[] = $attribute->nodeName;
        }

        foreach ($attributeNames as $attributeName) {
            $element->removeAttribute($attributeName);
        }

        if ($tag === 'a') {
            if ($safeHref !== null) {
                $element->setAttribute('href', $safeHref);
                $element->setAttribute('target', '_blank');
                $element->setAttribute('rel', 'noopener noreferrer');
            } elseif ($element->parentNode !== null) {
                self::unwrapNode($element, $element->parentNode);
            }
        }
    }

    /**
     * Replace a disallowed wrapper element with its sanitized child nodes.
     */
    private static function unwrapNode(DOMNode $node, DOMNode $parent): void
    {
        while ($node->firstChild !== null) {
            $parent->insertBefore($node->firstChild, $node);
        }

        $parent->removeChild($node);
    }

    /**
     * Verify URL scheme is safe for clickable help links.
     */
    private static function isSafeUrl(string $url): bool
    {
        if ($url === '') {
            return false;
        }

        if (str_starts_with($url, '/')) {
            return ! str_starts_with($url, '//');
        }

        $scheme = strtolower((string) parse_url($url, PHP_URL_SCHEME));

        return in_array($scheme, ['http', 'https', 'mailto', 'tel'], true);
    }
}
