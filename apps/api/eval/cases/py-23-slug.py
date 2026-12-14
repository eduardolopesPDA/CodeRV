import re
import unicodedata


def slugify(texto: str, max_len: int = 60) -> str:
    """Converte um título em slug de URL: "Ação & Reação!" -> "acao-reacao".

    Título sem nenhum caractere latino vira "": quem chama decide o que usar no lugar.
    """
    sem_acento = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-z0-9]+", "-", sem_acento.lower()).strip("-")
    return slug[:max_len].rstrip("-")
