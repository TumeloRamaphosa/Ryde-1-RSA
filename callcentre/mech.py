"""Company mechs: each one answers from its own approved facts, word for word.

No model writes these answers. A question either matches an approved fact or the mech says a person will answer.
That is what stops a sales character inventing prices, promises or partnerships.
"""
from __future__ import annotations

import json
import math
import re
import sys
from pathlib import Path

import intake

NO_ANSWER = "I don't have an approved answer to that. Would you like to leave your question for a person on our team?"
STOP = set("a an the is are am was be do does did i i'm im me my we our us you your yours it its this that these those to of in on "
           "at for with and or so can could would will shall please tell about what who how which hi hello hey there "
           "have has any some just also from".split())
ENQUIRY = re.compile(r"\b(enquir\w*|inquir\w*|quote|quotation|order|buy|purchase|sign up|get started|work with you|place a request|"
                     r"make a request|leave (?:a|my) (?:message|question|details)|contact me|call me back|book a)\b", re.I)
PRICE = re.compile(r"\b(price|prices|pricing|cost|costs|charge|fee|fees|how much|discount)\b", re.I)
YES = re.compile(r"^\s*(yes|yeah|yep|sure|ok|okay|please|please do|yes please|go ahead)\b[\s.!]*$", re.I)


def words(t: str) -> list[str]:
    out = []
    for w in re.findall(r"[^\W_]+(?:'[^\W_]+)?", t.lower().replace("\u2019", "'")):
        if w not in STOP:
            out.append(re.sub(r"(ing|ed|es|s)$", "", w) if len(w) > 4 else w)
    return out


class Mech:
    def __init__(self, raw: dict) -> None:
        self.id, self.name, self.company = raw["id"], raw["name"], raw["company"]
        if not re.fullmatch(r"[a-z0-9-]{1,40}", self.id):
            raise ValueError("id may only use a-z, 0-9 and -")
        if raw.get("cleared") is not True:
            raise ValueError("not cleared: set cleared to true only after the register says so")
        self.greeting, self.test = raw["greeting"], bool(raw.get("test_version"))
        if not re.search(r"\bAI\b", self.greeting):
            raise ValueError("the greeting must say it is an AI")
        self.suggestions = [str(s)[:80] for s in raw.get("suggestions", [])][:6]
        self.facts = raw["facts"]
        for f in self.facts:
            if not (f.get("answer") and f.get("ask") and f.get("source") and f.get("approved_by")):
                raise ValueError(f"fact {f.get('id')}: needs ask, answer, source and approved_by")
            if f["approved_by"] == "PLACEHOLDER" and not self.test:
                raise ValueError(f"fact {f.get('id')}: placeholder facts are only for a test_version")
        self.phrases = [(f, p, words(p)) for f in self.facts for p in f["ask"]]
        docs = [set(w) for _, _, w in self.phrases]
        self.idf = {w: 1 + math.log(len(docs) / sum(w in d for d in docs)) for d in docs for w in d}
        self.unknown = 1 + math.log(len(docs) + 1)

    def find(self, text: str) -> dict | None:
        """The one fact this question is clearly about, else None. Both sides must mostly overlap, so
        'does the red armadillo sell weapons' doesn't get the answer to 'what is the red armadillo'."""
        plain = re.sub(r"[^\w ]", "", text.lower()).strip()
        q = set(words(text))
        weight = lambda ws: sum(self.idf.get(w, self.unknown) for w in ws)  # noqa: E731
        best, second = (0.0, None), 0.0
        for f, phrase, p in self.phrases:
            if plain == re.sub(r"[^\w ]", "", phrase.lower()):
                return f
            both = q & set(p)
            score = min(weight(both) / weight(p), weight(both) / weight(q)) if both else 0.0
            if score > best[0]:
                if best[1] is not f:
                    second = best[0]
                best = (score, f)
            elif f is not best[1]:
                second = max(second, score)
        return best[1] if best[0] >= 0.6 and best[0] - second >= 0.1 else None

    def lines(self) -> list[str]:
        """Everything this mech can say in its own words, so its voice can be prepared in advance."""
        return [self.greeting, NO_ANSWER, *(f["answer"] for f in self.facts)]

    def public(self) -> dict:
        return {"id": self.id, "name": self.name, "company": self.company, "greeting": self.greeting,
                "suggestions": self.suggestions, "test_version": self.test}


def turn(m: Mech, text: str, offered: bool = False) -> dict:
    """{"reply", "do": "answer" | "enquiry" | "person", "fact": id or None}"""
    if intake.WANTS_PERSON.search(text):
        return {"reply": intake.words(["person"]), "say": ["person"], "do": "person", "fact": None}
    if intake.is_question(text) and re.search(r"\bare you\b.*\b(real|human|person|ai|robot|bot)\b", text, re.I):
        return {"reply": intake.LINES["ai"], "say": ["ai"], "do": "answer", "fact": "ai"}
    if PRICE.search(text):  # before anything else could answer it, and even if a fact mentions money
        return {"reply": intake.LINES["price"] + " Would you like to make an enquiry?", "say": ["price"], "do": "offer", "fact": None}
    f = m.find(text)
    if f:
        return {"reply": f["answer"], "say": [], "do": "answer", "fact": f.get("id"), "source": f["source"]}
    if ENQUIRY.search(text) or (offered and YES.search(text)):
        return {"reply": intake.LINES["q_goals"], "say": ["q_goals"], "do": "enquiry", "fact": None}
    return {"reply": NO_ANSWER, "say": [], "do": "offer", "fact": None}


def load(folders: list[Path]) -> dict[str, Mech]:
    """Later folders win, so a private profile replaces the public sample. A bad profile is skipped, loudly."""
    found: dict[str, Mech] = {}
    for d in folders:
        for f in sorted(d.glob("*.json")) if d.is_dir() else []:
            try:
                m = Mech(json.loads(f.read_text()))
                if m.id != f.stem:
                    raise ValueError("the file name must match the id")
                found[m.id] = m
            except (OSError, ValueError, KeyError, TypeError) as e:
                # a private profile that fails must not leave the sample answering in its place
                found.pop(f.stem, None)
                print(f"mech {f.name} not loaded: {e}", file=sys.stderr)
    return found
