const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

// از FFmpeg موجود در کانتینر Content استفاده می‌شود؛ هیچ رسانه‌ای دانلود نمی‌شود.
const audioDir = path.join(__dirname, 'audio');
const manifest = JSON.parse(fs.readFileSync(path.join(audioDir, 'manifest.json'), 'utf8'));
const container = process.env.SHENOK_CONTENT_CONTAINER || execFileSync('docker', ['ps', '--format', '{{.Names}}'], { encoding: 'utf8' }).split('\n').find(name => name.startsWith('content-api-'));
if (!container) throw new Error('کانتینر فعال سرویس محتوا پیدا نشد.');

for (const clip of manifest.clips) {
  const source = path.join(audioDir, clip.file);
  const target = path.join(audioDir, clip.mp3File);
  const mp3 = execFileSync('docker', ['exec', '-i', container, 'ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-map_metadata', '-1', '-ac', '1', '-ar', '22050', '-codec:a', 'libmp3lame', '-b:a', '64k', '-f', 'mp3', 'pipe:1'], { input: fs.readFileSync(source), maxBuffer: 8 * 1024 * 1024 });
  execFileSync('docker', ['exec', '-i', container, 'ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-f', 'null', '-'], { input: mp3, maxBuffer: 1024 * 1024 });
  fs.writeFileSync(target, mp3);
  console.log(`${clip.mp3File}: ${mp3.length} بایت؛ رمزگشایی موفق`);
}
