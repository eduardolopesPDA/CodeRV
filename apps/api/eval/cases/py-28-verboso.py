def pares(numeros: list[int]) -> list[int]:
    resultado = []
    for numero in numeros:
        if numero % 2 == 0:
            resultado.append(numero)
    return resultado


def contar_por_tamanho(palavras: list[str]) -> dict[int, int]:
    contagem = {}
    for palavra in palavras:
        tamanho = len(palavra)
        if tamanho in contagem:
            contagem[tamanho] = contagem[tamanho] + 1
        else:
            contagem[tamanho] = 1
    return contagem


def positivo(valor: float) -> bool:
    if valor > 0:
        return True
    else:
        return False
