export async function saveWaveform(id: string, base64: string) {
  const link = document.createElement('a');
  link.download = 'shenok-' + id + '.png';
  link.href = 'data:image/png;base64,' + base64;
  document.body.appendChild(link);
  try { link.click(); } finally { link.remove(); }
}
