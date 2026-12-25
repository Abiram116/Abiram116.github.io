"""Build the search index behind the "Ask" section.

Reads the docs in local clones of the project repos, cuts them into short
passages, and embeds them with a small static model (potion-base, distilled
from BGE). The browser gets the same token table, so a question typed on the
page is embedded with exactly the same maths. No server, no API key.

  uv run --with numpy --with safetensors --with "tokenizers<1" \
      python scripts/build_index.py --repos ../ --model path/to/potion

Outputs public/search/{passages.json, passages.bin, vocab.txt, tokens.bin}.
"""
import argparse, json, re
from pathlib import Path

import numpy as np
from safetensors.numpy import load_file
from tokenizers import Tokenizer

GH = "https://github.com/Abiram116"
SOURCES = [
    ("Jignasa", "Jignasa", "master", [
        "README.md", "docs/TECHNICAL.md", "docs/AGENT_ROADMAP.md", "data/evaluations/README.md", "pipeline/README.md"]),
    ("Space Learn", "New-Space-Learn", "main", ["README.md"]),
    ("Legion Vitals", "Legion-Telemetry", "main", ["README.md"]),
    ("UpWise", "UpWise", "master", ["README.md"]),
]
# Setup steps and link lists answer nobody's question about the person or the work.
SKIP = re.compile(r"quick start|run it|build and install|project layout|^repo$|license|table of contents|reproducing|known limitations of this doc|proposed changes|^stage [23]:|frontend$|deploying|technical deep dive", re.I)
# a paragraph with an address or a phone number in it never gets into the index
PRIVATE = re.compile(r"\w@[a-z][\w-]*\.[a-z]{2}|\+91|\b[6-9]\d{4}[ -]?\d{5}\b|📞|📧")
NOISE = re.compile(r"(·.*){4,}|^Licensed under|^Looking for implementation|README: |stated below")


# File paths and function names mean nothing outside the repo; drop passages that are mostly those.
CODE = re.compile(r"\b[\w/]+\.(?:py|tsx?|json|md|sh|sql|ipynb)\b|\b\w+_\w+\b|\w\(\)|\B/\w+")


def clean(md: str) -> str:
    md = re.sub(r"```.*?```", " ", md, flags=re.S)
    md = re.sub(r"<!--.*?-->", " ", md, flags=re.S)
    md = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", md)
    md = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", md)
    md = re.sub(r"<[^>]+>", " ", md)
    return md


def inline(s: str) -> str:
    s = re.sub(r"(\*\*|__|`)", "", s)
    s = re.sub(r"(?<!\w)\*(\S.*?\S|\S)\*(?!\w)", r"\1", s)
    s = s.replace("&nbsp;", " ").replace("&middot;", "·")
    s = re.sub(r"[✅📐🧠]", "", s)
    return re.sub(r"\s+", " ", s).strip(" -·")


def slug(h: str) -> str:
    h = re.sub(r"[^\w\- ]", "", inline(h).lower())
    return h.strip().replace(" ", "-")


def blocks(md: str):
    """Yield (heading, anchor, text) for every paragraph, list item and table row."""
    head, anchor, buf, header = "", "", [], None

    def flush():
        nonlocal buf
        t = inline(" ".join(buf)); buf = []
        return t

    for line in clean(md).splitlines() + [""]:
        s = line.strip()
        m = re.match(r"(#{1,4})\s+(.*)", s)
        if m:
            t = flush()
            if t: yield head, anchor, t
            head, anchor, header = inline(m[2]), slug(m[2]), None
        elif s.startswith("|"):
            t = flush()
            if t: yield head, anchor, t
            cells = [inline(c) for c in s.strip("|").split("|")]
            if all(re.fullmatch(r":?-*:?", c or "-") for c in cells): continue
            if header is None: header = cells; continue
            # "Faithfulness: 0.786. What it means: ..." reads as a sentence out of context
            pairs = [f"{h}: {c}" if h and i else c for i, (h, c) in enumerate(zip(header, cells)) if c]
            if pairs: yield head, anchor, ". ".join(p.rstrip(".") for p in pairs) + "."
        elif re.match(r"([-*]|\d+\.)\s+", s):
            t = flush()
            if t: yield head, anchor, t
            buf = [re.sub(r"^([-*]|\d+\.)\s+", "", s)]
        elif not s:
            t = flush()
            if t: yield head, anchor, t
            header = None
        else:
            buf.append(s.lstrip("> "))


