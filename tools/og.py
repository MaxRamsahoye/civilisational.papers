"""Link-preview images, 1200 x 630: one for the site (og.png), one for each
paper (og/<slug>.png) and one for each page (og/page-<name>.png), drawn in a browser from the papers' own covers.

    python3 tools/og.py && python3 tools/build.py

Needs Node with Playwright (it runs tools/og.js). The build stamps each image's
hash into its page, so previews refresh when an image changes."""
import os, subprocess, sys, tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build

ROOT = build.ROOT
ASSETS = "file://" + os.path.join(ROOT, "assets") + "/"

HEAD = f"""<!DOCTYPE html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;1,500&family=Inter:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600;1,700&display=swap" rel="stylesheet">
<link href="{ASSETS}site.css" rel="stylesheet"><link href="{ASSETS}papers.css" rel="stylesheet">
<style>
html, body {{ margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #fff; color: #000; }}
.og {{ position: relative; width: 1200px; height: 630px; }}
/* the site: its name, and the papers on a shelf */
.site {{ position: absolute; left: 72px; top: 64px; font-family: var(--mono-caps); font-weight: 500;
  font-size: 46px; line-height: 1.12; letter-spacing: .06em; text-transform: uppercase; }}
.by {{ position: absolute; left: 72px; top: 250px; font-family: var(--serif); font-style: italic; font-size: 36px; }}
.lede {{ position: absolute; left: 72px; top: 310px; font-family: var(--serif); font-size: 30px; }}
.shelf {{ position: absolute; left: 72px; right: 0; bottom: 56px; display: flex; align-items: flex-end; }}
.bk {{ flex: 0 0 auto; width: 88px; transform-style: preserve-3d; }}
.bk .cover {{ width: 112px; transform-origin: 0 100%; transform: perspective(784px) rotateY(38deg); box-shadow: none; }}
.bk .cover-blank {{ background: #fff; }}
.rule {{ position: absolute; left: 72px; right: 72px; bottom: 44px; height: 2px; background: #000; }}
/* a paper: its cover on the left, its title on the right */
.pc {{ position: absolute; left: 72px; top: 50px; width: 376px; }}
.pc .cover {{ width: 100%; box-shadow: 0 2px 4px rgba(0,0,0,.08), 0 30px 60px -24px rgba(0,0,0,.45); }}
.txt {{ position: absolute; left: 520px; right: 72px; top: 56px; bottom: 60px; display: flex; flex-direction: column; }}
.name {{ font-family: var(--mono-caps); font-weight: 500; font-size: 22px; line-height: 1.15;
  letter-spacing: .06em; text-transform: uppercase; }}
.cat {{ margin-top: auto; font-family: var(--mono-caps); font-weight: 500; font-size: 16px;
  letter-spacing: .12em; text-transform: uppercase; }}
.t {{ margin-top: 16px; font-family: var(--sans); font-weight: 700; font-size: 52px; line-height: 1.04;
  letter-spacing: -.025em; text-wrap: balance; }}
.s {{ margin-top: 18px; font-family: var(--serif); font-style: italic; font-size: 32px; line-height: 1.18; text-wrap: balance; }}
.foot {{ margin-top: auto; font-family: var(--serif); font-style: italic; font-size: 30px; }}
/* a page of the site: its name, large, over the shelf */
.pg {{ position: absolute; left: 72px; top: 236px; font-family: var(--sans); font-weight: 700; font-size: 84px;
  line-height: 1; letter-spacing: -.03em; }}
.pl {{ position: absolute; left: 72px; top: 344px; right: 72px; font-family: var(--serif); font-size: 30px; }}
.shelf.small .bk {{ width: 62px; }}
.shelf.small .bk .cover {{ width: 80px; }}
.tag {{ position: absolute; right: 72px; top: 58px; font-family: var(--mono-caps); font-weight: 500; font-size: 16px;
  letter-spacing: .12em; text-transform: uppercase; }}
</style></head><body>"""


def site_card(ps):
    covers = "\n".join(f'<div class="bk">{build.cover(p)}</div>' for p in ps)
    return HEAD + f"""<div class="og">
<div class="site">The<br>Civilisational<br>Papers</div>
<div class="by">by Max Ramsahoye</div>
<div class="lede">Research on civilisational <em>mechanics</em>, <em>design</em> and <em>transition</em>.</div>
<div class="shelf">{covers}</div><div class="rule"></div></div></body></html>"""


# the site's own pages, each with its name on the card
# (with the page's own colours where it has them: Cite in the navy of the
# author band on main, the AI notes in the dark theme)
PAGES = {
    "glossary": ("Glossary", "The concepts most central to the papers.", None),
    "cite": ("How to Cite", "Every paper in APA, Chicago and BibTeX.", ("#0d1330", "#fbf6ec")),
    "ai-use": ("Meta-Notes on AI Use", "Documented for transparency, and only temporarily.", ("#000000", "#ffffff")),
}


