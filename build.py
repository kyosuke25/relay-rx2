from pathlib import Path
import base64
html=Path('app.html').read_text()
html=html.replace('/*STYLE*/',Path('style.css').read_text()).replace('/*CODE*/','\n'.join(Path(f+'.js').read_text() for f in ('core','audio','lasers','stage','deck','library')))
for k,p in zip(['AUDIO_ONE','AUDIO_TWO'], sorted(Path('originals').glob('*.mp3')),strict=True):
    html=html.replace(k,base64.b64encode(p.read_bytes()).decode())
Path('index.html').write_text(html)
