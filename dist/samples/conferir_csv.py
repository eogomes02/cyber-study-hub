"""Cyber Study Hub. Exercício offline de validação de eventos fictícios.

Guarde o arquivo python-qualidade-csv.csv na mesma pasta deste programa.
Use Python 3.8 ou posterior. O programa só lê a amostra e imprime o resumo.
"""

import csv
from collections import Counter
from datetime import datetime
from pathlib import Path


def avaliar(campos):
    """Devolve um motivo de rejeição ou uma string vazia para uma linha válida."""
    if len(campos) != 4:
        return "quantidade de campos diferente de quatro"
    identificador, hora, conta, tipo = campos
    try:
        # strptime aceita algumas horas com um único dígito. O contrato exige dois.
        valor = datetime.strptime(hora, "%H:%M")
        if valor.strftime("%H:%M") != hora:
            return "formato diferente de HH:MM"
    except ValueError:
        return "horário inválido"
    if not conta.strip():
        return "conta vazia"
    if tipo not in {"ok", "falha"}:
        return "tipo desconhecido"
    return ""


def contar(linhas):
    contagem = Counter()
    rejeicoes = []
    total = 0
    for numero, campos in enumerate(linhas, start=2):
        total += 1
        motivo = avaliar(campos)
        if motivo:
            nome = campos[0] if campos else "linha " + str(numero)
            rejeicoes.append((nome, motivo))
        else:
            contagem[campos[3]] += 1
    assert sum(contagem.values()) + len(rejeicoes) == total
    return contagem, rejeicoes


def main():
    amostra = Path(__file__).with_name("python-qualidade-csv.csv")
    if not amostra.is_file():
        raise SystemExit("Salve o CSV do laboratório na mesma pasta do programa.")
    with amostra.open(encoding="utf-8-sig", newline="") as arquivo:
        leitor = csv.reader(arquivo)
        if next(leitor, []) != ["ID", "Hora", "Conta", "Tipo"]:
            raise SystemExit("Confira o cabeçalho e o separador do CSV da aula.")
        contagem, rejeicoes = contar(leitor)

    for nome, motivo in rejeicoes:
        print(nome, "—", motivo)
    print("Sucessos", contagem["ok"])
    print("Falhas válidas", contagem["falha"])
    print("Rejeições", len(rejeicoes))


if __name__ == "__main__":
    main()

