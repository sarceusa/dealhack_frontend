// The broker's own interview questions, learned per industry (D123): the words for one habit and its button.
const deals = n => `${n} deal${n === 1 ? '' : 's'}`;

export function habitText(item) {
  if (item.kind === 'added') return {label: 'Added', text: item.text, note: `You added it in ${deals(item.deals)}`, action: 'Stop using'};
  if (item.kind === 'removed') return {label: 'Left out', text: item.text, note: `You removed it in your last ${deals(item.deals)}`, action: 'Put back'};
  if (item.kind === 'reworded') return {label: 'Your words', text: item.text, note: `Instead of: ${item.was}`, action: 'Use standard'};
  if (item.kind === 'required') return {label: item.required ? 'Required' : 'Optional', text: item.text, note: `You made it ${item.required ? 'required' : 'optional'} in your last ${deals(item.deals)}`, action: 'Use standard'};
  if (item.kind === 'moved') return {label: 'Moved', text: item.count === 1 ? item.text : `${item.count} questions`, note: item.was === item.section ? `To another place in ${item.section}, in your last ${deals(item.deals)}` : `From ${item.was} to ${item.section}, in your last ${deals(item.deals)}`, action: 'Move back'};
  return {label: 'AI questions', text: 'The AI avoids the kinds of question you keep removing', note: `You removed AI questions in ${deals(item.deals)}`, action: 'Reset'};
}
