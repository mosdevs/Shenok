#!/usr/bin/env python3
"""آزمون واقعی تعاملات روی محتوای گفتاری آزمون؛ تغییرات برگشت‌پذیر بازگردانده می‌شوند."""
import argparse
import json
from pathlib import Path
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / 'things/backend-connection'


class Smoke:
    def __init__(self, origin):
        self.origin = origin.rstrip('/')
        parsed = urllib.parse.urlsplit(self.origin)
        if parsed.scheme != 'http' or parsed.hostname not in ('127.0.0.1', 'localhost'):
            raise ValueError('این آزمون فقط برای Gateway محلی مجاز است.')
        self.requests = []
        self.checks = []
        self.cleanup = []

    def call(self, path, method='GET', data=None, token=None, content_type='application/json', binary=False):
        url = urllib.parse.urljoin(self.origin + '/', path)
        target = urllib.parse.urlsplit(url)
        allowed = urllib.parse.urlsplit(self.origin)
        if target.scheme != allowed.scheme or target.hostname not in ('127.0.0.1', 'localhost') or target.port != allowed.port:
            raise ValueError('نشانی رسانه خارج از Gateway محلی است.')
        body = json.dumps(data).encode() if data is not None and content_type == 'application/json' else data
        headers = {'Content-Type': content_type}
        if token:
            headers['Authorization'] = 'Bearer ' + token
        request = urllib.request.Request(url, data=body, method=method, headers=headers)
        try:
            response = urllib.request.urlopen(request, timeout=40)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            raw = response.read(4 * 1024 * 1024 + 1)
            if len(raw) > 4 * 1024 * 1024:
                raise RuntimeError('پاسخ از حد آزمون بزرگ‌تر است.')
            self.requests.append({'method': method, 'path': target.path, 'status': response.status, 'bytes': len(raw)})
            if binary:
                return response.status, raw
            try:
                value = json.loads(raw) if raw else None
            except (UnicodeDecodeError, json.JSONDecodeError):
                value = raw.decode('utf-8', errors='replace')
            return response.status, value

    def expect(self, path, method='GET', data=None, token=None, expected=(200,), **kwargs):
        status, body = self.call(path, method, data, token, **kwargs)
        if status not in expected:
            detail = body.get('detail', '') if isinstance(body, dict) else ''
            raise RuntimeError(f'{method} {urllib.parse.urlsplit(path).path}: {status}; {detail}')
        return body

    def check(self, name, value=True):
        if not value:
            raise AssertionError(name)
        self.checks.append(name)

    def login(self, credentials):
        session = self.expect('/login', 'POST', {key: credentials[key] for key in ('email', 'password')})
        return {'token': session['accessToken'], 'refresh': session['refreshToken']}

    def logout(self, session):
        if session:
            self.expect('/logout', 'POST', {'refreshToken': session['refresh']}, session['token'], expected=(200, 204))

    def liked(self, session, voice):
        body = self.expect('/voice-likes?voiceIds=' + voice, token=session['token'])
        return any(item['voiceId'] == voice for item in body['items'])

    def set_like(self, session, voice, liked):
        self.expect('/voices/' + voice + '/like', 'POST' if liked else 'DELETE', token=session['token'], expected=(204,))

    def detail(self, session, page):
        return self.expect('/pages/' + page, token=session['token'])

    def wait_follow(self, session, page, following, count):
        for attempt in range(31):
            detail = self.detail(session, page)
            if detail['isFollowing'] == following and detail['page']['subscriberCount'] == count:
                return detail
            if attempt < 30:
                time.sleep(0.5)
        raise AssertionError('وضعیت دنبال‌کردن یا شمار مشترکان با تغییر واقعی هماهنگ نشد.')

    def set_follow(self, session, page, following):
        self.expect('/pages/' + page + '/follow', 'POST' if following else 'DELETE', token=session['token'], expected=(200, 204))

    def scan(self, session, manifest):
        scan_id = str(uuid.uuid4())
        boundary = '----shenok-' + uuid.uuid4().hex
        payload = (
            '--' + boundary + '\r\nContent-Disposition: form-data; name="scanId"\r\n\r\n' + scan_id
            + '\r\n--' + boundary + '\r\nContent-Disposition: form-data; name="image"; filename="scan-card.png"'
            + '\r\nContent-Type: image/png\r\n\r\n'
        ).encode() + (BASE / 'scan-card.png').read_bytes() + ('\r\n--' + boundary + '--\r\n').encode()
        status, result = self.call('/scans', 'POST', payload, session['token'], 'multipart/form-data; boundary=' + boundary)
        self.check('اسکن واقعی کارت به قسمت آزمایشی می‌رسد', status == 200 and result.get('voice', {}).get('id') == manifest['voiceId'])


