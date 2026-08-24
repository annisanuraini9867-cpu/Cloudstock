# Konfigurasi koneksi database

import mysql.connector
from mysql.connector import Error

def get_db_connection():
    """
    Fungsi untuk membuat dan mengembalikan koneksi ke database MySQL.
    Sesuaikan host, user, password, dan database sesuai dengan lingkungan MySQL Anda.
    """
    try:
        connection = mysql.connector.connect(
            host='localhost',
            user='root',         # Default user MySQL (silakan sesuaikan jika berbeda)
            password='',         # Isi dengan password database Anda jika ada
            database='kasir_stok_db'
        )
        if connection.is_connected():
            return connection
    except Error as e:
        print(f"Error saat menghubungkan ke database: {e}")
        return None