#!/usr/bin/env python3
"""اجرای APIهای موجود بدون چاپ یا نوشتن کلیدها؛ Ctrl+C فقط همین فرایندها را متوقف می‌کند."""
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import time
from urllib.request import urlopen

BASE = Path(__file__).resolve().parent
ROOT = BASE.parent.parent
DOTNET = '/home/mos/.dotnet/dotnet'

def inspect(name):
    result = subprocess.run(['docker', 'inspect', name], capture_output=True, text=True, check=True)
    return json.loads(result.stdout)[0]

def environment(item):
    return dict(line.split('=', 1) for line in item['Config']['Env'] if '=' in line)

def container_host(name):
    return inspect(name)['NetworkSettings']['Networks']['shenok-resume']['IPAddress']

def connection(original, database):
    source = environment(original)
    return 'Host=' + container_host('shenok-resume-postgres') + ';Port=5432;Database=' + database + ';Username=' + source['POSTGRES_USER'] + ';Password=' + source['POSTGRES_PASSWORD']

def main():
    database = inspect('postgres-sypjbxjm')
    content = environment(inspect('content-api-twduaznr'))
    rabbit = environment(inspect('rabbitmq-gudkrmxw'))
    from urllib.parse import quote
    broker = 'amqp://' + quote(rabbit['RABBITMQ_DEFAULT_USER'], safe='') + ':' + quote(rabbit['RABBITMQ_DEFAULT_PASS'], safe='') + '@' + container_host('shenok-resume-rabbitmq') + ':5672'
    content_url = 'http://' + container_host('shenok-resume-content') + ':8080'
    settings = json.loads((ROOT / 'Shenok.Back/src/AppHost/Shenok.Back.AppHost/appsettings.Development.json').read_text())['Parameters']
    shared = {**os.environ, 'DOTNET_ROOT': '/home/mos/.dotnet', 'ASPNETCORE_ENVIRONMENT': 'Development',
              'DOTNET_ENVIRONMENT': 'Development', 'InternalAuth__ApiKey': content['InternalAuth__ApiKey'],
              'Jwt__SigningKey': settings['jwt-signing-key'], 'Playback__SigningKey': content['Playback__SigningKey'],
              'Database__MigrateOnStartup': 'false'}
    definitions = [
      ('identity', 'Services/Identity/Shenok.Back.IdentityService.Api', 5203, {'ConnectionStrings__identity': connection(database, 'identity')}),
      ('engagement', 'Services/Engagement/Shenok.Back.EngagementService.Api', 5217, {'ConnectionStrings__engagement': connection(database, 'engagement'), 'ContentCounters__BaseUrl': content_url}),
      ('recognition', 'Services/Recognition/Shenok.Back.RecognitionService.Api', 5300, {'ConnectionStrings__recognition': connection(database, 'recognition'), 'ConnectionStrings__rabbitmq': broker, 'Messaging__Enabled': 'true'}),
      ('gateway', 'Gateway/Shenok.Back.Gateway.Api', 5080, {'Gateway__IdentityBaseUrl': 'http://127.0.0.1:5203', 'Gateway__ContentBaseUrl': content_url, 'Gateway__EngagementBaseUrl': 'http://127.0.0.1:5217', 'Gateway__RecognitionBaseUrl': 'http://127.0.0.1:5300', 'Gateway__AllowFixtureDecoder': 'false', 'Playback__GatewayBaseUrl': 'http://127.0.0.1:5080'}),
    ]
    processes = []
    logs = []
    def terminate(*_):
        for process in reversed(processes):
            if process.poll() is None: process.terminate()
        for process in processes:
            try: process.wait(timeout=10)
            except subprocess.TimeoutExpired: process.kill()
        for log in logs: log.close()
    signal.signal(signal.SIGINT, lambda *_: sys.exit(0))
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))
    try:
      for name, path, port, additional in definitions:
        directory = ROOT / 'Shenok.Back/src' / path
        assembly = directory / 'bin/Debug/net10.0' / (directory.name + '.dll')
        if not assembly.exists(): raise RuntimeError('باینری موجود نیست: ' + name)
        log = (BASE / (name + '.log')).open('a'); logs.append(log)
        process = subprocess.Popen([DOTNET, str(assembly)], cwd=directory, env={**shared, **additional, 'ASPNETCORE_URLS': 'http://127.0.0.1:' + str(port)}, stdout=log, stderr=subprocess.STDOUT)
        processes.append(process)
        print(name, 'pid=' + str(process.pid), 'port=' + str(port), flush=True)
      deadline = time.monotonic() + 90
      pending = {item[0]: item[2] for item in definitions}
      while pending and time.monotonic() < deadline:
        for name, port in list(pending.items()):
          try:
            with urlopen('http://127.0.0.1:' + str(port) + '/health', timeout=2) as response:
              if response.status == 200:
                print(name, 'healthy', flush=True); del pending[name]
          except Exception: pass
        if any(p.poll() is not None for p in processes):
          raise RuntimeError('یک API متوقف شد؛ لاگ محلی را بررسی کنید.')
        if pending: time.sleep(2)
      if pending: raise RuntimeError('مهلت سلامت APIها تمام شد: ' + ', '.join(pending))
      print('Gateway ready: http://127.0.0.1:5080', flush=True)
      while all(p.poll() is None for p in processes): time.sleep(2)
    finally:
      terminate()

if __name__ == '__main__':
    main()
