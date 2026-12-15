"""Regenerate research_paper and its two Blender previews."""
from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_paper_items import main

if __name__ == "__main__":
    main("research_paper")
