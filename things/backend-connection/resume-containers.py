#!/usr/bin/env python3
"""راه‌اندازی سرویس‌ها با volume موجود؛ کانتینرهای اصلی حذف یا اجرا نمی‌شوند."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile

BASE = Path(__file__).resolve().parent
NETWORK = 'shenok-resume'
SOURCES = [
    ('postgres-sypjbxjm', 'shenok-resume-postgres', ['postgres', 'postgres.dev.internal'], {5432: 55432}),
    ('rabbitmq-gudkrmxw', 'shenok-resume-rabbitmq', ['rabbitmq', 'rabbitmq.dev.internal'], {5672: 55672}),
    ('storage-zgucchtu', 'shenok-resume-storage', ['storage', 'storage.dev.internal'], {10000: 51000, 10001: 51001, 10002: 51002}),
    ('content-api-twduaznr', 'shenok-resume-content', ['content-api', 'content-api.dev.internal'], {8080: 5117}),
]

def docker(*args, allow_missing=False):
    result = subprocess.run(['docker', *args], capture_output=True, text=True)
    if result.returncode and not allow_missing:
        raise RuntimeError('فرمان Docker ناموفق بود: ' + ' '.join(args[:2]))
    return result

def inspect(name):
    result = docker('inspect', name, allow_missing=True)
    return json.loads(result.stdout)[0] if result.returncode == 0 else None

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['start', 'stop', 'status'])
    args = parser.parse_args()
    if args.action == 'status':
        for source, name, _, _ in SOURCES:
            original, companion = inspect(source), inspect(name)
            print(name, 'running' if companion and companion['State']['Running'] else 'stopped',
                  'original_running=' + str(bool(original and original['State']['Running'])))
        return
    if args.action == 'stop':
        for _, name, _, _ in reversed(SOURCES):
            item = inspect(name)
            if item and item['State']['Running']:
                docker('stop', name)
                print(name, 'stopped')
        return
    originals = [(inspect(source), source, name, aliases, ports) for source, name, aliases, ports in SOURCES]
    for original, source, *_ in originals:
        if not original:
            raise RuntimeError('کانتینر اصلی پیدا نشد: ' + source)
        if original['State']['Running']:
            raise RuntimeError('برای جلوگیری از دو نویسنده، کانتینر اصلی باید متوقف بماند: ' + source)
    if docker('network', 'inspect', NETWORK, allow_missing=True).returncode:
        docker('network', 'create', '--internal', NETWORK)
    runtime = BASE / '.runtime'; runtime.mkdir(exist_ok=True, mode=0o700)
    for original, source, name, aliases, ports in originals:
        companion = inspect(name)
        if companion is None:
            config = original['Config']
            environment = config.get('Env') or []
            if source.startswith('content-api'):
                environment = [line for line in environment if not line.startswith('Database__MigrateOnStartup=')]
                environment.append('Database__MigrateOnStartup=false')
            with tempfile.NamedTemporaryFile(mode='w', dir=runtime, delete=False) as envfile:
                os.chmod(envfile.name, 0o600)
                envfile.write(chr(10).join(environment) + chr(10))
            try:
                command = ['create', '--name', name, '--network', NETWORK, '--hostname', config['Hostname'], '--env-file', envfile.name]
                for alias in aliases:
                    command.extend(['--network-alias', alias])
                for private, public in ports.items():
                    command.extend(['--publish', '127.0.0.1:' + str(public) + ':' + str(private)])
                for mount in original['Mounts']:
                    if mount['Type'] != 'volume':
                        raise RuntimeError('نوع mount غیرمنتظره؛ بازبینی دستی لازم است.')
                    command.extend(['--mount', 'type=volume,source=' + mount['Name'] + ',target=' + mount['Destination']])
                entrypoint = config.get('Entrypoint') or []
                if entrypoint:
                    command.extend(['--entrypoint', entrypoint[0]])
                if config.get('WorkingDir'):
                    command.extend(['--workdir', config['WorkingDir']])
                if config.get('User'):
                    command.extend(['--user', config['User']])
                command.append(config['Image'])
                command.extend(entrypoint[1:])
                command.extend(config.get('Cmd') or [])
                docker(*command)
            finally:
                Path(envfile.name).unlink(missing_ok=True)
        if not inspect(name)['State']['Running']:
            docker('start', name)
        print(name, 'running; existing data volume preserved')

if __name__ == '__main__':
    main()
