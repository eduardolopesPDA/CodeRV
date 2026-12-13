import json


def carregar_config(caminho):
    try:
        arquivo = open(caminho)
        return json.load(arquivo)
    except Exception:
        pass


def salvar_config(caminho, dados):
    with open(caminho, "w", encoding="utf-8") as arquivo:
        json.dump(dados, arquivo, ensure_ascii=False, indent=2)
