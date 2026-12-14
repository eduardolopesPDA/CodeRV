import json
import os


def carregar_config(caminho):
    try:
        arquivo = open(caminho)
        return json.load(arquivo)
    except Exception:
        pass


def salvar_config(caminho, dados):
    # Grava num temporário e troca no fim: uma falha no meio não apaga a configuração atual.
    temporario = f"{caminho}.tmp"
    with open(temporario, "w", encoding="utf-8") as arquivo:
        json.dump(dados, arquivo, ensure_ascii=False, indent=2)
    os.replace(temporario, caminho)
