#!/usr/bin/env python3
"""اعمال migration افزایشیِ بررسی‌شده روی Engagement محلی؛ بدون حذف داده."""
import json
from pathlib import Path
import subprocess

base = Path(__file__).resolve().parent
sql = (base / 'voice-likes-migration.sql').read_text(encoding='utf-8-sig')
assert 'CREATE TABLE voice_likes' in sql and not any(word in sql.upper() for word in ['DROP ', 'DELETE ', 'TRUNCATE '])
item = json.loads(subprocess.run(['docker', 'inspect', 'postgres-sypjbxjm'], capture_output=True, text=True, check=True).stdout)[0]
env = dict(line.split('=', 1) for line in item['Config']['Env'] if '=' in line)
result = subprocess.run(['docker', 'exec', '-i', '-e', 'PGPASSWORD=' + env['POSTGRES_PASSWORD'],
    'shenok-resume-postgres', 'psql', '-h', '127.0.0.1', '-U', env['POSTGRES_USER'],
    '-d', 'engagement', '-v', 'ON_ERROR_STOP=1'], input=sql, text=True, capture_output=True)
if result.returncode:
    raise RuntimeError('اعمال migration ناموفق بود؛ کلیدها چاپ نمی‌شوند.')
print('جدول voice_likes و سابقهٔ migration در یک transaction افزوده شدند؛ داده‌های قبلی حفظ شدند.')
