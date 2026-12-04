"""Pack the eight Blender actions, each with eight frames, into a Canvas WebP atlas."""
import os
from pathlib import Path

from PIL import Image


folder = Path(os.environ.get('REINDEER_FRAME_DIR', '/tmp/reindeer-flight-frames'))
angle = os.environ.get('REINDEER_VIEW_DEGREES', '3')
suffix = '' if angle == '3' else '-' + angle
output = Path(__file__).resolve().parents[2] / f'public/textures/reindeer-gaits{suffix}.webp'
width, height = 160, 208
atlas = Image.new('RGBA', (width * 8, height * 8))
for row in range(8):
    for column in range(8):
        with Image.open(folder / f'r{row}-c{column}.png') as frame:
            atlas.paste(frame, (column * width, row * height))
atlas.save(output, quality=88, method=5)