def passages(md: str, lo=24, hi=95):
    """Merge neighbours under one heading until each passage can stand alone."""
    out, cur, key = [], [], None

    def close():
        nonlocal cur
        t = " ".join(cur).strip(); cur = []
        if len(t.split()) >= 9: out.append((*key, t))

    for head, anchor, text in blocks(md):
        if SKIP.search(head) or PRIVATE.search(text) or NOISE.search(text): continue
        if len(CODE.findall(text)) >= 4: continue
        k = (head, anchor)
        if key != k or len(" ".join(cur).split()) >= lo:
            if cur: close()
            key = k
        words = text.split()
        if len(words) > hi:
            if cur: close()
            sent, acc = re.split(r"(?<=[.!?])\s+(?=[A-Z\"“])", text), []
            for s in sent:
                if acc and len(" ".join(acc + [s]).split()) > hi:
                    cur = acc; close(); acc = []
                acc.append(s)
            cur = acc
        else:
            cur.append(text)
    if cur: close()
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repos", required=True); ap.add_argument("--model", required=True)
    ap.add_argument("--dims", type=int, default=64)
    ap.add_argument("--out", default="public/search")
    a = ap.parse_args()
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)

    rows = []
    for name, repo, branch, files in SOURCES:
        for f in files:
            p = Path(a.repos) / repo / f
            if not p.exists(): print("missing", p); continue
            for head, anchor, text in passages(p.read_text()):
                rows.append(dict(p=name, h=head, t=text, u=f"{GH}/{repo}/blob/{branch}/{f}#{anchor}"))

    tok = Tokenizer.from_file(f"{a.model}-tokenizer.json")
    E = load_file(f"{a.model}-model.safetensors")["embeddings"].astype(np.float32)[:, : a.dims]
    ids = json.loads(Path(f"{a.model}-tokenizer.json").read_text())["model"]["vocab"]
    vocab = [t for t, _ in sorted(ids.items(), key=lambda kv: kv[1])]
    assert len(vocab) == len(E), (len(vocab), len(E))
    scale = np.abs(E).max() / 127
    Q = np.clip(np.round(E / scale), -127, 127).astype(np.int8)

    unk = ids["[UNK]"]
    def embed(text):
        seq = [i for i in tok.encode(text, add_special_tokens=False).ids if i != unk]
        v = Q[seq].astype(np.float32).mean(0)
        return v / (np.linalg.norm(v) + 1e-9)

    # The questions a passage answers are searched alongside it (doc2query), but
    # what the page quotes is always the passage itself, word for word.
    for e in json.loads((Path(__file__).parent / "expansions.json").read_text()):
        found = [r for r in rows if e["m"] in r["t"]]
        if len(found) != 1: print(f"  {len(found)} passages match {e['m']!r}")
        for r in found: r["q"] = e["q"]
    V = [embed(f"{r['p']}. {r['h']}. {r['t']}") for r in rows]
    P = np.clip(np.round(np.array(V) * 127), -127, 127).astype(np.int8)

    (out / "passages.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))
    (out / "passages.bin").write_bytes(P.tobytes())
    (out / "tokens.bin").write_bytes(Q.tobytes())
    (out / "vocab.txt").write_text("\n".join(vocab))
    print(len(rows), "passages;", {n: sum(r["p"] == n for r in rows) for n in dict.fromkeys(r["p"] for r in rows)})
    for f in sorted(out.iterdir()): print(f"  {f.name}: {f.stat().st_size/1024:.0f} KB")


main()
