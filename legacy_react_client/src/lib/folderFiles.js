// A deal folder's files as rows: the formats of one document (e.g. DP-0004_CIM_v2.pdf and .pptx) share a row with
// one download button each; the same file name saved twice stays two rows. Newest first.
export function groupVersions(files) {
  const newest = [...files].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const rows = [];
  for (const file of newest) {
    const dot = file.name.lastIndexOf('.');
    const name = dot > 0 ? file.name.slice(0, dot) : file.name;
    const ext = dot > 0 ? file.name.slice(dot + 1).toUpperCase() : 'FILE';
    const row = rows.find(r => r.name === name && !r.files.some(x => x.ext === ext));
    if (row) row.files.push({ext, file});
    else rows.push({name, createdAt: file.createdAt, uploadedBy: file.uploadedBy, files: [{ext, file}]});
  }
  for (const row of rows) row.files.sort((a, b) => a.ext.localeCompare(b.ext));
  return rows;
}

