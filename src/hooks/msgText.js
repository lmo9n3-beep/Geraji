export function listingMark(id) {
  return `[car:${id}]`;
}

export function parseMsg(text) {
  if (typeof text !== 'string') return { listingId: null, text: '' };
  const m = text.match(/^\[car:([^\]]+)\]\s*/);
  if (m) return { listingId: m[1], text: text.slice(m[0].length) };
  return { listingId: null, text };
}

export function previewOf(msg) {
  if (!msg) return '';
  const c = msg.content ?? msg.text;
  let body = '';
  if (typeof c === 'string') body = c;
  else if (c && typeof c === 'object') body = c.text || c.fileName || (c.image ? '📷' : c.audio ? '🎤' : '');
  return parseMsg(body).text;
}
