"""Verify the binary shipped to the game, without Blender or third-party packages."""
import json
import struct
from pathlib import Path

project = Path(__file__).resolve().parents[2]
raw = (project / "public/models/reindeer.glb").read_bytes()
assert raw[:4] == b"glTF"
size = struct.unpack_from("<I", raw, 12)[0]
scene = json.loads(raw[20:20 + size])
clips = {clip["name"]: clip for clip in scene["animations"]}
for name in ("Idle", "Launch", "Stride", "Glide", "BankLeft", "BankRight", "Boost", "Brake"):
    assert len(clips[name]["channels"]) >= 8, name
# Each clip must contain actual rotation changes in the shipped binary.
binary = memoryview(raw)[28 + size:]
for name, clip in clips.items():
    varies = False
    for channel in clip["channels"]:
        if channel["target"]["path"] != "rotation":
            continue
        sampler = clip["samplers"][channel["sampler"]]
        accessor = scene["accessors"][sampler["output"]]
        view = scene["bufferViews"][accessor["bufferView"]]
        start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        values = struct.unpack_from(f"<{accessor['count'] * 4}f", binary, start)
        if any(max(values[i::4]) - min(values[i::4]) > 0.001 for i in range(4)):
            varies = True
            break
    assert varies, f"{name} does not move any joints"

assert len(scene["skins"]) == 1
assert len(scene["skins"][0]["joints"]) >= 22
assert any("WEIGHTS_0" in p["attributes"] for mesh in scene["meshes"] for p in mesh["primitives"])
assert any("COLOR_0" in p["attributes"] for mesh in scene["meshes"] for p in mesh["primitives"])
assert any("baseColorTexture" in mat["pbrMetallicRoughness"] for mat in scene["materials"])
assert (project / "assets-src/reindeer/WinterReindeer.blend").stat().st_size > 100000
print(f"Verified rig, coat, {len(clips)} clips, {len(raw):,}-byte GLB.")
