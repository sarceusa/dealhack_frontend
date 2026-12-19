// Voice notes (PORT-09): the audio format to record in and the file name to upload it under.
const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/ogg', 'audio/mp4'];

export const pickAudioType = isSupported => TYPES.find(t => isSupported(t)) || '';

export function audioFileName(mime) {
  const type = (mime || '').split(';')[0];
  return 'voice-note.' + ({'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav'}[type] || 'webm');
}

export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
