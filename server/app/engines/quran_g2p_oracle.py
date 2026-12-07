from __future__ import annotations

from typing import Any


class QuranG2POracle:
    """
    Lightweight, zero-GPU classical Tajweed rule oracle powered by
    Quran-Lab/quran-g2p (TextBank / AyahRef) and Quran-Lab/quran-p2g (convert).
    """

    def __init__(self) -> None:
        self._g2p_available = False
        self._p2g_available = False
        self._text_bank: Any = None
        self._ayah_ref_cls: Any = None
        self._p2g_convert: Any = None
        self._load()

    def _load(self) -> None:
        try:
            import quran_g2p  # type: ignore

            self._text_bank = getattr(quran_g2p, "TextBank", None)
            self._ayah_ref_cls = getattr(quran_g2p, "AyahRef", None)
            if callable(self._text_bank):
                self._text_bank = self._text_bank()
            self._g2p_available = self._text_bank is not None
        except Exception:
            self._g2p_available = False

        try:
            import quran_p2g  # type: ignore

            self._p2g_convert = getattr(quran_p2g, "convert", None)
            self._p2g_available = callable(self._p2g_convert)
        except Exception:
            self._p2g_available = False

    @property
    def status(self) -> str:
        return "ready" if self._g2p_available else "unavailable"

    @property
    def p2g_status(self) -> str:
        return "ready" if self._p2g_available else "unavailable"

    def get_ayah_oracle(self, surah: int, ayah: int) -> dict[str, Any]:
        """
        Returns the expected phone sequence with per-phone rule_provenance,
        tafkheem rank, ghunna grade, qalqalah class, and allowed madd length ranges.
        """
        if not self._g2p_available or self._text_bank is None:
            return {
                "ok": False,
                "status": "unavailable",
                "surah": surah,
                "ayah": ayah,
                "phones": [],
                "error": "quran-g2p package is not installed in this environment.",
            }

        ref = (
            self._ayah_ref_cls(surah=surah, ayah=ayah)
            if self._ayah_ref_cls is not None
            else (surah, ayah)
        )
        raw_phones = self._text_bank.get_phones(ref) if hasattr(self._text_bank, "get_phones") else self._text_bank[ref]

        phones: list[dict[str, Any]] = []
        for idx, p in enumerate(raw_phones or []):
            if isinstance(p, dict):
                phones.append(
                    {
                        "index": idx,
                        "phone": p.get("phone") or p.get("symbol") or str(p),
                        "rule_provenance": p.get("rule_provenance"),
                        "tafkheem": p.get("tafkheem"),
                        "ghunna": p.get("ghunna"),
                        "qalqalah": p.get("qalqalah"),
                        "madd_range": p.get("madd_range") or p.get("madd"),
                    }
                )
            else:
                phones.append(
                    {
                        "index": idx,
                        "phone": getattr(p, "phone", getattr(p, "symbol", str(p))),
                        "rule_provenance": getattr(p, "rule_provenance", None),
                        "tafkheem": getattr(p, "tafkheem", None),
                        "ghunna": getattr(p, "ghunna", None),
                        "qalqalah": getattr(p, "qalqalah", None),
                        "madd_range": getattr(p, "madd_range", getattr(p, "madd", None)),
                    }
                )

        return {
            "ok": True,
            "status": "ready",
            "surah": surah,
            "ayah": ayah,
            "phoneCount": len(phones),
            "phones": phones,
        }

    def grade_phonemes_with_p2g(
        self,
        *,
        surah: int,
        from_ayah: int,
        to_ayah: int,
        predicted_phonemes: list[str] | None,
        expected_words: list[str],
    ) -> dict[str, Any] | None:
        """
        Passes predicted phoneme sequences through quran_p2g.convert(...) to classify
        each word as match, deviant (tajweed / harakat / letters), or deleted,
        and reconstructs the Uthmani text of what was recited.
        """
        if not predicted_phonemes or not self._p2g_available or self._p2g_convert is None:
            return None

        result = self._p2g_convert(
            predicted_phonemes,
            surah=surah,
            from_ayah=from_ayah,
            to_ayah=to_ayah,
        )
        if isinstance(result, dict):
            reconstructed_text = result.get("text") or " ".join(expected_words)
            words = result.get("words") or []
        else:
            reconstructed_text = getattr(result, "text", None) or " ".join(expected_words)
            words = getattr(result, "words", []) or []

        normalized_words: list[dict[str, Any]] = []
        for idx, w in enumerate(words):
            if isinstance(w, dict):
                status = w.get("status", "match")
                category = w.get("category") or w.get("error_category")
                expected_w = w.get("expected") or (expected_words[idx] if idx < len(expected_words) else "")
                observed_w = w.get("observed") or w.get("text") or ""
            else:
                status = getattr(w, "status", "match")
                category = getattr(w, "category", getattr(w, "error_category", None))
                expected_w = getattr(w, "expected", expected_words[idx] if idx < len(expected_words) else "")
                observed_w = getattr(w, "observed", getattr(w, "text", ""))
            normalized_words.append(
                {
                    "wordIndex0": idx,
                    "status": status,  # match | deviant | deleted
                    "category": category,  # tajweed | harakat | letters | None
                    "expected": expected_w,
                    "observed": observed_w,
                }
            )

        return {
            "text": reconstructed_text,
            "words": normalized_words,
        }


oracle = QuranG2POracle()
