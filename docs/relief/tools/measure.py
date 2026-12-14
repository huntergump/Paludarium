"""Rebuild the unsigned relief samples for the habitat mesh, offline only."""
import argparse
import subprocess
from pathlib import Path

import numpy as np
import onnxruntime as ort


def measure(model_path: str) -> None:
    model = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
    rgb = subprocess.check_output([
        "ffmpeg", "-loglevel", "error", "-i", "public/pool.png",
        "-vf", "scale=896:504", "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1",
    ])
    samples = np.frombuffer(rgb, "uint8").reshape((504, 896, 3)) / 255
    samples = (samples - [.485, .456, .406]) / [.229, .224, .225]
    tensor = samples.transpose(2, 0, 1)[None].astype("float32")
    depth = model.run(None, {"pixel_values": tensor})[0][0]
    lo, hi = np.percentile(depth, [.1, 99.9])
    depth = np.clip((depth - lo) / (hi - lo), 0, 1)
    terrain = depth.reshape(252, 2, 448, 2).mean((1, 3))
    Path("public/terrain.bin").write_bytes((terrain * 255).round().astype("uint8").tobytes())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", help="Path to Depth Anything V2 Small ONNX weights")
    measure(parser.parse_args().model)
