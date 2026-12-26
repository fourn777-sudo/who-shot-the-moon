"""Joins src/*.js and src/page.html into one playable file: index.html"""
from pathlib import Path

root = Path(__file__).parent
names = ["core", "render", "world", "models", "audio", "game", "story", "ui", "main"]
scripts = "\n".join(f"<script>\n{(root / 'src' / (n + '.js')).read_text('utf-8')}</script>" for n in names)
out = root / "index.html"
out.write_text((root / "src" / "page.html").read_text("utf-8").replace("<!--SCRIPTS-->", scripts), "utf-8")
print(out.name, out.stat().st_size // 1024, "KB")
