#!/usr/bin/env python3
"""آزمون خواندنی API؛ با --prepare-scan کارت آزمون برای نخستین صدای موجود ثبت می‌شود."""
import argparse
import json
from pathlib import Path
import time
import struct
import zlib
import urllib.error
import urllib.request
import uuid

ROOT = Path(__file__).resolve().parent.parent.parent
BASE = ROOT / 'things/backend-connection'


def main():
 parser = argparse.ArgumentParser(); parser.add_argument('--prepare-scan', action='store_true'); parser.add_argument('--seed', action='store_true'); parser.add_argument('--publisher', action='store_true'); args = parser.parse_args()
 source = (ROOT / 'Shenok.Back/src/Services/Identity/Shenok.Back.IdentityService.Api/IdentityTestUserSeeder.cs').read_text()
 decoder = json.JSONDecoder()
 credentials = {'email': decoder.raw_decode(source.split('Email.Create(', 1)[1])[0], 'password': decoder.raw_decode(source.split('passwordHasher.Hash(', 1)[1])[0]}
 if args.publisher:
  publisher = json.loads((BASE / '.runtime/publisher.json').read_text())
  credentials = {key: publisher[key] for key in ['email', 'password']}
 checks = []
 token = None
 def call(path, method='GET', data=None, content_type='application/json'):
  body = json.dumps(data).encode() if data is not None and content_type == 'application/json' else data
  headers = {'Content-Type': content_type}
  if token: headers['Authorization'] = 'Bearer ' + token
  request = urllib.request.Request('http://127.0.0.1:5080' + path, data=body, headers=headers, method=method)
  try: response = urllib.request.urlopen(request, timeout=40)
  except urllib.error.HTTPError as error: response = error
  with response:
   raw = response.read(); result = json.loads(raw) if raw.startswith((b'{', b'[')) else raw.decode()
   checks.append({'method': method, 'path': path.split('?')[0], 'status': response.status})
   return response.status, result
 status, session = call('/login', 'POST', credentials)
 assert status == 200, 'login=' + str(status)
 token = session['accessToken']
 try:
  for path in ['/users/me', '/users/me/stats', '/users/me/badges', '/users/me/weekly-goal', '/library/following', '/favorites', '/playlists', '/downloads']:
   status, _ = call(path); assert status == 200, path + '=' + str(status)
  if args.seed:
   status, profile = call('/users/me')
   assert status == 200 and set(profile.get('roles', [])) & {'ContentCreator', 'Admin'}, 'حساب توسعه مجوز انتشار ندارد؛ هیچ تغییری داده نشد.'
   seed_path = BASE / 'seed-manifest.json'
   seed = json.loads(seed_path.read_text()) if seed_path.exists() else {}
   if not seed.get('pageId'):
    status, page = call('/pages','POST',{'title':'آزمون زندهٔ شنوک؛ گفتار فارسی','description':'این مجموعهٔ گفتاری مخصوص آزمون اتصال واقعی، پخش، لایک و اسکن شنوک ساخته شده است.','coverImageUrl':None}); assert status in (200, 201, 202, 204), str(status)
    seed['pageId'] = page['pageId']; seed_path.write_text(json.dumps(seed,ensure_ascii=False,indent=2))
   if not seed.get('voiceId'):
    boundary = '----shenok' + uuid.uuid4().hex
    audio = (ROOT / 'Shenok.Frontend/assets/demo/test-playback-start.mp3').read_bytes()
    payload = ('--'+boundary+'\r\nContent-Disposition: form-data; name="title"\r\n\r\nشروع شنیدن؛ گفتار آزمایشی فارسی\r\n--'+boundary+'\r\nContent-Disposition: form-data; name="file"; filename="playback-start.mp3"\r\nContent-Type: audio/mpeg\r\n\r\n').encode() + audio + ('\r\n--'+boundary+'--\r\n').encode()
    status, uploaded = call('/pages/'+seed['pageId']+'/voices','POST',payload,'multipart/form-data; boundary='+boundary); assert status in (200, 201, 202, 204), str(status)
    seed['voiceId'] = uploaded['voiceId']; seed_path.write_text(json.dumps(seed,ensure_ascii=False,indent=2))
   for attempt in range(90):
    status, detail = call('/pages/' + seed['pageId']); assert status == 200
    if any(voice['id']==seed['voiceId'] and voice.get('duration') for voice in detail['voices']): break
    time.sleep(2)
   else: raise RuntimeError('بسته‌بندی گفتار آزمایشی تمام نشد.')
   if not seed.get('published'):
    status, _ = call('/pages/'+seed['pageId']+'/publish','POST'); assert status in (200, 201, 202, 204), str(status)
    seed['published'] = True; seed_path.write_text(json.dumps(seed,ensure_ascii=False,indent=2))
  status, pages = call('/pages?limit=100'); assert status == 200
  print('real_pages=' + str(len(pages)))
  details = []
  for page in pages:
   status, detail = call('/pages/' + page['id'])
   if status == 200:
    details.append(detail)
    print('page', page['id'], 'voices=' + str(len(detail['voices'])), 'title=' + page['title'])
  if args.prepare_scan:
   selectable = [(detail, voice) for detail in details for voice in detail['voices'] if voice.get('duration')]
   assert selectable, 'هیچ صدای آماده برای اسکن موجود نیست.'
   detail, voice = selectable[0]
   manifest_path = BASE / 'scan-manifest.json'
   manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else None
   if not manifest:
    status, waveform = call('/waveforms', 'POST', {'targetType': 'Voice', 'targetId': voice['id']}); assert status in (200, 201, 202, 204), str(status)
    manifest = {'pageId': detail['page']['id'], 'voiceId': voice['id'], 'waveform': waveform}
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2))
   bars = manifest['waveform']['bars']
   scale = 10
   width, height = 107*scale, 40*scale
   pixels = bytearray([255]) * (width*height)
   def rect(x,y,w,h,color):
    line = bytes([0 if color == 'black' else 255]) * (w*scale)
    for row in range(y*scale, (y+h)*scale):
     start = row*width + x*scale; pixels[start:start+len(line)] = line
   rect(4,4,24,24,'black'); rect(7,7,18,18,'white'); rect(10,10,12,12,'black'); rect(20,22,2,2,'black')
   for index, level in enumerate(bars):
    bar_height = (level+1)*4; rect(32+index*3,36-bar_height,2,bar_height,'black')
   def chunk(kind, body):
    return struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind+body) & 0xffffffff)
   raw = b''.join(b'\x00' + pixels[row*width:(row+1)*width] for row in range(height))
   png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width,height,8,0,0,0,0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b'')
   card_path = BASE / 'scan-card.png'; card_path.write_bytes(png)
   boundary = '----shenok' + uuid.uuid4().hex
   scan_id = str(uuid.uuid4()); png = card_path.read_bytes()
   payload = ('--'+boundary+'\r\nContent-Disposition: form-data; name="scanId"\r\n\r\n'+scan_id+'\r\n--'+boundary+'\r\nContent-Disposition: form-data; name="image"; filename="scan-card.png"\r\nContent-Type: image/png\r\n\r\n').encode() + png + ('\r\n--'+boundary+'--\r\n').encode()
   for attempt in range(15):
    status, scan = call('/scans','POST',payload,'multipart/form-data; boundary='+boundary)
    if status == 200: break
    if status != 404: raise RuntimeError('scan status=' + str(status) + ' detail=' + str(scan.get('detail')))
    time.sleep(1)
   assert status == 200, 'scan=' + str(status)
   assert scan['voice']['id'] == manifest['voiceId']
   print('real_scan=200; matching voice; card=' + str(card_path))
  (BASE/'live-report.json').write_text(json.dumps({'passed':True,'requests':checks},ensure_ascii=False,indent=2))
 finally:
  call('/logout','POST',{'refreshToken':session['refreshToken']})

if __name__ == '__main__': main()
