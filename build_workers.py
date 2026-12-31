"""Build the public Workers assets from the offline release files."""
from pathlib import Path
from hashlib import sha256
import base64
import json
import re
import shutil

root = Path('relay-rx2/dist')
out = root / 'ai'
out.mkdir(parents=True, exist_ok=True)
for source in [Path('ai/runtime.js'), *Path('ai').glob('LICENSE-*')]:
    shutil.copyfile(source, out / source.name)

parts = []
def emit(data):
    name = sha256(data).hexdigest()[:24] + '.bin'
    (out / name).write_bytes(data)
    parts.append([name, len(data)])

chunk = bytearray()
with open('ai/model.js') as model:
    size = int(re.search(r'Uint8Array\((\d+)\)', next(model))[1])
    for line in model:
        chunk.extend(base64.b64decode(line.split('"')[1], validate=True))
        if len(chunk) >= 12 * 1024 * 1024:
            emit(chunk)
            chunk.clear()
if chunk:
    emit(chunk)
assert sum(n for _, n in parts) == size
html = Path('index.html').read_text()
loader = """
      const pieces = PARTS;
      const bytes = new Uint8Array(SIZE);
      const controller = new AbortController();
      track.cancel = () => controller.abort();
      let offset = 0;
      try {
        for (const [name, length] of pieces) {
          track.processing = Math.floor(100 * offset / bytes.length) + '%';
          update();
          const response = await fetch('/ai/' + name, {signal: controller.signal});
          if (!response.ok) throw Error('モデルの取得に失敗しました');
          const chunk = new Uint8Array(await response.arrayBuffer());
          if (chunk.length !== length) throw Error('モデルが不完全です');
          bytes.set(chunk, offset);
          offset += length;
        }
      } catch (error) {
        if (controller.signal.aborted) throw Error('cancelled');
        throw error;
      }
      window.relayModel = bytes;
""".replace('PARTS', json.dumps(parts)).replace('SIZE', str(size))
assert html.count('await asset("model");') == 1
html = html.replace('await asset("model");', loader)
html = html.replace('同梱の Demucs', '初回に約196MBを取得し、Demucs')
html = html.replace('同梱の ai フォルダが必要です','AIランタイムを取得できませんでした')
(root / 'index.html').write_text(html)
(root / '_headers').write_text('/ai/*.bin\n  Cache-Control: public, max-age=31536000, immutable\n/*\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n')
