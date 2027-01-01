"""Records what people on the street say: public/voice/<language>-<voice>.mp3.

Runs on this computer only, with the Supertonic 3 speech model (weights under
OpenRAIL-M; its licensor claims no rights in the sound made with it). Needs
ffmpeg, node_modules and:  pip install supertonic faster-whisper scipy
  python scripts/make-voices.py            what is new or changed
  python scripts/make-voices.py --all      everything again
  python scripts/make-voices.py --check    listen to every new line, not one in ten

One new clip in ten is listened to by a speech recogniser and made again when it
is not understood. A pack is its clips one after another; index.json says where each
line starts, how many bytes it has and how many seconds it lasts.
"""
import difflib, hashlib, json, os, re, subprocess, sys
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel
from supertonic import TTS

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/voice'
CACHE = ROOT / 'node_modules/.tmp/voices'
RATE = 44100

# speaker, speed, how much higher everything sounds (a shorter throat too), and what age does
VOICES = {
    'man': ('M3', 1.1, 1.0, ''),
    'woman': ('F3', 1.1, 1.0, ''),
    'cashierMan': ('M4', 1.12, 1.0, ''),
    'cashierWoman': ('F1', 1.12, 1.0, ''),
    'boy': ('M1', 1.0, 1.36, ''),
    'girl': ('F4', 1.0, 1.16, ''),
    'grandpa': ('M2', 0.92, 1.04, 'vibrato=f=5.2:d=0.1,tremolo=f=4.6:d=0.22,lowpass=f=5200'),
    'grandma': ('F5', 0.92, 1.07, 'vibrato=f=5.6:d=0.1,tremolo=f=5:d=0.22,lowpass=f=6000'),
}


# said in English in the Indonesian game as well
ENGLISH = {'Welcome get you fresh haircut'}


def lines():
    """{language: {voice: {Indonesian line: what is said}}} from the game's own code."""
    entry = "export { voiceLines } from './src/audio/Voices'; export { EN } from './src/i18n/en';"
    js = subprocess.run(['npx', 'esbuild', '--bundle', '--format=esm', '--loader=ts'], input=entry, cwd=ROOT, text=True, capture_output=True, check=True).stdout
    js += '\nconst v = voiceLines(); console.log(JSON.stringify({ v, EN }));'
    d = json.loads(subprocess.run(['node', '--input-type=module'], input=js, text=True, capture_output=True, check=True).stdout)
    return {'id': {k: {l: l for l in ls} for k, ls in d['v'].items()}, 'en': {k: {l: d['EN'][l] for l in ls} for k, ls in d['v'].items()}}


def spoken(text):
    """Street calls are drawn out on paper ("Baksooo…"); said plainly they are understood."""
    text = re.sub(r'(\w)\1{2,}', r'\1', text)
    text = re.sub(r'\s*(…|\.\.\.)\s*', ', ', text)
    text = re.sub(r'LPG', 'el pe ge', text)
    return re.sub(r',\s*([!?.]|$)', r'\1', text).strip(' ,')


def ffmpeg(x, filt, *out):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-af', filt or 'anull', *out, '-'],
                       input=np.asarray(x, '<f4').tobytes(), stdout=subprocess.PIPE, check=True)
    return p.stdout


plain = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())


def main():
    tts, ears = TTS(auto_download=True), WhisperModel('small', device='cpu', compute_type='int8')
    styles = {v: tts.get_voice_style(voice_name=c[0]) for v, c in VOICES.items()}
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    index, poor = {}, []
    for lang, voices in lines().items():
        index[lang] = {}
        for voice, says in voices.items():
            speaker, speed, up, age = VOICES[voice]
            pack, where = b'', {}
            for n, (line, text) in enumerate(says.items()):
                say, tongue = spoken(text), 'en' if line in ENGLISH else lang
                f = CACHE / (hashlib.sha256(repr((say, tongue, VOICES[voice], 1)).encode()).hexdigest()[:20] + '.mp3')
                if '--all' in sys.argv or not f.exists() or not f.stat().st_size:
                    best = (-1.0, None)
                    listen = '--check' in sys.argv or n % 10 == 0
                    for _ in range(4 if listen else 1):
                        x, _d = tts.synthesize(say, voice_style=styles[voice], lang=tongue, speed=speed / up, total_steps=12)
                        x = np.asarray(x).squeeze()
                        if not listen:
                            best = (1.0, x)
                            break
                        heard = np.frombuffer(ffmpeg(x, '', '-ar', '16000', '-ac', '1', '-f', 'f32le'), '<f4')
                        seg, _i = ears.transcribe(heard, language=tongue, beam_size=1, temperature=0, condition_on_previous_text=False)
                        score = difflib.SequenceMatcher(None, plain(say), plain(' '.join(s.text for s in seg))).ratio()
                        if score > best[0]:
                            best = (score, x)
                        if score > 0.88:
                            break
                    if best[0] < 0.7:
                        poor.append((round(best[0], 2), lang, voice, say))
                    trim = 'silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse'
                    shape = f'asetrate={round(RATE * up)},aresample={RATE}' if up != 1 else 'anull'
                    chain = ','.join(p for p in (trim, shape, age, 'highpass=f=90', 'acompressor=threshold=-20dB:ratio=3:attack=5:release=80', 'loudnorm=I=-17:TP=-2:LRA=7', 'apad=pad_dur=0.06') if p)
                    f.write_bytes(ffmpeg(best[1], chain, '-ar', '24000', '-ac', '1', '-b:a', '40k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3'))
                clip = f.read_bytes()
                where[line] = [len(pack), len(clip), round(len(clip) * 8 / 40000, 2)]
                pack += clip
            (OUT / f'{lang}-{voice}.mp3').write_bytes(pack)
            index[lang][voice] = where
            print(lang, voice, len(where), 'lines', len(pack) // 1024, 'KB', flush=True)
    (OUT / 'index.json').write_text(json.dumps(index, ensure_ascii=False, separators=(',', ':')) + '\n')
    for p in sorted(poor):
        print('hard to understand:', *p)


main()
