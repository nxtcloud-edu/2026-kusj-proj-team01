"""Regenerate certificate and its two previews in Blender."""
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_academic import main

if __name__ == "__main__":
    main("certificate")