def companions_card():
    """Companions, as the page has them: the Map on navy and The Metacrisis
    Defined on near-black, side by side, one land of contours across both."""
    topo = '<div class="pp-topo pp-topo-in" data-group=".cps" aria-hidden="true"><canvas></canvas></div>'
    half = lambda cls, n, t: (f'<div class="cph {cls}">{topo}<div class="cpi"><div class="cpn">Companion {n}</div>'
                              f'<div class="cpt">{t}</div></div></div>')
    style = """<style>
html, body { background: #141414; }
.cps { position: absolute; inset: 0; display: flex; }
.cph { position: relative; flex: 1 1 0; overflow: hidden; color: #f3efe6; display: flex; align-items: flex-end; }
.cp-map { background: #161e38; --canvas-ink: #dfe6f5; }
.cp-md { background: #141414; --canvas-ink: #f3efe6; }
.pp-topo-in { position: absolute; inset: 0; }
.pp-topo-in canvas { display: block; width: 100%; height: 100%; }
.cpi { position: relative; z-index: 1; padding: 0 64px 72px 72px; }
.cp-md .cpi { padding-left: 56px; }
.cpn { font-family: var(--mono-caps); font-weight: 500; font-size: 16px; letter-spacing: .14em; text-transform: uppercase; opacity: .75; }
.cpt { margin-top: 14px; font-family: var(--serif); font-size: 64px; line-height: 1.02; }
.site, .cpk { color: #f3efe6; z-index: 2; }
.cpk { position: absolute; right: 64px; top: 64px; font-family: var(--mono-caps); font-weight: 500; font-size: 16px;
  letter-spacing: .14em; text-transform: uppercase; }
</style>"""
    return HEAD.replace("</head>", style + "</head>", 1) + f"""<div class="og">
<div class="cps">{half("cp-map", "I", "The Civilisational Map")}{half("cp-md", "II", "The Metacrisis<br>Defined")}</div>
<div class="site" style="font-size:30px">The<br>Civilisational<br>Papers</div>
<div class="cpk">Companions</div></div>
<script src="{ASSETS}topo.js"></script></body></html>"""


def page_card(ps, name, line, colours=None):
    covers = "\n".join(f'<div class="bk">{build.cover(p)}</div>' for p in ps)
    style = ""
    if colours:
        bg, ink = colours
        # on a dark card the covers take their dark-theme colours, as on the site
        style = (f"<style>html, body {{ background: {bg}; color: {ink}; }} .rule {{ background: {ink}; }}"
                 " .bk .cover { background: var(--cv-bg-d, var(--cv-bg));"
                 # a faint edge, so a cover in the card's own colour still shows
                 f" box-shadow: inset 0 0 0 1px color-mix(in srgb, {ink} 22%, transparent); }}</style>")
    return HEAD.replace("</head>", style + "</head>", 1) + f"""<div class="og">
<div class="site" style="font-size:30px">The<br>Civilisational<br>Papers</div>
<div class="pg">{name}</div>
<div class="pl">{line}</div>
<div class="shelf small">{covers}</div><div class="rule"></div></div></body></html>"""


def paper_card(p):
    tag = ("Forthcoming" if p["forthcoming"] else "Cyborg" if p["slug"] in build.CYBORG
           else "WIP" if p["slug"] in build.WIP else "")
    sub = f'<div class="s">{p["sub"]}</div>' if p["sub"] else ""
    tag = f'<div class="tag">{tag}</div>' if tag else ""
    return HEAD + f"""<div class="og">
<div class="pc">{build.cover(p, "cover-lg")}</div>
<div class="txt">
  <div class="name">The Civilisational Papers</div>
  <div class="cat">{p["cat"]}</div>
  <div class="t">{p["title"]}</div>
  {sub}
  <div class="foot">by Max Ramsahoye</div>
</div>{tag}</div></body></html>"""


def main():
    build.R = ""
    ps = list(build.papers())
    os.makedirs(os.path.join(ROOT, "og"), exist_ok=True)
    jobs = [(site_card(ps), os.path.join(ROOT, "og.png"))]
    jobs += [(paper_card(p), os.path.join(ROOT, "og", p["slug"] + ".png")) for p in ps]
    jobs += [(page_card(ps, n, l, c), os.path.join(ROOT, "og", f"page-{k}.png")) for k, (n, l, c) in PAGES.items()]
    jobs += [(companions_card(), os.path.join(ROOT, "og", "page-companions.png"))]
    work = tempfile.mkdtemp()
    args = []
    for k, (doc, out) in enumerate(jobs):
        src = os.path.join(work, f"{k}.html")
        with open(src, "w") as f:
            f.write(doc)
        args += [src, out]
    subprocess.run(["node", os.path.join(ROOT, "tools", "og.js"), *args], check=True)


if __name__ == "__main__":
    main()
