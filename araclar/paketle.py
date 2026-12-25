"""Claude Desktop paketi (.mcpb): kökünde manifest.json olan düz zip. Kullanım: python araclar/paketle.py"""
import json, pathlib, zipfile
K = pathlib.Path(__file__).resolve().parent.parent
manifest = {
    "manifest_version": "0.3", "name": "poe2-usta", "display_name": "PoE2 Usta", "version": "0.1.0",
    "description": "Path of Exile 2 karakter danışmanı: eksikler, sıralı yapılacaklar, trade linkleri ve Türkçe PDF.",
    "author": {"name": "Aybars"},
    "server": {"type": "node", "entry_point": "sunucu.mjs", "mcp_config": {"command": "node", "args": ["${__dirname}/sunucu.mjs"], "env": {}}},
    "tools": [{"name": a, "description": b} for a, b in [
        ("karakter_bak", "Ne yapmalı, hasar ve dayanım ne olur"), ("rapor_pdf", "2 sayfalık PDF rapor"),
        ("esya_bak", "Ctrl+C ile kopyalanan eşyaya bakar"), ("trade_linki", "Trade arama linki üretir"), ("sozluk", "Oyun sözlüğü")]],
    "compatibility": {"platforms": ["win32", "darwin", "linux"], "runtimes": {"node": ">=18.0.0"}},
}
hedef = K / "cikti" / "poe2-usta.mcpb"; hedef.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(hedef, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False, indent=2))
    for d in [K / "sunucu.mjs", *sorted((K / "lib").glob("*.mjs")), *sorted((K / "lib" / "motor").glob("*.*")), K / "araclar" / "motor_kur.mjs", K / "LICENSE", K / "LISANSLAR.md", *sorted((K / "veri").glob("*.json"))]:
        z.write(d, d.relative_to(K).as_posix())
print(hedef, round(hedef.stat().st_size / 1024), "KB")
