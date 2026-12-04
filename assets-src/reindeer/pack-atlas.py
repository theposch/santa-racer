"""Pack Blender's transparent action frames into the software stage renderer's WebP atlas."""
import os
from pathlib import Path
from PIL import Image

folder=Path(os.environ.get("REINDEER_FRAME_DIR","/tmp/reindeer-flight-frames"))
output=Path(__file__).resolve().parents[2]/"public/textures/reindeer-gaits.webp"
atlas=Image.new("RGBA",(160*8,208*8))
for row in range(8):
    for column in range(8):
        with Image.open(folder/f"r{row}-c{column}.png") as frame:
            atlas.paste(frame,(column*160,row*208))
atlas.save(output,quality=88,method=5)
