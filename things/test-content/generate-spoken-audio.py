#!/usr/bin/env python3
"""ساخت گفتار فارسی اصیل برای آزمون شنوک؛ بدون موسیقی یا صدای خارجی."""
from pathlib import Path
import json
import os
import subprocess
import wave

ROOT = Path(__file__).resolve().parent
AUDIO = ROOT / 'audio'
ESPEAK_ROOT = ROOT / 'tools' / 'espeak'
ESPEAK = ESPEAK_ROOT / 'usr/bin/espeak-ng'
ESPEAK_LIB = ESPEAK_ROOT / 'usr/lib/x86_64-linux-gnu'

CLIPS = [
    {
        'filename': 'playback-start',
        'title': 'صدای آزمایشی یک؛ شروع پخش',
        'targetSeconds': 24,
        'transcript': 'سلام. به آزمایش صدای شنوک خوش آمدید. این ویس فقط برای بررسی پخش ساخته شده است. یک، دو، سه، چهار، پنج. اکنون باید صدای گوینده و حرکت زمان پخش را همزمان مشاهده کنید. صدای دستگاه را کم و زیاد کنید. اگر صدا واضح است، دکمه مکث را بزنید و سپس دوباره پخش کنید. این نخستین فایل آزمایشی بود. پایان آزمایش شروع پخش.',
    },
    {
        'filename': 'playback-pause',
        'title': 'صدای آزمایشی دو؛ مکث و ادامه',
        'targetSeconds': 28,
        'transcript': 'این ویس برای آزمون مکث و ادامه پخش است. به ترتیب عددها توجه کنید. یک، دو، سه، چهار، پنج. حالا پخش را متوقف کنید. پس از چند لحظه دوباره دکمه پخش را بزنید. صدا باید از همان جای قبلی ادامه پیدا کند. شش، هفت، هشت، نه، ده. یک بار دیگر مکث و ادامه را امتحان کنید. شماره بعدی یازده است. دوازده، سیزده، چهارده، پانزده. آزمایش مکث و ادامه تمام شد.',
    },
    {
        'filename': 'playback-seek',
        'title': 'صدای آزمایشی سه؛ رفتن به جلو و عقب',
        'targetSeconds': 36,
        'transcript': 'آزمایش جابه جایی در صدا آغاز شد. این بخش، ابتدای فایل است. با دکمه رفتن به جلو، پانزده ثانیه جلو بروید و به تغییر زمان توجه کنید. یک، دو، سه، چهار، پنج، شش، هفت، هشت، نه، ده. اکنون در بخش میانی فایل هستیم. با دکمه برگشت، پانزده ثانیه عقب بروید. صدا باید به بخش قبلی برگردد. این جمله نشانه بخش پایانی است. نزدیک انتهای فایل، دوباره رفتن به جلو را امتحان کنید. زمان پخش نباید از طول فایل بیشتر شود. پایان آزمایش جابه جایی.',
    },
    {
        'filename': 'playback-speed',
        'title': 'صدای آزمایشی چهار؛ تغییر سرعت',
        'targetSeconds': 32,
        'transcript': 'این صدای آزمایشی برای بررسی سرعت پخش است. در سرعت عادی، کلمات را با ریتم معمول می شنوید. یک، دو، سه، چهار، پنج. حالا سرعت را یک مرحله بیشتر کنید. جمله ها باید سریع تر شنیده شوند. شش، هفت، هشت، نه، ده. یک مرحله دیگر سرعت را تغییر دهید و به زمان باقی مانده توجه کنید. سپس به سرعت عادی برگردید. گوینده همچنان همین متن را ادامه می دهد. یازده، دوازده، سیزده، چهارده، پانزده. آزمون تغییر سرعت به پایان رسید.',
    },
    {
        'filename': 'playback-replay',
        'title': 'صدای آزمایشی پنج؛ پایان و پخش دوباره',
        'targetSeconds': 22,
        'transcript': 'به آزمایش پایان پخش رسیدید. این فایل کوتاه است. اجازه دهید صدا تا پایان ادامه پیدا کند. یک، دو، سه، چهار، پنج. پس از آخرین جمله، زمان باید در انتهای فایل بماند. دوباره دکمه پخش را بزنید. باید جمله اول همین ویس را از ابتدا بشنوید. شش، هفت، هشت، نه، ده. این آخرین جمله فایل است. پایان.',
    },
    {
        'filename': 'playback-long',
        'title': 'صدای آزمایشی شش؛ ادامه شنیدن',
        'targetSeconds': 44,
        'transcript': 'این طولانی ترین صدای مجموعه آزمایشی شنوک است و برای بررسی ادامه شنیدن ساخته شده است. در ابتدای فایل هستیم. یک، دو، سه، چهار، پنج، شش، هفت، هشت، نه، ده. بگذارید صدا کمی جلو برود. زمان و نوار پیشرفت باید با هم حرکت کنند. در بخش میانی می توانید مکث کنید، از پلیر خارج شوید و دوباره همین قسمت را باز کنید. اگر ثبت پیشرفت فعال باشد، پخش باید از جای ذخیره شده ادامه پیدا کند. یازده، دوازده، سیزده، چهارده، پانزده. اکنون به بخش پایانی رسیده ایم. جابه جایی به عقب، تغییر سرعت و ادامه پخش را هم امتحان کنید. این فایل فقط گفتار آزمایشی است و موسیقی ندارد. پایان مجموعه صدای آزمایشی شنوک.',
    },
]