def listener_credentials():
    source = (ROOT / 'Shenok.Back/src/Services/Identity/Shenok.Back.IdentityService.Api/IdentityTestUserSeeder.cs').read_text()
    decoder = json.JSONDecoder()
    return {
        'email': decoder.raw_decode(source.split('Email.Create(', 1)[1])[0],
        'password': decoder.raw_decode(source.split('passwordHasher.Hash(', 1)[1])[0],
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--origin', default='http://127.0.0.1:5080')
    args = parser.parse_args()
    smoke = Smoke(args.origin)
    seed = json.loads((BASE / 'seed-manifest.json').read_text())
    manifest = json.loads((BASE / 'scan-manifest.json').read_text())
    assert seed['published'] and seed['voiceId'] == manifest['voiceId'] and seed['pageId'] == manifest['pageId']
    voice, page = seed['voiceId'], seed['pageId']
    for identifier in (voice, page):
        uuid.UUID(identifier)
    publisher_credentials = json.loads((BASE / '.runtime/publisher.json').read_text())
    listener = publisher = None
    initial_like = initial_publisher_like = initial_follow = initial_count = None
    playlist = None
    failure = None
    try:
        listener = smoke.login(listener_credentials())
        publisher = smoke.login(publisher_credentials)
        listener_profile = smoke.expect('/users/me', token=listener['token'])
        publisher_profile = smoke.expect('/users/me', token=publisher['token'])
        smoke.check('دو حساب آزمون مستقل‌اند', listener_profile['userId'] != publisher_profile['userId'])
        smoke.check('حساب ناشر فقط نقش انتشار لازم را دارد', 'ContentCreator' in publisher_profile['roles'] and 'Admin' not in publisher_profile['roles'])
        before_scan = smoke.detail(publisher, page)
        smoke.scan(listener, manifest)
        detail = smoke.detail(listener, page)
        initial_follow, initial_count = detail['isFollowing'], detail['page']['subscriberCount']
        smoke.check('عنوان و قسمت از کاتالوگ واقعی بازمی‌گردند', any(item['id'] == voice for item in detail['voices']))
        smoke.check('اسکن شمار مشترکان را خودکار تغییر نمی‌دهد', initial_count == before_scan['page']['subscriberCount'])
        if initial_follow:
            smoke.set_follow(listener, page, False)
            smoke.wait_follow(listener, page, False, initial_count - 1)
        base_count = initial_count - int(initial_follow)
        smoke.set_follow(listener, page, True)
        smoke.set_follow(listener, page, True)
        smoke.wait_follow(listener, page, True, base_count + 1)
        smoke.check('دنبال‌کردن تکراری فقط یک مشترک می‌افزاید')
        smoke.set_follow(listener, page, False)
        smoke.set_follow(listener, page, False)
        smoke.wait_follow(listener, page, False, base_count)
        smoke.check('لغو دنبال‌کردن تکراری شمار مشترکان را درست نگه می‌دارد')

        initial_like = smoke.liked(listener, voice)
        initial_publisher_like = smoke.liked(publisher, voice)
        smoke.set_like(listener, voice, False)
        smoke.check('حذف پسند بی‌اثر روی حساب دیگر است', smoke.liked(publisher, voice) == initial_publisher_like)
        smoke.set_like(listener, voice, True)
        smoke.set_like(listener, voice, True)
        smoke.check('ثبت پسند تکراری در سرور ماندگار است', smoke.liked(listener, voice))
        smoke.logout(listener)
        listener = None
        listener = smoke.login(listener_credentials())
        smoke.check('پسند پس از ورود دوباره باقی می‌ماند', smoke.liked(listener, voice))
        smoke.check('پسند دو حساب از یکدیگر جداست', smoke.liked(publisher, voice) == initial_publisher_like)
        smoke.set_like(listener, voice, False)
        smoke.set_like(listener, voice, False)
        smoke.check('حذف تکراری پسند موفق است', not smoke.liked(listener, voice))

        playlists_before = smoke.expect('/playlists?limit=100', token=listener['token'])['items']
        original_ids = {item['id'] for item in playlists_before}
        created = smoke.expect('/playlists', 'POST', {'name': 'آزمون موقت اتصال؛ ' + uuid.uuid4().hex[:8], 'voiceIds': []}, listener['token'])
        playlist = created['playlistId']
        smoke.check('فهرست آزمون تازه و جداست', playlist not in original_ids)
        smoke.expect('/playlists/' + playlist + '/voices', 'PUT', {'voiceIds': [voice]}, listener['token'], expected=(200, 204))
        stored = smoke.expect('/playlists/' + playlist, token=listener['token'])['playlist']
        smoke.check('قسمت در فهرست واقعی ذخیره می‌شود', stored['voiceIds'] == [voice])
        status, _ = smoke.call('/playlists/' + playlist, token=publisher['token'])
        smoke.check('فهرست خصوصی برای حساب دیگر قابل خواندن نیست', status == 404)
        smoke.expect('/playlists/' + playlist + '/voices', 'PUT', {'voiceIds': []}, listener['token'], expected=(200, 204))
        smoke.check('حذف قسمت از فهرست ماندگار است', smoke.expect('/playlists/' + playlist, token=listener['token'])['playlist']['voiceIds'] == [])
        smoke.expect('/playlists/' + playlist, 'DELETE', token=listener['token'], expected=(200, 204))
        status, _ = smoke.call('/playlists/' + playlist, token=listener['token'])
        smoke.check('فهرست موقت پس از حذف برنمی‌گردد', status == 404)
        playlist = None
        remaining = smoke.expect('/playlists?limit=100', token=listener['token'])['items']
        smoke.check('فهرست‌های قبلی حفظ شده‌اند', original_ids == {item['id'] for item in remaining})

        playback = smoke.expect('/voices/' + voice + '/playback', 'POST', token=listener['token'])
        playlist_url = urllib.parse.urljoin(smoke.origin + '/', playback['audioUrl'])
        signed_playlist = smoke.expect(playlist_url, token=listener['token'])
        smoke.check('فهرست پخش امضاشده پاسخ واقعی دارد', isinstance(signed_playlist, str) and signed_playlist.startswith('#EXTM3U'))
        media_lines = [line.strip() for line in signed_playlist.splitlines() if line.strip() and not line.startswith('#')]
        smoke.check('فهرست پخش دارای قطعهٔ صوتی است', bool(media_lines))
        segment_url = urllib.parse.urljoin(playlist_url, media_lines[0])
        segment = smoke.expect(segment_url, token=listener['token'], binary=True, expected=(200, 206))
        smoke.check('دادهٔ اولین قطعهٔ گفتاری دریافت می‌شود', isinstance(segment, bytes) and len(segment) > 0)
    except Exception as error:
        failure = str(error)
    finally:
        def restore(label, operation):
            nonlocal failure
            try:
                operation()
                smoke.cleanup.append({'check': label, 'passed': True})
            except Exception as error:
                smoke.cleanup.append({'check': label, 'passed': False, 'error': str(error)})
                failure = failure or 'بازگردانی کامل نشد: ' + label

        if listener:
            if playlist:
                restore('حذف فقط فهرست موقت ساخته‌شده', lambda: smoke.expect('/playlists/' + playlist, 'DELETE', token=listener['token'], expected=(200, 204, 404)))
            if initial_like is not None:
                def restore_like():
                    smoke.set_like(listener, voice, initial_like)
                    assert smoke.liked(listener, voice) == initial_like
                restore('بازگردانی پسند اولیهٔ شنونده', restore_like)
            if initial_follow is not None:
                def restore_follow():
                    smoke.set_follow(listener, page, initial_follow)
                    smoke.wait_follow(listener, page, initial_follow, initial_count)
                restore('بازگردانی دنبال‌کردن و شمار مشترکان', restore_follow)
        if publisher and initial_publisher_like is not None:
            restore('حفظ پسند حساب ناشر', lambda: smoke.check('پسند ناشر در پایان تغییر نکرده', smoke.liked(publisher, voice) == initial_publisher_like))
        for label, session in [('خروج شنونده', listener), ('خروج ناشر', publisher)]:
            if session:
                restore(label, lambda session=session: smoke.logout(session))
        report = {'passed': failure is None, 'failure': failure, 'checks': smoke.checks, 'cleanup': smoke.cleanup, 'requests': smoke.requests}
        report_path = BASE / 'engagement-live-report.json'
        report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2))
        print(json.dumps({'passed': failure is None, 'checks': len(smoke.checks), 'requests': len(smoke.requests), 'report': str(report_path), 'failure': failure}, ensure_ascii=False))
    if failure:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
