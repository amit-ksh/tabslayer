# Edits demo/out/raw.mp4 into demo/out/tabslayer-demo.mp4: title card, captioned footage, end card.
import json, os, subprocess, shutil

HERE = os.path.dirname(os.path.abspath(__file__)).replace('\\', '/')
OUT = f'{HERE}/out'
PIXEL = f'{HERE}/fonts/PressStart2P.ttf'
BODY = 'C:/Windows/Fonts/seguisb.ttf'
ICON = os.path.abspath(f'{HERE}/../extension/public/icon/512.png').replace('\\', '/')
BG = '0x0E0B16'

def esc_path(p):  # ffmpeg filter-arg escaping for Windows paths
    return p.replace(':', '\\:')

def text_file(name, text):
    path = f'{OUT}/txt_{name}.txt'
    with open(path, 'w', encoding='utf8') as f:
        f.write(text)
    return esc_path(path)

def run(args):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *args], check=True)

def card(name, seconds, lines, icon=True):
    """A still card: optional icon, then lines of (text, font, size, color, y)."""
    draws = []
    for i, (text, font, size, color, y) in enumerate(lines):
        draws.append(f"drawtext=fontfile='{esc_path(font)}':textfile='{text_file(f'{name}{i}', text)}':fontsize={size}:fontcolor={color}:x=(w-text_w)/2:y={y}")
    vf = ','.join(draws)
    inputs = ['-f', 'lavfi', '-i', f'color=c={BG}:s=1920x1080:d={seconds}:r=30']
    if icon:
        inputs += ['-loop', '1', '-t', str(seconds), '-i', ICON]
        graph = f"[1:v]scale=240:240:flags=neighbor[ic];[0:v][ic]overlay=(W-w)/2:170,{vf},fade=t=in:st=0:d=0.4,fade=t=out:st={seconds-0.4}:d=0.4[v]"
    else:
        graph = f"[0:v]{vf},fade=t=in:st=0:d=0.4,fade=t=out:st={seconds-0.4}:d=0.4[v]"
    run([*inputs, '-filter_complex', graph, '-map', '[v]', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', '30', f'{OUT}/{name}.mp4'])

# 1. Title card.
card('intro', 3.5, [
    ('TABSLAYER', PIXEL, 96, '0xF5C451', 470),
    ('Your browser tabs are the monsters.', BODY, 44, '0xEDE3C8', 620),
    ('A Chrome side-panel RPG built with OpenUI', BODY, 32, '0xA89FB8', 690),
])

# 2. Footage: 1920x1016 + a 64px caption bar = 1080p.
captions = json.load(open(f'{OUT}/captions.json', encoding='utf8'))
draws = []
for i, c in enumerate(captions):
    start, end = c['start'] + 0.5, c.get('end', c['start'] + 4) + 0.5  # ffmpeg starts ~0.5 s before t0
    draws.append(f"drawtext=fontfile='{esc_path(BODY)}':textfile='{text_file(f'cap{i}', c['text'])}':fontsize=34:fontcolor=0xEDE3C8:x=(w-text_w)/2:y=1016+(64-text_h)/2-2:enable='between(t,{start:.2f},{end:.2f})'")
vf = f"pad=1920:1080:0:0:color={BG}," + ','.join(draws) + ",fade=t=in:st=0:d=0.3"
run(['-i', f'{OUT}/raw.mp4', '-vf', vf, '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', '30', f'{OUT}/body.mp4'])

# 3. End card.
card('outro', 4.5, [
    ('Spells change real tabs. Nothing closes without your OK.', BODY, 40, '0xEDE3C8', 470),
    ('OpenUI renders the arena  ·  Chrome MV3  ·  Nebius AI on AWS Lambda', BODY, 32, '0xA89FB8', 540),
    ('TABSLAYER', PIXEL, 56, '0xF5C451', 650),
    ('#OpenUIBuildathon  @openuidev', BODY, 32, '0x7FF2FF', 750),
], icon=False)

# 4. Join.
with open(f'{OUT}/parts.txt', 'w') as f:
    for p in ('intro', 'body', 'outro'):
        f.write(f"file '{OUT}/{p}.mp4'\n")
run(['-f', 'concat', '-safe', '0', '-i', f'{OUT}/parts.txt', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', f'{OUT}/tabslayer-demo.mp4'])
for f in os.listdir(OUT):
    if f.startswith('txt_') or f in ('intro.mp4', 'body.mp4', 'outro.mp4', 'parts.txt'):
        os.remove(f'{OUT}/{f}')
print('done')
