"""Text normalization shared by indexing and search: lowercase, accents folded, short words and stopwords dropped,
a light plural stem so "procesos" finds "proceso" and "policies" finds "policy"."""

import re
import unicodedata

WORD = re.compile(r"[a-z0-9]+")
STOPWORDS = frozenset(
    "the and for with that this from are was were has have not but you your our can will how what when who which into about "
    "los las del una uno unos unas por para con que como cuando donde quien cual sus mas pero sin sobre este esta estos estas "
    "son ser hay fue han".split()
)
CHUNK_CHARS = 1200


def fold(text):
    return unicodedata.normalize("NFKD", text.lower()).encode("ascii", "ignore").decode("ascii")


def stem(word):
    if len(word) > 4 and word.endswith("ies"):
        return word[:-3] + "y"
    if len(word) > 4 and word.endswith("es") and word[-3] in "lrnsdz":
        return word[:-2]
    if len(word) > 3 and word.endswith("s") and not word.endswith("ss"):
        return word[:-1]
    return word


def terms(text):
    return [stem(word) for word in WORD.findall(fold(text)) if len(word) > 2 and word not in STOPWORDS]


def chunks(text):
    """Split by paragraphs into passages of about CHUNK_CHARS characters; a longer paragraph is cut."""
    parts, current = [], ""
    for paragraph in re.split(r"\n\s*\n", text.strip()):
        paragraph = paragraph.strip()
        while len(paragraph) > CHUNK_CHARS:
            if current:
                parts.append(current)
                current = ""
            parts.append(paragraph[:CHUNK_CHARS])
            paragraph = paragraph[CHUNK_CHARS:]
        if current and len(current) + len(paragraph) + 2 > CHUNK_CHARS:
            parts.append(current)
            current = ""
        current = f"{current}\n\n{paragraph}" if current else paragraph
    if current:
        parts.append(current)
    return [part for part in parts if part.strip()]
