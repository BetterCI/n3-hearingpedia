"""Disable plots and post-run histogram diagnostics in the local copy of spectrotemporal-synthesis-v2."""
from pathlib import Path

folder = Path("artifacts/mcd/model")
source = (folder / "run_spectrotemporal_synthesis.m").read_text(encoding="utf-8")
left = source.index("    close all;", source.index("    save(synth_mat_file"))
right = source.index("function P = determine_filters_to_match")
source = source[:left] + "end\n\n" + source[right:]
(folder / "render_for_museum.m").write_text(
    source.replace("function run_spectrotemporal_synthesis(", "function render_for_museum(", 1), encoding="utf-8")
