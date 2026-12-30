// What the CIM page says while the AI writer works (backend/collateral/writer.py writer_state): the real step, the
// page it is writing, and the time since the run was queued against the client's 15-minute target. After the writing,
// rendering the version it saved is the last step. Returns null when there is nothing to show.
export const pagesText = numbers => `page${numbers.length === 1 ? '' : 's'} ${numbers.length < 2 ? numbers.join('') : `${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}`}`;

const STEPS = {correcting: 'Correcting the pages with findings', outline: 'Planning the pages', storyline: 'Planning the investment story', saving: 'Building the PowerPoint'};

export function writerStatus(writer, {rendering = false, version = null} = {}, now = Date.now()) {
  const active = ['queued', 'running'].includes(writer?.state);
  const renderingIt = writer?.state === 'done' && rendering && writer.version != null && writer.version === version;
  if (!active && !renderingIt) return null;
  let step = 'Waiting to start';
  if (renderingIt) step = 'Rendering the slides';
  else if (writer.step === 'writing' && writer.total) {
    step = `Writing page ${Math.min(writer.done + 1, writer.total)} of ${writer.total}${writer.page ? ` (${writer.page})` : ''}`;
  } else if (STEPS[writer.step]) step = STEPS[writer.step];
  const target = writer.targetMinutes || 15;
  const minutes = writer.startedAt ? Math.max(0, Math.floor((now - Date.parse(writer.startedAt)) / 60000)) : 0;
  const since = minutes < 1 ? 'started less than a minute ago' : `started ${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const late = minutes >= target;
  const note = late ? `Taking longer than the ${target}-minute target (${since}).`
    : `${since[0].toUpperCase()}${since.slice(1)} · target: ready within ${target} minutes.`;
  return {step, late, note};
}
