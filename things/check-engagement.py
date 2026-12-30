"""بررسی API عمومی با حساب توسعه، بدون نمایش رمز و توکن."""
import json
from pathlib import Path
import sys
import urllib.error
import urllib.request
import uuid

root = Path(__file__).resolve().parent.parent
source = (root / 'Shenok.Back/src/Services/Identity/Shenok.Back.IdentityService.Api/IdentityTestUserSeeder.cs').read_text()
decoder = json.JSONDecoder()
email = decoder.raw_decode(source.split('Email.Create(', 1)[1])[0]
password = decoder.raw_decode(source.split('passwordHasher.Hash(', 1)[1])[0]
checks = []

def call(path, method='GET', body=None, token=None):
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    data = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request('http://127.0.0.1:5080' + path, data=data, headers=headers, method=method)
    try:
        response = urllib.request.urlopen(request, timeout=20)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        raw = response.read().decode()
        checks.append({'method': method, 'path': path, 'status': response.status})
        return response.status, json.loads(raw) if raw.startswith(('{', '[')) else raw

status, session = call('/login', 'POST', {'email': email, 'password': password})
assert status == 200, status
try:
    for path in ['/library/following', '/favorites', '/playlists', '/downloads']:
        status, result = call(path, token=session['accessToken'])
        print(path, status, json.dumps(result, ensure_ascii=False))
        assert status == 200, (path, status)
    if '--crud' in sys.argv:
        token = session['accessToken']
        voices = [str(uuid.uuid4()), str(uuid.uuid4())]
        name = 'آزمون مستقل فهرست ' + str(uuid.uuid4())[:8]
        status, result = call('/playlists', 'POST', {'name': name, 'voiceIds': voices}, token)
        assert status == 200, status
        playlist_id = result['playlistId']
        assert str(uuid.UUID(playlist_id)) == playlist_id
        path = '/playlists/' + playlist_id
        try:
            status, result = call(path, token=token)
            assert status == 200 and result['playlist']['voiceIds'] == voices
            status, _ = call(path, 'PUT', {'name': name + ' ویرایش'}, token)
            assert status == 200, status
            status, _ = call(path + '/voices', 'PUT', {'voiceIds': list(reversed(voices))}, token)
            assert status == 200, status
            status, result = call(path, token=token)
            assert status == 200 and result['playlist']['name'] == name + ' ویرایش'
            assert result['playlist']['voiceIds'] == list(reversed(voices))
            print('ساخت، دریافت، تغییر نام و ترتیب قسمت‌ها: موفق')
        finally:
            status, _ = call(path, 'DELETE', token=token)
            assert status == 200, status
        status, result = call(path, token=token)
        assert status == 404 and result['detail'] == 'فهرست شنیدنی پیدا نشد.'
        status, result = call('/playlists', token=token)
        assert status == 200 and all(item['id'] != playlist_id for item in result['items'])
        print('حذف فقط فهرست ساخته‌شدهٔ این آزمون: موفق')
    status, result = call('/playlists/' + str(uuid.uuid4()), token=session['accessToken'])
    assert status == 404 and result['detail'] == 'فهرست شنیدنی پیدا نشد.'
    status, result = call('/playlists/cdea6708-6815-4e6a-be29-dfd7f2e877c9', token=session['accessToken'])
    assert status == 404 and result['detail'] == 'فهرست شنیدنی پیدا نشد.'
    print('شناسهٔ ناموجود و فهرست حذف‌شدهٔ آزمون مرورگر: ۴۰۴ صحیح')
finally:
    call('/logout', 'POST', {'refreshToken': session['refreshToken']}, session['accessToken'])

(root / 'things/engagement-live-report.json').write_text(
    json.dumps({'passed': True, 'requests': checks}, ensure_ascii=False, indent=2) + '\n')