def duration(filename):
    with wave.open(str(filename), 'rb') as audio:
        return audio.getnframes() / audio.getframerate()

def main():
    AUDIO.mkdir(parents=True, exist_ok=True)
    environment = dict(os.environ, LD_LIBRARY_PATH=str(ESPEAK_LIB))
    records = []
    for clip in CLIPS:
        output = AUDIO / (clip['filename'] + '.wav')
        transcript = AUDIO / (clip['filename'] + '.txt')
        transcript.write_text(clip['transcript'] + '\n', encoding='utf-8')
        speed = 145
        for attempt in range(3):
            subprocess.run([str(ESPEAK), '--path=' + str(ESPEAK_LIB), '-v', 'fa', '-s', str(speed), '-p', '46', '-a', '120', '-f', str(transcript), '-w', str(output)], env=environment, check=True)
            length = duration(output)
            if abs(length - clip['targetSeconds']) <= 1.5:
                break
            speed = min(210, max(85, round(speed * length / clip['targetSeconds'])))
        records.append({**clip, 'file': output.name, 'mp3File': clip['filename'] + '.mp3', 'durationSeconds': round(length, 3), 'voice': 'fa', 'wordsPerMinute': speed})
        print(output.name, round(length, 3), 'seconds')
    manifest = {
        'توضیح': 'شش گفتار فارسی اصیل برای آزمون واقعی پخش، مکث، جابه جایی، سرعت، تکرار و ادامه شنیدن شنوک. بدون موسیقی، نمونه برداری یا فایل دارای حق نشر دیگران.',
        'روش_تولید': 'تبدیل متن فارسی تالیفی به صدا با eSpeak NG نسخه 1.52.0؛ صدای مصنوعی fa، تک کانال، PCM شانزده بیتی، نرخ نمونه 22050 هرتز. فایل MP3 با FFmpeg کانتینر موجود پروژه از همین WAVها ساخته می شود.',
        'منبع_ابزار': 'بسته های رسمی Ubuntu resolute؛ فقط استخراج در things/test-content/tools/espeak، بدون نصب سراسری.',
        'حقوق_متن': 'متن ها برای همین پروژه تالیف شده اند و برای استفاده و انتشار در پروژه آزاد هستند.',
        'نوع_صدا': 'گفتار مصنوعی فارسی؛ کیفیت صدای رباتیک برای آزمون عملکرد پلیر مناسب است.',
        'clips': records,
    }
    (AUDIO / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

if __name__ == '__main__':
    main()
