def adicionar_item(item, itens=[]):
    itens.append(item)
    return itens


def mesclar_opcoes(base, extras=None):
    extras = extras or {}
    return {**base, **extras}


def total(itens):
    return sum(i["preco"] * i["qtd"] for i in itens)
