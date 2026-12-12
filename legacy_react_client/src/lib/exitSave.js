// The interview editor's last save as the tab closes (A6). A closing tab can still send one small request (fetch with
// keepalive); browsers cap those at 64 KB in total, so a larger save is not sent and the leave prompt covers it.
export const EXIT_LIMIT = 60000; // bytes, under the 64 KB keepalive cap

export function exitBody(body) {
  if (!body?.questions?.length) return null;
  const text = JSON.stringify(body);
  return new TextEncoder().encode(text).length <= EXIT_LIMIT ? text : null;
}
