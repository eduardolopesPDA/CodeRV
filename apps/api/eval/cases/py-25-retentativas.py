import time
from typing import Callable, TypeVar

T = TypeVar("T")


def com_retentativas(
    operacao: Callable[[], T],
    tentativas: int = 3,
    espera_inicial: float = 0.5,
    erros: tuple[type[Exception], ...] = (ConnectionError, TimeoutError),
) -> T:
    """Repete a operação em erros transitórios, dobrando a espera a cada falha."""
    if tentativas < 1:
        raise ValueError("tentativas deve ser pelo menos 1")
    espera = espera_inicial
    for tentativa in range(1, tentativas + 1):
        try:
            return operacao()
        except erros:
            if tentativa == tentativas:
                raise
            time.sleep(espera)
            espera *= 2
    raise AssertionError("inalcançável: o laço sempre retorna ou relança")
