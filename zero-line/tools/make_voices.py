"""Free, offline voices for Zero Line City. Model: Kokoro v0.19 (Apache-2.0) through sherpa-onnx.
   pip install sherpa-onnx==1.10.46 numpy scipy ; python3 make_voices.py <kokoro-dir>     (needs ffmpeg and node)
   Every voice is a stock synthetic speaker, reshaped per character below. No real person is imitated."""
import sys, os, json, subprocess, numpy as np, sherpa_onnx as so
from scipy.signal import lfilter, butter, sosfilt, resample_poly
from scipy.linalg import solve_toeplitz
K = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/../audio'
LINES = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import('{HERE}/../js/script-data.js').then(m=>console.log(JSON.stringify(m.LINES)))"]))
tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=so.OfflineTtsKokoroModelConfig(
    model=K + '/model.onnx', voices=K + '/voices.bin', tokens=K + '/tokens.txt', data_dir=K + '/espeak-ng-data'), num_threads=4)))
SR = 24000; rnd = np.random.default_rng(4)
def say(t, sid, speed): a = tts.generate(t, sid=sid, speed=speed); return np.array(a.samples, 'f8')
def band(x, lo, hi, n=2): return sosfilt(butter(n, [lo, hi], 'band', fs=SR, output='sos'), x)
def low(x, f): return sosfilt(butter(2, f, 'low', fs=SR, output='sos'), x)
def pitch(x, k):  # lower the voice and the throat together, keep the speaking rate
    i = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'asetrate={int(SR*k)},aresample={SR},atempo={1/k:.5f}', '-f', 'f32le', '-'], input=x.astype('f4').tobytes(), capture_output=True)
    return np.frombuffer(i.stdout, 'f4').astype('f8')
def room(x, sec, wet, damp=3500):
    n = int(sec * SR * 1.6); ir = low(rnd.standard_normal(n), damp) * np.exp(-np.arange(n) / SR * 6.9 / sec); ir /= np.sqrt((ir**2).sum())
    N = len(x) + n; y = np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(ir, N), N); return np.r_[x, np.zeros(n)] + wet * y
def whisper(x, order=26, w=720):  # keep the mouth shape, replace the vocal cords with air
    h = w // 2; win = np.hanning(w); y = np.zeros(len(x) + w)
    for i in range(0, len(x) - w, h):
        f = x[i:i+w] * win; r = np.correlate(f, f, 'full')[w-1:w+order]
        if r[0] < 1e-6: continue
        r = r.copy(); r[0] *= 1.0005; a = solve_toeplitz(r[:-1], r[1:]); g = np.sqrt(max(r[0] - a @ r[1:], 1e-12) / w)
        y[i:i+w] += lfilter([g], np.r_[1, -a], rnd.standard_normal(w)) * win
    return y[:len(x)]
def fx(c, t):
    if c == 'shahar': return room(low(pitch(say(t, 5, .86), .93), 9500), .25, .05)
    if c == 'recorder':
        x = band(pitch(say(t, 5, .9), .95), 260, 3300); x = np.tanh(x * 6) / 3; return x + band(rnd.standard_normal(len(x)), 800, 5000) * .008
    if c == 'lamplighter':  # old man inside an iron lantern
        x = pitch(say(t, 10, .84), .78); d = int(.0071 * SR); m = lfilter([1], np.r_[1, np.zeros(d - 1), -.42], x)
        return room(np.tanh((x * .75 + m * .35) * 2.2) / 2, .9, .16)
    x = say(t, 9, .66); a = whisper(x); b = pitch(x, .62); n = max(len(a), len(b) + 900); y = np.zeros(n)
    y[:len(a)] += a * 1.5; y[900:900+len(b)] += low(b, 1400) * .5; return room(y, 2.2, .22, 2200)
for k, (c, t, e) in LINES.items():
    if len(sys.argv) > 2 and sys.argv[2] not in (k, c): continue
    x = fx(c, t); x *= .5 / (np.abs(x).max() + 1e-9); os.makedirs(f'{OUT}/{c}', exist_ok=True)
    s = np.abs(x) > .006; i = np.argmax(s); j = len(x) - np.argmax(s[::-1]); x = x[max(0, i - 900):j + 1200]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', 'loudnorm=I=-17:TP=-1.5:LRA=11', '-ar', '44100', '-b:a', '96k', f'{OUT}/{c}/{k}.mp3'], input=x.astype('f4').tobytes(), check=True)
    print(k, c, round(len(x) / SR, 2), 's')
