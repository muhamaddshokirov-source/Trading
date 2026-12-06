#!/usr/bin/env python3
"""
Build the multi-page terminal.

index.html is the single source of truth for the shell (ticker, nav, rail,
assets). This script carves the section blocks out of it and writes one
standalone page per section, rewriting nav links to real files and dropping
the rail (top nav is enough once every section is its own page).

Run:  python3 tools/build-pages.py
"""
import re
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_INDEX = os.path.join(ROOT, "index.html")
SRC = os.path.join(ROOT, "tools", "shell.html")

# section id -> (output file, nav key, nav label uz, nav label en)
PAGES = [
    ("overview",    "index.html",    "t.nav.overview",    "Umumiy",      "Overview"),
    ("technical",   "technical.html", "t.nav.technical",  "Texnik",      "Technical"),
    ("fundamental", "fundamental.html", "t.nav.fundamental", "Fundamental", "Fundamental"),
    ("calendar",    "calendar.html", "t.nav.calendar",    "Kalendar",    "Calendar"),
    ("sessions",    "sessions.html", "t.nav.sessions",    "Sessiyalar",  "Sessions"),
    ("levels",      "levels.html",   "t.nav.levels",      "Darajalar",   "Levels"),
    ("playbook",    "playbook.html", "t.nav.playbook",    "Playbook",    "Playbook"),
    ("news",        "news.html",     "t.nav.news",        "Yangiliklar", "News"),
]


def read():
    with open(SRC, encoding="utf-8") as f:
        return f.read()


def section_blocks(html):
    """Return {id: full <section>...</section> string}."""
    blocks = {}
    for m in re.finditer(r'<section class="sect" id="([a-z]+)">.*?\n      </section>', html, re.S):
        blocks[m.group(1)] = m.group(0)
    return blocks


def build_nav(page_file):
    """Top nav: one anchor per page, current page marked.

    Labels are baked in as text so the nav is readable before (and without)
    the i18n layer; t.nav.* overrides them when the language switches.
    """
    out = []
    for sid, f, key, uz, en in PAGES:
        cur = ' class="on"' if f == page_file else ""
        out.append(f'<a href="{f}"{cur} data-t="{key}">{uz}</a>')
    return "\n    ".join(out)


def strip_rail(html):
    """Once every section is its own page the left rail is redundant."""
    return re.sub(r'\n    <aside class="rail">.*?</aside>\n', "\n", html, flags=re.S)


def rewrite_links(html, page_file):
    # nav block (between <span class="nav-links" ...> and </span>)
    html = re.sub(
        r'(<span class="nav-links" id="navLinks">\n)(.*?)(\n    </span>)',
        lambda m: m.group(1) + "    " + build_nav(page_file) + m.group(3),
        html,
        flags=re.S,
    )
    # in-page hash links anywhere else -> real pages
    for sid, f, *_ in PAGES:
        html = html.replace(f'href="#{sid}"', f'href="{f}"')
    return html


def main():
    # keep the pristine shell for re-runs (index.html gets overwritten below)
    shell_path = os.path.join(ROOT, "tools", "shell.html")
    if "--sync-shell" in sys.argv or not os.path.exists(shell_path):
        import shutil
        shutil.copyfile(SRC_INDEX, shell_path)
        print("  (shell synced from index.html)")

    base = read()
    blocks = section_blocks(base)
    missing = [p[0] for p in PAGES if p[0] not in blocks]
    if missing:
        sys.exit("missing sections: " + ", ".join(missing))

    hero = blocks["overview"]
    main_open = re.search(r'<main class="term-main">(.*?)\n      <footer', base, re.S)

    for sid, page, key, uz, en in PAGES:
        html = base

        # keep only this page's section inside <main>
        def keep_only(main_html):
            inner = main_html
            for other, other_file, *_ in PAGES:
                if other == sid:
                    continue
                inner = inner.replace(blocks[other], "")
            # collapse the blank runs left behind
            inner = re.sub(r"\n\s*\n\s*\n+", "\n\n", inner)
            return inner

        html = re.sub(
            r'(<main class="term-main">)(.*?)(\n      <footer)',
            lambda m: m.group(1) + keep_only(m.group(2)) + m.group(3),
            html,
            flags=re.S,
        )

        html = rewrite_links(html, page)
        html = strip_rail(html)

        # page title / active nav
        label = uz if page != "index.html" else "Terminal"
        html = html.replace(
            "<title>XAUUSD Terminal — Nexora</title>",
            f"<title>{label} — XAUUSD Terminal</title>",
        )

        with open(os.path.join(ROOT, page), "w", encoding="utf-8") as f:
            f.write(html)
        print(f"  {page:20s} {len(html) / 1024:.1f} KB")


if __name__ == "__main__":
    print("building pages:")
    main()
