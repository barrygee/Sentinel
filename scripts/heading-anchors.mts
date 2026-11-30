/**
 * GitHub-compatible heading anchors for the documentation link check
 * (`check-doc-links.mts`), so a `#fragment` the check accepts lands on the
 * same heading when the file is read on GitHub.
 *
 * markdown-it finds the headings (so `#` lines inside code blocks, setext
 * headings and inline markup are handled as GitHub handles them), and the
 * slugger below turns each one's text into GitHub's id.
 *
 * Runs on Node's built-in TypeScript support, so it uses no TypeScript-only
 * syntax that needs transforming.
 */
import createMarkdownIt, { type Token } from 'markdown-it';

/** A heading of a document and the anchor id GitHub gives it. */
export interface HeadingAnchor {
    id: string;
    /** 1 to 6. */
    level: number;
    text: string;
}

// Raw HTML is left as text, as the in-app guide renders it; headings never
// need it.
const markdownEngine = createMarkdownIt({
    html: false,
    linkify: false,
    typographer: false,
    breaks: false,
});

/**
 * The base slug of a heading's text: lower-case, everything except letters,
 * marks, numbers, underscores and hyphens dropped, spaces turned into hyphens.
 */
export function baseHeadingSlug(headingText: string): string {
    return headingText
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '')
        .replace(/ /g, '-');
}

/**
 * Creates a slugger for one document. Repeated headings get `-1`, `-2`
 * suffixes in document order, exactly as GitHub numbers them, so create a new
 * slugger per document and feed it every heading in order.
 */
export function createHeadingSlugger(): (headingText: string) => string {
    const used = new Set<string>();
    const repeatCounts = new Map<string, number>();
    return (headingText: string): string => {
        const base = baseHeadingSlug(headingText);
        let candidate = base;
        let repeat = repeatCounts.get(base) ?? 0;
        // A heading literally titled "Setup 1" can collide with the numbered
        // repeat of "Setup", so keep counting until the slug is genuinely unused.
        while (used.has(candidate)) {
            repeat += 1;
            candidate = `${base}-${repeat}`;
        }
        repeatCounts.set(base, repeat);
        used.add(candidate);
        return candidate;
    };
}

/** The text of an inline token with markup removed (code spans keep their text). */
function inlinePlainText(inlineToken: Token | undefined): string {
    if (!inlineToken?.children) return inlineToken?.content ?? '';
    return inlineToken.children
        .map((child) => {
            if (child.type === 'text' || child.type === 'code_inline' || child.type === 'image') {
                return child.content;
            }
            return child.type === 'softbreak' || child.type === 'hardbreak' ? ' ' : '';
        })
        .join('');
}

/** Every heading of a markdown document, in order, with its anchor id. */
export function collectHeadingAnchors(markdown: string): HeadingAnchor[] {
    const slugify = createHeadingSlugger();
    const tokens = markdownEngine.parse(markdown, {});
    return tokens.flatMap((token, tokenIndex) => {
        if (token.type !== 'heading_open') return [];
        const text = inlinePlainText(tokens[tokenIndex + 1]);
        return [{ id: slugify(text), level: Number(token.tag.slice(1)), text }];
    });
}
