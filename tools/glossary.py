"""Gathers the concepts the papers define, from the Concepts page (lexicon/)
of each paper's site, into tools/glossary.json, from which the build makes
the glossary page. Run it again when a paper's concepts change:

    python3 tools/glossary.py <folder holding the papers' repositories>
    python3 tools/build.py

The definitions are the papers' own, word for word. A term that more than
one paper defines keeps each paper's definition, or one if they are the same."""
import html, json, os, re, sys

# each paper with a Concepts page: its slug here, and its repository
LEXICONS = [
    ("technological-transitions", "technologicaltransitions.agency"),
    ("complex-emergence-model", "complexemergencemodel.systems"),
    ("meta-utopia", "mechanicsofmetautopia.ai"),
]

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "glossary.json")


def text(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s)).strip()


def key(name):
    """Terms are the same term whatever their case, or a gloss in brackets."""
    return re.sub(r"\s*\(.*?\)\s*$", "", text(name)).lower()


def clean(dd):
    """A definition as the paper gives it, less its links within its own page."""
    dd = re.sub(r'<a\b[^>]*href="#[^"]*"[^>]*>(.*?)</a>', r"\1", dd, flags=re.S)
    return re.sub(r"\s+", " ", dd).strip()


def main(folder):
    terms = {}
    for slug, repo in LEXICONS:
        with open(os.path.join(folder, repo, "lexicon", "index.html")) as f:
            page = f.read()
        # the A to Z list; the curated list repeats some of its terms
        for cls, body in re.findall(r'<dl class="([^"]*)">(.*?)</dl>', page, re.S):
            if "curated" in cls:
                continue
            for tid, name, dd in re.findall(
                    r'<div class="term[^"]*" id="([^"]+)">\s*<dt><a[^>]*>(.*?)</a></dt>\s*<dd>(.*?)</dd>', body, re.S):
                k = key(name)
                t = terms.setdefault(k, {"term": re.sub(r"\s*\(.*?\)\s*$", "", name.strip()), "defs": []})
                d = clean(dd)
                same = next((e for e in t["defs"] if text(e["def"]) == text(d)), None)
                if same:
                    same["from"].append({"paper": slug, "id": tid})
                else:
                    t["defs"].append({"def": d, "from": [{"paper": slug, "id": tid}]})
    out = sorted(terms.values(), key=lambda t: text(t["term"]).lower())
    with open(OUT, "w") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"{len(out)} terms from {len(LEXICONS)} papers -> {OUT}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser("~/maxramsahoye"))
