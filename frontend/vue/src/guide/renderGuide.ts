import DOMPurify from 'dompurify'
import MarkdownIt from 'markdown-it'

/**
 * Turns a guide's markdown into the HTML its article shows.
 *
 * Raw HTML in the markdown is never passed through (`html: false`), and the
 * result is sanitised as well, because the markdown comes over the network
 * from the docs service. Links to other sites open in a new tab, so following
 * one never loses the reader's place in the guide.
 */
const markdownEngine = new MarkdownIt({ html: false, linkify: false, typographer: false })

const defaultLinkOpen =
  markdownEngine.renderer.rules.link_open ??
  ((tokens, index, options, _environment, renderer) => renderer.renderToken(tokens, index, options))

markdownEngine.renderer.rules.link_open = (tokens, index, options, environment, renderer) => {
  const token = tokens[index]
  if (token && /^https?:\/\//i.test(String(token.attrGet('href') ?? ''))) {
    token.attrSet('target', '_blank')
    token.attrSet('rel', 'noopener noreferrer')
  }
  return defaultLinkOpen(tokens, index, options, environment, renderer)
}

/** The guide as sanitised HTML, ready for `v-html`. */
export function renderGuide(markdown: string): string {
  return DOMPurify.sanitize(markdownEngine.render(markdown), { ADD_ATTR: ['target'] })
}
