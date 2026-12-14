import re
import unicodedata

# Letras latinas que o NFKD não decompõe em letra + acento.
_TRANSLITERACAO = str.maketrans(
    {"ß": "ss", "ø": "o", "Ø": "O", "ł": "l", "Ł": "L", "đ": "d", "Đ": "D", "æ": "ae", "Æ": "AE", "œ": "oe", "Œ": "OE"}
)


def slugify(texto: str, max_len: int = 60) -> str:
    """Converte um título em slug de URL: "Ação & Reação!" -> "acao-reacao".

    Letras de outras escritas (grego, cirílico, CJK) são descartadas; um título só
    com elas vira "", e quem chama decide o que usar no lugar.
    """
    latino = unicodedata.normalize("NFKD", texto.translate(_TRANSLITERACAO))
    sem_acento = latino.encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-z0-9]+", "-", sem_acento.lower()).strip("-")
    return slug[:max_len].rstrip("-")
