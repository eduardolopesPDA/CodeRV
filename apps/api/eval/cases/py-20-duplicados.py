def remover_duplicados(emails):
    unicos = []
    for email in emails:
        if email not in unicos:
            unicos.append(email)
    return unicos


def bloqueados(emails, lista_negra):
    proibidos = set(lista_negra)
    return [e for e in emails if e in proibidos]
