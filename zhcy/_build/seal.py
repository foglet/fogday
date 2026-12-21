#!/usr/bin/env python3
"""Stops a rebuild from erasing edits made straight in a built page.

zhcy/index.html and zhcy/tone/index.html are generated: every rebuild writes them again from their template. Each build
ends the page with a seal, <!-- built <hash of the page> -->. If the page no longer matches its seal, someone edited it
by hand, and a rebuild would silently drop that edit (it erased the 2026-12-15 and 2026-12-18 changes). So the build stops.

To fix a stop: make the same change in the template (zhcy/_build/template.html, or zhcy/tone/_build/template.html or
build.py), then run that build once with --force and check the page.

  python3 zhcy/_build/seal.py     checks both pages (exit code 1 if one was edited by hand)
"""
import difflib, hashlib, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
PAGES = {"zhcy/index.html": "zhcy/_build/template.html",
         "zhcy/tone/index.html": "zhcy/tone/_build/template.html (or build.py beside it)"}
SEAL = re.compile(r"<!-- built ([0-9a-f]{64}) -->\n\Z")


def digest(html):
    return hashlib.sha256(html.encode("utf-8")).hexdigest()


def seal(html):
    """The page with its seal added at the end."""
    html = html.rstrip("\n") + "\n"
    return html + f"<!-- built {digest(html)} -->\n"


def intact(html):
    m = SEAL.search(html)
    return bool(m) and digest(html[:m.start()]) == m.group(1)


def git(*a):
    r = subprocess.run(["git", "-C", str(ROOT), *a], capture_output=True, text=True, encoding="utf-8")
    return r.stdout if r.returncode == 0 else ""


def edits(rel, html):
    """The hand-edited lines: this page against the last sealed one in the git history (if the checkout has it)."""
    for h in git("log", "-30", "--format=%h", "--", rel).split():
        old = git("show", f"{h}:{rel}")
        if intact(old):
            d = difflib.unified_diff(old.splitlines(), html.splitlines(), f"built ({h})", "now", n=0, lineterm="")
            return [l[:200] for l in d if not l.startswith("@@") and "<!-- built " not in l][:60]
    return []


def problem(rel):
    p = ROOT / rel
    if not p.exists():
        return ""
    html = p.read_bytes().decode("utf-8")
    if intact(html):
        return ""
    msg = [f"STOPPED: {rel} was edited by hand, and a rebuild would erase that edit.",
           f"Make the same change in {PAGES[rel]}, then run that build once with --force."]
    e = edits(rel, html)
    if e:
        msg += ["The edited lines:", *("  " + l for l in e)]
    return "\n".join(msg)


def guard(*rels):
    """Called before a page is rebuilt, and before any voices are recorded. --force skips it."""
    if "--force" in sys.argv:
        return
    bad = [m for m in map(problem, rels or PAGES) if m]
    if bad:
        raise SystemExit("\n\n".join(bad))


if __name__ == "__main__":
    guard()
    print("Both pages match their last build.")
