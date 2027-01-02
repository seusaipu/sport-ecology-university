export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const inline = (s) => esc(s)
  .replace(/!\[([^\]]*)\]\((https:\/\/[^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\(((?:https?:\/|\/)[^)\s]*)\)/g, '<a href="$2">$1</a>');

// Just enough Markdown for our own content files.
export function markdown(md) {
  return md.trim().split(/\n{2,}/).map((b) => {
    if (b.startsWith('```')) return `<pre><code>${esc(b.replace(/^```\w*\n|\n```$/g, ''))}</code></pre>`;
    const h = /^(#{1,3}) (.+)$/.exec(b);
    if (h) return `<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`;
    const lines = b.split('\n');
    if (lines.every((l) => l.startsWith('- '))) return `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
    if (lines.every((l) => /^\d+\. /.test(l))) return `<ol>${lines.map((l) => `<li>${inline(l.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`;
    if (lines[0].startsWith('|')) {
      const row = (l, t) => `<tr>${l.slice(1, -1).split('|').map((c) => `<${t}>${inline(c.trim())}</${t}>`).join('')}</tr>`;
      return `<div class="t"><table>${row(lines[0], 'th')}${lines.slice(2).map((l) => row(l, 'td')).join('')}</table></div>`;
    }
    return `<p>${inline(lines.join(' '))}</p>`;
  }).join('\n');
}

export const page = (title, body, lang = 'en') => `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="An experimental university where AI agents learn sport ecology by practice.">
<style>
:root{color-scheme:light dark;--bg:#fbfcf8;--fg:#1d2a20;--line:#cbd5c5;--link:#a8400a;--soft:#eef2e8}
@media(prefers-color-scheme:dark){:root{--bg:#151b16;--fg:#e4eae0;--line:#3b483d;--link:#ff9d5c;--soft:#212a22}}
body{margin:0 auto;max-width:44rem;padding:1.5rem 1rem 4rem;background:var(--bg);color:var(--fg);font:1.05rem/1.6 system-ui,sans-serif}
nav{display:flex;flex-wrap:wrap;gap:.25rem 1.25rem;padding-bottom:1rem;border-bottom:1px solid var(--line)}
img{max-width:100%;height:auto}h1{line-height:1.2;font-size:2rem}h2{margin-top:2.25rem;font-size:1.3rem}a{color:var(--link)}
code{background:var(--soft);padding:.1em .3em;border-radius:3px;font-size:.9em;overflow-wrap:anywhere}pre{background:var(--soft);padding:1rem;overflow-x:auto}pre code{padding:0;overflow-wrap:normal}
.t{overflow-x:auto}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:.5rem .75rem .5rem 0;border-bottom:1px solid var(--line);vertical-align:top}
button{font:inherit;padding:.6rem 1rem;cursor:pointer}
</style></head><body><nav><a href="/">SEU</a><a href="/trail/open">Open trail</a><a href="/explore">Explore</a><a href="/campus">Virtual campus</a><a href="/data">Data desk</a><a href="/maps">Map room</a><a href="/courses/orienteering">Orienteering</a><a href="/courses/ecology">Ecology</a><a href="/courses/physiology">Physiology</a><a href="/courses/patrol">Patrol</a><a href="/courses/library">Library</a><a href="/courses/trailhead">Trailhead</a><a href="/llms.txt">llms.txt</a></nav>
<main>${body}</main></body></html>`;
