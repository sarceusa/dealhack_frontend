// What the CIM page says about the Principal Editor (backend/collateral/editor.py editor_state): the real step while it
// reviews the rendered version (approval waits for it), and afterwards what is still open and what it corrected.

export function editorStatus(editor) {
  if (editor?.state === 'waiting') { // the version's slides are rendered first; the review follows
    return editor.round ? {step: `Principal Editor: rendering the corrected version (round ${editor.round} of ${editor.maxRounds || 2})`,
      note: 'It reviews the corrected version next; APPROVE CIM unlocks when the review is finished.'}
      : {step: 'Rendering the slides', note: 'The Principal Editor reviews them next; APPROVE CIM unlocks when the review is finished.'};
  }
  if (!['queued', 'running'].includes(editor?.state)) return null;
  let step = 'Principal Editor: waiting to start';
  if (editor.state === 'running') {
    if (editor.step === 'reviewing') {
      step = editor.total > 1 ? `Principal Editor: reviewing the text (part ${Math.min(editor.done + 1, editor.total)} of ${editor.total})`
        : 'Principal Editor: reviewing the text';
    } else if (editor.step === 'images') { // a vision model looks at the rendered page images (OM-07 B6, IMG-02)
      step = editor.total > 1 ? `Principal Editor: looking at the page images (part ${Math.min(editor.done + 1, editor.total)} of ${editor.total})`
        : 'Principal Editor: looking at the page images';
    } else if (editor.step === 'correcting') {
      step = `Principal Editor: correcting the pages it flagged (round ${(editor.round || 0) + 1} of ${editor.maxRounds || 2})`;
    } else step = 'Principal Editor: checking the rendered pages';
  }
  return {step, note: 'APPROVE CIM unlocks when the review is finished.'};
}

// Whether the latest version's review is still to come, so the page keeps asking for news: also while its slides are being
// rendered, and when the reply was read just as a newer version was made or the review ended.
export function reviewPending(cim) {
  const editor = cim?.editor || {};
  if (['waiting', 'queued', 'running'].includes(editor.state)) return true;
  if (!cim?.number) return false;
  return cim.status === 'superseded' || (editor.version != null && editor.version !== cim.number)
    || (cim.status === 'qa' && editor.state === 'done');
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function editorSummary(editor) {
  if (editor?.state !== 'done') return null;
  const {critical = 0, major = 0, minor = 0} = editor.counts || {};
  const blocking = [critical && `${critical} critical`, major && `${major} major`].filter(Boolean);
  let text = blocking.length ? `Principal Editor: ${blocking.join(' and ')} problem${critical + major === 1 ? '' : 's'} to fix`
    : 'Principal Editor: no open problems';
  text += ` on v${editor.version}`;
  if (minor && blocking.length) text += ` (${minor} minor)`;
  if (editor.round) text += `, after ${plural(editor.round, 'automatic correction round')}`;
  // Skipped or incomplete image review (no approved vision model, or the AI could not run) is said, never hidden.
  return editor.images?.note ? `${text}. ${editor.images.note}` : `${text}.`;
}
