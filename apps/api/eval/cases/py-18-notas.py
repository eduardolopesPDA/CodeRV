def media(notas):
    total = sum(notas)
    return total / len(notas)


def media_segura(notas):
    if not notas:
        return 0.0
    return sum(notas) / len(notas)


def aprovado(notas, corte=6.0):
    return media(notas) >= corte
