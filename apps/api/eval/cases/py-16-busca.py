import sqlite3


def buscar_por_nome(conn: sqlite3.Connection, nome: str):
    cursor = conn.cursor()
    cursor.execute(f"SELECT id, nome FROM clientes WHERE nome = '{nome}'")
    return cursor.fetchall()


def buscar_por_id(conn: sqlite3.Connection, cliente_id: int):
    cursor = conn.cursor()
    cursor.execute("SELECT id, nome FROM clientes WHERE id = ?", (cliente_id,))
    return cursor.fetchone()
