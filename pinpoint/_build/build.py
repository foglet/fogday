"""Build pinpoint/index.html from template.html. Edit the template, never index.html."""
import pathlib, datetime
root = pathlib.Path(__file__).parent
html = (root / "template.html").read_text(encoding="utf-8")
stamp = datetime.date.today().isoformat()
html = html.replace("<title>Pinpoint</title>", f"<title>Pinpoint</title>\n<!-- built {stamp} from pinpoint/_build/template.html -->", 1)
(root.parent / "index.html").write_text(html, encoding="utf-8")
print("wrote", root.parent / "index.html", len(html), "bytes")
