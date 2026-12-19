// Fathom's Markdown summary as plain blocks for React (no HTML is injected): headings, bullet items (with their
// depth) and text. A link keeps its words and, when it is a web address, its href (Fathom links to moments in the
// recording). Bold/italic marks and backslash escapes are removed.
const LINK = /\[([^\]]*)\]\(([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)\)/g;
const clean = text => text.replace(/\\([\\`*_{}[\]()#+\-.!~|>])/g, '$1').replace(/(\*\*|__|`)/g, '');

function inline(text) {
  const parts = [];
  let at = 0;
  for (const m of text.matchAll(LINK)) {
    if (m.index > at) parts.push({text: clean(text.slice(at, m.index))});
    const href = m[2];
    parts.push(/^https?:\/\//i.test(href) ? {text: clean(m[1]), href} : {text: clean(m[1])});
    at = m.index + m[0].length;
  }
  if (at < text.length) parts.push({text: clean(text.slice(at))});
  return parts.filter(p => p.text);
}

export function summaryBlocks(markdown) {
  const blocks = [];
  for (const raw of String(markdown || '').split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const heading = raw.match(/^\s*#{1,6}\s+(.*)$/), item = raw.match(/^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/);
    if (heading) blocks.push({type: 'heading', parts: inline(heading[1])});
    else if (item) blocks.push({type: 'item', depth: Math.min(2, Math.floor(item[1].replace(/\t/g, '  ').length / 2)), parts: inline(item[2])});
    else blocks.push({type: 'text', parts: inline(raw.trim())});
  }
  return blocks;
}
