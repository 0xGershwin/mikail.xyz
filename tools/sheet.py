# Contact sheet: a full-page screenshot cut into columns, for line-by-line review.
import sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
seg = int(sys.argv[3]) if len(sys.argv) > 3 else 2400
cols = int(sys.argv[4]) if len(sys.argv) > 4 else 4
im = Image.open(src); w, h = im.size
parts = [im.crop((0, y, w, min(h, y + seg))) for y in range(0, h, seg)]
pages = [parts[i:i + cols] for i in range(0, len(parts), cols)]
for k, pg in enumerate(pages):
    sheet = Image.new('RGB', (w * cols // 2 + 10 * cols, seg // 2), (128, 128, 128))
    for i, p in enumerate(pg):
        sheet.paste(p.resize((p.width // 2, p.height // 2)), (i * (w // 2 + 10), 0))
    sheet.save(f'{out}-{k}.png'); print(f'{out}-{k}.png')
