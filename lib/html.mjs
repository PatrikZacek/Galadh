/** Escapes text for HTML content and attributes. */
export const esc = (value) => String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const inline = (source, link) => {
  const code = [];
  return esc(source.replace(/`([^`]+)`/g, (_, value) => `\u0000${code.push(value) - 1}\u0000`))
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => `<a href="${link(url)}">${label}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\u0000(\d+)\u0000/g, (_, index) => `<code>${esc(code[index])}</code>`);
};
export const slug = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Renders the small part of Markdown used in this repository: headings, paragraphs, lists, tables and code blocks. */
export function markdown(source, link = (url) => url) {
  const out = [];
  const blocks = source.replace(/<!--[\s\S]*?-->\n?/g, '').trim().split(/\n{2,}/);
  for (let i = 0; i < blocks.length; i++) {
    let block = blocks[i].trim();
    if (!block) continue;
    if (block.startsWith('```')) {
      while (!/\n```$/.test(block) && i + 1 < blocks.length) block += `\n\n${blocks[++i]}`;
      out.push(`<pre tabindex="0"><code>${esc(block.replace(/^```\w*\n|\n```$/g, ''))}</code></pre>`);
      continue;
    }
    const heading = block.match(/^(#{1,4}) (.+)$/);
    if (heading) { out.push(`<h${heading[1].length} id="${slug(heading[2])}">${inline(heading[2], link)}</h${heading[1].length}>`); continue; }
    const lines = block.split('\n');
    if (/^(-|\d+\.) /.test(lines[0])) {
      const tag = lines[0].startsWith('-') ? 'ul' : 'ol';
      out.push(`<${tag}>${lines.map((l) => `<li>${inline(l.replace(/^(-|\d+\.) /, ''), link)}</li>`).join('')}</${tag}>`);
      continue;
    }
    if (lines[0].startsWith('|')) {
      const cells = (line) => line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const numeric = cells(lines[1]).map((c) => c.endsWith(':'));
      const row = (line, tag) => `<tr>${cells(line).map((c, n) => `<${tag}${tag === 'th' ? ' scope="col"' : ''}${numeric[n] ? ' class="num"' : ''}>${inline(c, link)}</${tag}>`).join('')}</tr>`;
      out.push(`<div class="table" tabindex="0"><table><thead>${row(lines[0], 'th')}</thead><tbody>${lines.slice(2).map((l) => row(l, 'td')).join('')}</tbody></table></div>`);
      continue;
    }
    out.push(`<p>${inline(lines.join(' '), link)}</p>`);
  }
  return out.join('\n');
}
