#!/usr/bin/env python3
"""ساخت حساب جداگانهٔ محلی تولیدکننده، با مجوز صریح کاربر؛ بدون تغییر حساب موجود."""
import json
import os
from pathlib import Path
import secrets
import subprocess
import urllib.request
import uuid

BASE = Path(__file__).resolve().parent
RUNTIME = BASE / '.runtime'
RUNTIME.mkdir(mode=0o700, exist_ok=True)
PATH = RUNTIME / 'publisher.json'

def inspect(name):
    return json.loads(subprocess.run(['docker', 'inspect', name], capture_output=True, text=True, check=True).stdout)[0]

def call(origin, path, body, extra=None):
    request = urllib.request.Request(origin + path, data=json.dumps(body).encode(),
        headers={'Content-Type': 'application/json', **(extra or {})}, method='POST')
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.loads(response.read() or '{}')

if PATH.exists():
    publisher = json.loads(PATH.read_text())
else:
    publisher = {'email': 'scan-qa-' + secrets.token_hex(4) + '@shenok.local',
                 'password': 'Qa1!' + secrets.token_urlsafe(30),
                 'username': 'scan_qa_' + secrets.token_hex(4)}
    descriptor = os.open(PATH, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(descriptor, 'w') as file:
        json.dump(publisher, file)

if not publisher.get('userId'):
    registered = call('http://127.0.0.1:5080', '/register', {
        **publisher, 'displayName': 'تولیدکنندهٔ آزمون محلی شنوک',
        'phoneNumber': None, 'avatarUrl': None, 'bio': 'حساب مستقل مخصوص آزمون محلی انتشار و اسکن.'})
    publisher['userId'] = str(uuid.UUID(registered['userId']))
    PATH.write_text(json.dumps(publisher))

# محیط توسعه فرستندهٔ ایمیل حافظه‌ای دارد. فقط حسابی که همین ابزار ثبت کرده تأیید می‌شود.
account_id = str(uuid.UUID(publisher['userId']))
database = inspect('postgres-sypjbxjm')
env = dict(line.split('=', 1) for line in database['Config']['Env'] if '=' in line)
email = publisher['email'].replace("'", "''")
username = publisher['username'].replace("'", "''")
sql = f'''UPDATE users SET "VerificationStatus" = 'Verified'
WHERE "Id" = '{account_id}'::uuid AND email = '{email}' AND username = '{username}'
RETURNING "Id";'''
result = subprocess.run(['docker', 'exec', '-i', '-e', 'PGPASSWORD=' + env['POSTGRES_PASSWORD'],
    'shenok-resume-postgres', 'psql', '-h', '127.0.0.1',
    '-U', env['POSTGRES_USER'], '-d', 'identity', '-At', '-v', 'ON_ERROR_STOP=1'],
    input=sql, text=True, capture_output=True)
if result.returncode:
    raise RuntimeError('تأیید حساب محلی در PostgreSQL ناموفق بود.')
assert account_id in result.stdout, 'حساب جداگانه پیدا نشد؛ تغییری در حساب دیگری داده نشد.'
content = dict(line.split('=', 1) for line in inspect('content-api-twduaznr')['Config']['Env'] if '=' in line)
roles = call('http://127.0.0.1:5203', '/internal/users/' + account_id + '/roles',
             {'role': 'ContentCreator'}, {'X-Internal-Key': content['InternalAuth__ApiKey']})
assert set(roles['roles']) == {'Listener', 'ContentCreator'}
session = call('http://127.0.0.1:5080', '/login', {'email': publisher['email'], 'password': publisher['password']})
call('http://127.0.0.1:5080', '/logout', {'refreshToken': session['refreshToken']},
     {'Authorization': 'Bearer ' + session['accessToken']})
print('حساب مستقل محلی ساخته و ورود آن تأیید شد؛ نقش‌ها: Listener, ContentCreator؛ رمز فقط در مسیر نادیده‌گرفته‌شدهٔ .runtime نگهداری می‌شود.')
