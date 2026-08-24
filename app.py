import csv
import io
import os
from functools import wraps
from flask import Flask, render_template, request, jsonify, redirect, url_for, session, flash, Response, send_from_directory
from werkzeug.security import check_password_hash, generate_password_hash
from config import get_db_connection
import mysql.connector

app = Flask(__name__)
app.secret_key = 'ganti-dengan-secret-key-aman'


@app.route('/favicon.ico')
def favicon():
    """Menyajikan favicon SVG/PNG resmi saat membuka tab baru / shortcut browser"""
    return send_from_directory(
        os.path.join(app.root_path, 'static', 'img'),
        'favicon.svg',
        mimetype='image/svg+xml'
    )


@app.route('/apple-touch-icon.png')
def apple_touch_icon():
    """Menyajikan ikon homescreen / bookmark mobile"""
    return send_from_directory(
        os.path.join(app.root_path, 'static', 'img'),
        'apple-touch-icon.png',
        mimetype='image/png'
    )




def initialize_tables():
    ensure_user_table()
    ensure_barang_table()
    ensure_transaction_tables()


def ensure_user_table():
    conn = get_db_connection()
    if not conn:
        return False

    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(100) UNIQUE NOT NULL,
                email VARCHAR(150) UNIQUE NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                role VARCHAR(20) NOT NULL DEFAULT 'admin',
                last_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
                last_ip VARCHAR(50) DEFAULT NULL,
                is_logged_in TINYINT(1) DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """
        )
        cursor.execute("SHOW COLUMNS FROM users LIKE 'role'")
        if not cursor.fetchone():
            cursor.execute("ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'admin'")

        cursor.execute("SHOW COLUMNS FROM users LIKE 'last_seen'")
        if not cursor.fetchone():
            cursor.execute("ALTER TABLE users ADD COLUMN last_seen DATETIME DEFAULT CURRENT_TIMESTAMP")

        cursor.execute("SHOW COLUMNS FROM users LIKE 'last_ip'")
        if not cursor.fetchone():
            cursor.execute("ALTER TABLE users ADD COLUMN last_ip VARCHAR(50) DEFAULT NULL")

        cursor.execute("SHOW COLUMNS FROM users LIKE 'is_logged_in'")
        if not cursor.fetchone():
            cursor.execute("ALTER TABLE users ADD COLUMN is_logged_in TINYINT(1) DEFAULT 0")

        # Pastikan akun yang sudah ada otomatis menjadi Super Admin
        cursor.execute("UPDATE users SET role = 'admin' WHERE role IS NULL OR role = ''")
        conn.commit()
        return True
    except mysql.connector.Error:
        return False
    finally:
        cursor.close()
        conn.close()



def ensure_barang_table():
    conn = get_db_connection()
    if not conn:
        return False

    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS barang (
                id_barang INT AUTO_INCREMENT PRIMARY KEY,
                nama_barang VARCHAR(255) NOT NULL,
                kode_barang VARCHAR(100) NOT NULL,
                harga BIGINT NOT NULL,
                stok INT NOT NULL DEFAULT 0,
                stok_minimum INT NOT NULL DEFAULT 5,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """
        )
        cursor.execute("SHOW COLUMNS FROM barang LIKE 'stok_minimum'")
        if not cursor.fetchone():
            cursor.execute("ALTER TABLE barang ADD COLUMN stok_minimum INT NOT NULL DEFAULT 5")
        conn.commit()
        return True
    except mysql.connector.Error:
        return False
    finally:
        cursor.close()
        conn.close()


def ensure_transaction_tables():
    conn = get_db_connection()
    if not conn:
        return False

    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS transaksi (
                id_transaksi INT AUTO_INCREMENT PRIMARY KEY,
                total_harga BIGINT NOT NULL,
                metode_pembayaran VARCHAR(50) NOT NULL,
                bayar BIGINT NOT NULL,
                kembalian BIGINT NOT NULL,
                status VARCHAR(50) NOT NULL DEFAULT 'Selesai',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """
        )
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS detail_transaksi (
                id_detail INT AUTO_INCREMENT PRIMARY KEY,
                id_transaksi INT NOT NULL,
                id_barang INT NULL,
                nama_barang VARCHAR(255) NOT NULL,
                kode_barang VARCHAR(100) NULL,
                harga BIGINT NOT NULL,
                jumlah INT NOT NULL,
                subtotal BIGINT NOT NULL,
                FOREIGN KEY (id_transaksi) REFERENCES transaksi(id_transaksi) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """
        )

        existing_columns = get_detail_transaksi_columns(cursor)
        if 'id_barang' not in existing_columns:
            cursor.execute('ALTER TABLE detail_transaksi ADD COLUMN id_barang INT NULL')
        else:
            cursor.execute('ALTER TABLE detail_transaksi MODIFY COLUMN id_barang INT NULL')

        if 'nama_barang' not in existing_columns:
            cursor.execute("ALTER TABLE detail_transaksi ADD COLUMN nama_barang VARCHAR(255) NOT NULL DEFAULT ''")
        if 'kode_barang' not in existing_columns:
            cursor.execute('ALTER TABLE detail_transaksi ADD COLUMN kode_barang VARCHAR(100) NULL')
        if 'harga' not in existing_columns:
            cursor.execute('ALTER TABLE detail_transaksi ADD COLUMN harga BIGINT NOT NULL DEFAULT 0')
        if 'jumlah' not in existing_columns:
            cursor.execute('ALTER TABLE detail_transaksi ADD COLUMN jumlah INT NOT NULL DEFAULT 0')
        if 'subtotal' not in existing_columns:
            cursor.execute('ALTER TABLE detail_transaksi ADD COLUMN subtotal BIGINT NOT NULL DEFAULT 0')

        existing_transaksi_columns = get_transaksi_columns(cursor)
        if 'tanggal' not in existing_transaksi_columns:
            cursor.execute("ALTER TABLE transaksi ADD COLUMN tanggal DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP")
        if 'status' not in existing_transaksi_columns:
            cursor.execute("ALTER TABLE transaksi ADD COLUMN status VARCHAR(50) NOT NULL DEFAULT 'Selesai'")
        else:
            cursor.execute("ALTER TABLE transaksi MODIFY COLUMN status VARCHAR(50) NOT NULL DEFAULT 'Selesai'")

        conn.commit()
        return True
    except mysql.connector.Error:
        return False
    finally:
        cursor.close()
        conn.close()


def detail_transaksi_has_column(cursor, column_name):
    cursor.execute("SHOW COLUMNS FROM detail_transaksi LIKE %s", (column_name,))
    return cursor.fetchone() is not None


def get_detail_transaksi_columns(cursor):
    cursor.execute("SHOW COLUMNS FROM detail_transaksi")
    return [row[0] for row in cursor.fetchall()]


def get_transaksi_columns(cursor):
    cursor.execute("SHOW COLUMNS FROM transaksi")
    return [row[0] for row in cursor.fetchall()]


from decimal import Decimal, InvalidOperation


def format_rupiah(amount):
    try:
        nilai = Decimal(str(amount or 0)).quantize(Decimal('0.00'))
    except (InvalidOperation, TypeError, ValueError):
        return '0,00'

    sign = '-' if nilai < 0 else ''
    nilai_abs = abs(nilai)
    integer_part, decimal_part = f'{nilai_abs:.2f}'.split('.')
    integer_grouped = '{:,}'.format(int(integer_part)).replace(',', '.')
    return f'{sign}{integer_grouped},{decimal_part}'


def login_required(view):
    @wraps(view)
    def wrapped_view(**kwargs):
        if 'user_id' not in session:
            return redirect(url_for('index'))
        return view(**kwargs)
    return wrapped_view


def role_required(allowed_roles):
    """Decorator untuk membatasi hak akses rute berdasarkan peran (admin, kasir, stok)"""
    def decorator(view):
        @wraps(view)
        def wrapped_view(**kwargs):
            if 'user_id' not in session:
                return redirect(url_for('index'))
            user_role = session.get('role', 'admin')
            if user_role not in allowed_roles:
                role_label = 'Super Admin' if user_role == 'admin' else ('Kasir' if user_role == 'kasir' else 'Petugas Stok')
                flash(f'Akses Terbatas: Peran Anda ({role_label}) tidak memiliki izin untuk membuka halaman tersebut.', 'error')
                if user_role == 'kasir':
                    return redirect(url_for('kasir_page'))
                elif user_role == 'stok':
                    return redirect(url_for('stok_page'))
                else:
                    return redirect(url_for('home'))
            return view(**kwargs)
        return wrapped_view
    return decorator

# =====================================================================
# RUTE NAVIGASI (RENDERING TEMPLATES)
# =====================================================================

@app.before_request
def update_user_activity():
    """Memperbarui waktu aktif dan status login pengguna secara real-time"""
    if 'user_id' in session and not request.path.startswith('/static'):
        try:
            conn = get_db_connection()
            if conn:
                cursor = conn.cursor()
                cursor.execute(
                    "UPDATE users SET last_seen = NOW(), last_ip = %s, is_logged_in = 1 WHERE id = %s",
                    (request.remote_addr, session['user_id'])
                )
                conn.commit()
                cursor.close()
                conn.close()
        except Exception:
            pass


@app.route('/')
def index():
    """Menampilkan halaman login"""
    if 'user_id' in session:
        role = session.get('role', 'admin')
        if role == 'kasir':
            return redirect(url_for('kasir_page'))
        elif role == 'stok':
            return redirect(url_for('stok_page'))
        return redirect(url_for('home'))
    return render_template('index.html')


@app.route('/login', methods=['POST'])
def login():
    username_or_email = request.form.get('username', '').strip()
    password = request.form.get('password', '')

    if not username_or_email or not password:
        flash('Masukkan username/email dan kata sandi.', 'error')
        return redirect(url_for('index'))

    ensure_user_table()
    conn = get_db_connection()
    if not conn:
        flash('Tidak dapat terhubung ke database.', 'error')
        return redirect(url_for('index'))

    cursor = conn.cursor(dictionary=True)
    try:
        query = "SELECT * FROM users WHERE username = %s OR email = %s"
        cursor.execute(query, (username_or_email, username_or_email))
        user = cursor.fetchone()

        if not user or not check_password_hash(user['password_hash'], password):
            flash('Username/email atau kata sandi salah.', 'error')
            return redirect(url_for('index'))

        session['user_id'] = user['id']
        session['username'] = user['username']
        user_role = user.get('role') or 'admin'
        session['role'] = user_role

        # Tandai akun sedang aktif (online)
        cursor.execute(
            "UPDATE users SET last_seen = NOW(), last_ip = %s, is_logged_in = 1 WHERE id = %s",
            (request.remote_addr, user['id'])
        )
        conn.commit()

        # Arahkan halaman sesuai peran
        if user_role == 'kasir':
            return redirect(url_for('kasir_page'))
        elif user_role == 'stok':
            return redirect(url_for('stok_page'))
        else:
            return redirect(url_for('home'))
    except mysql.connector.Error as err:
        flash(f'Error login: {err}', 'error')
        return redirect(url_for('index'))
    finally:
        cursor.close()
        conn.close()


@app.route('/register', methods=['GET', 'POST'])
def register():
    if request.method == 'GET':
        return render_template('register.html')

    username = request.form.get('username', '').strip()
    email = request.form.get('email', '').strip()
    password = request.form.get('password', '')
    confirm_password = request.form.get('confirm_password', '')
    role = request.form.get('role', 'kasir').strip().lower()

    if role not in ['admin', 'kasir', 'stok']:
        role = 'kasir'

    if not username or not email or not password or not confirm_password:
        flash('Semua kolom harus diisi.', 'error')
        return redirect(url_for('register'))

    if password != confirm_password:
        flash('Kata sandi dan konfirmasi tidak cocok.', 'error')
        return redirect(url_for('register'))

    if not ensure_user_table():
        flash('Tidak dapat mempersiapkan tabel pengguna.', 'error')
        return redirect(url_for('register'))

    conn = get_db_connection()
    if not conn:
        flash('Tidak dapat terhubung ke database.', 'error')
        return redirect(url_for('register'))

    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute('SELECT id FROM users WHERE username = %s OR email = %s', (username, email))
        if cursor.fetchone():
            flash('Username atau email sudah digunakan.', 'error')
            return redirect(url_for('register'))

        password_hash = generate_password_hash(password)
        cursor.execute(
            'INSERT INTO users (username, email, password_hash, role) VALUES (%s, %s, %s, %s)',
            (username, email, password_hash, role)
        )
        conn.commit()

        flash('Akun berhasil dibuat! Silakan masuk.', 'success')
        return redirect(url_for('index'))
    except mysql.connector.Error as err:
        flash(f'Error registrasi: {err}', 'error')
        return redirect(url_for('register'))
    finally:
        cursor.close()
        conn.close()


@app.route('/logout')
def logout():
    user_id = session.get('user_id')
    if user_id:
        try:
            conn = get_db_connection()
            if conn:
                cursor = conn.cursor()
                cursor.execute("UPDATE users SET is_logged_in = 0, last_seen = NOW() WHERE id = %s", (user_id,))
                conn.commit()
                cursor.close()
                conn.close()
        except Exception:
            pass
    session.clear()
    return redirect(url_for('index'))


@app.route('/home')
@login_required
def home():
    """Menampilkan halaman beranda setelah login dengan ringkasan statistik"""
    stats = {
        'total_sales_today': '0,00',
        'total_trx_today': 0,
        'total_products': 0,
        'low_stock_count': 0,
        'low_stock_items': [],
        'recent_transactions': []
    }

    conn = get_db_connection()
    if conn:
        cursor = conn.cursor(dictionary=True)
        try:
            # 1. Total penjualan & transaksi hari ini
            cursor.execute(
                """
                SELECT COUNT(*) AS total_trx, COALESCE(SUM(total_harga), 0) AS total_sales
                FROM transaksi
                WHERE DATE(tanggal) = CURDATE()
                """
            )
            today_data = cursor.fetchone()
            if today_data:
                stats['total_sales_today'] = format_rupiah(today_data['total_sales'])
                stats['total_trx_today'] = today_data['total_trx'] or 0

            # 2. Total barang aktif
            cursor.execute("SELECT COUNT(*) AS count FROM barang")
            prod_data = cursor.fetchone()
            if prod_data:
                stats['total_products'] = prod_data['count'] or 0

            # 3. Barang dengan stok menipis / habis (stok <= COALESCE(stok_minimum, 5))
            cursor.execute(
                """
                SELECT id_barang, nama_barang, kode_barang, harga, stok, COALESCE(stok_minimum, 5) AS stok_minimum
                FROM barang
                WHERE stok <= COALESCE(stok_minimum, 5)
                ORDER BY stok ASC
                LIMIT 8
                """
            )
            low_items = cursor.fetchall()
            for item in low_items:
                item['harga_formatted'] = format_rupiah(item['harga'])
                item['status_badge'] = 'Habis' if item['stok'] <= 0 else 'Menipis'
                item['badge_class'] = 'cancelled' if item['stok'] <= 0 else 'warning'
            stats['low_stock_items'] = low_items
            stats['low_stock_count'] = len(low_items)

            # 4. Transaksi terbaru (5 data)
            cursor.execute(
                """
                SELECT id_transaksi, total_harga, metode_pembayaran, status, tanggal
                FROM transaksi
                ORDER BY tanggal DESC
                LIMIT 5
                """
            )
            recent_rows = cursor.fetchall()
            recent_trxs = []
            for row in recent_rows:
                tgl = row.get('tanggal')
                date_str = tgl.strftime('%d %b %Y, %H:%M') if tgl else ''
                status = row.get('status') or 'Selesai'
                recent_trxs.append({
                    'id': row['id_transaksi'],
                    'date': date_str,
                    'total': format_rupiah(row['total_harga']),
                    'method': row['metode_pembayaran'],
                    'status': status,
                    'status_class': 'completed' if status == 'Selesai' else 'cancelled'
                })
            stats['recent_transactions'] = recent_trxs
        except mysql.connector.Error as err:
            print(f"Error fetching dashboard stats: {err}")
        finally:
            cursor.close()
            conn.close()

    return render_template(
        'home.html',
        username=session.get('username'),
        active_page='dashboard',
        stats=stats
    )


@app.route('/stok')
@login_required
@role_required(['admin', 'stok'])
def stok_page():
    """Menampilkan halaman manajemen stok barang"""
    return render_template('stok.html', username=session.get('username'), active_page='stok')


@app.route('/kasir')
@login_required
@role_required(['admin', 'kasir'])
def kasir_page():
    """Menampilkan halaman sistem kasir transaksi"""
    return render_template('kasir.html', username=session.get('username'), active_page='kasir')



@app.route('/riwayat')
@login_required
def riwayat_page():
    """Menampilkan halaman riwayat transaksi"""
    conn = get_db_connection()
    if not conn:
        flash('Tidak dapat terhubung ke database.', 'error')
        return render_template('riwayat.html', username=session.get('username'), active_page='riwayat', transactions=[], total_sales='0')

    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            "SELECT id_transaksi, total_harga, metode_pembayaran, status, tanggal "
            "FROM transaksi ORDER BY tanggal DESC LIMIT 100"
        )
        rows = cursor.fetchall()
        transactions = []
        total_sales_amount = 0
        for row in rows:
            created_at = row.get('tanggal') or row.get('created_at')
            if created_at is None:
                date_text = ''
                time_text = ''
            else:
                date_text = created_at.strftime('%d %b %Y')
                time_text = created_at.strftime('%H:%M:%S')

            status = row.get('status') or 'Selesai'
            total_sales_amount += float(row['total_harga'] or 0)
            transactions.append({
                'id': row['id_transaksi'],
                'date': date_text,
                'time': time_text,
                'total': format_rupiah(row['total_harga']),
                'method': row['metode_pembayaran'],
                'status': status,
                'status_class': 'completed' if status == 'Selesai' else 'cancelled'
            })
        total_sales = format_rupiah(total_sales_amount)
        return render_template('riwayat.html', username=session.get('username'), active_page='riwayat', transactions=transactions, total_sales=total_sales)
    except mysql.connector.Error as err:
        flash(f'Gagal memuat riwayat transaksi: {err}', 'error')
        return render_template('riwayat.html', username=session.get('username'), active_page='riwayat', transactions=[], total_sales='0')
    finally:
        cursor.close()
        conn.close()


@app.route('/transaksi/<int:trx_id>')
@login_required
def transaksi_detail(trx_id):
    """Menampilkan halaman detail transaksi"""
    conn = get_db_connection()
    if not conn:
        flash('Tidak dapat terhubung ke database.', 'error')
        return redirect(url_for('riwayat_page'))

    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            "SELECT * FROM transaksi WHERE id_transaksi = %s",
            (trx_id,)
        )
        trx = cursor.fetchone()
        if not trx:
            flash('Transaksi tidak ditemukan.', 'error')
            return redirect(url_for('riwayat_page'))

        cursor.execute(
            "SELECT nama_barang, kode_barang, harga, jumlah, subtotal "
            "FROM detail_transaksi WHERE id_transaksi = %s",
            (trx_id,)
        )
        items = cursor.fetchall()

        created_at = trx.get('tanggal') or trx.get('created_at')
        if created_at is None:
            created_date = ''
            created_time = ''
        else:
            created_date = created_at.strftime('%d %b %Y')
            created_time = created_at.strftime('%H:%M:%S')

        status = trx.get('status') or 'Selesai'

        transaction = {
            'id': trx['id_transaksi'],
            'date': created_date,
            'time': created_time,
            'total_harga': format_rupiah(trx['total_harga']),
            'bayar': format_rupiah(trx['bayar']),
            'kembalian': format_rupiah(trx['kembalian']),
            'metode_pembayaran': trx['metode_pembayaran'],
            'status': trx['status'],
            'status_class': 'completed' if trx['status'] == 'Selesai' else 'cancelled',
            'kasir': session.get('username', 'Kasir'),
            'item_count': len(items)
        }

        for item in items:
            item['harga'] = format_rupiah(item['harga'])
            item['subtotal'] = format_rupiah(item['subtotal'])

        return render_template(
            'transaksi_detail.html',
            username=session.get('username'),
            active_page='riwayat',
            show_action_tabs=False,
            hide_navbar_brand=True,
            show_back_button=True,
            transaction=transaction,
            items=items
        )
    except mysql.connector.Error as err:
        flash(f'Gagal menampilkan detail transaksi: {err}', 'error')
        return redirect(url_for('riwayat_page'))
    finally:
        cursor.close()
        conn.close()


@app.route('/pengguna')
@login_required
@role_required(['admin'])
def pengguna_page():
    """Halaman khusus Super Admin untuk memantau siapa saja pengguna yang aktif / online"""
    conn = get_db_connection()
    if not conn:
        flash('Tidak dapat terhubung ke database.', 'error')
        return render_template('pengguna.html', username=session.get('username'), active_page='pengguna', users=[], stats={})

    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("""
            SELECT id, username, email, role, created_at, last_seen, last_ip, is_logged_in,
                   TIMESTAMPDIFF(MINUTE, last_seen, NOW()) AS minutes_ago
            FROM users
            ORDER BY 
                CASE 
                    WHEN (is_logged_in = 1 AND (TIMESTAMPDIFF(MINUTE, last_seen, NOW()) <= 15 OR last_seen >= NOW() - INTERVAL 15 MINUTE)) THEN 1 
                    ELSE 2 
                END,
                last_seen DESC
        """)
        raw_users = cursor.fetchall()
        users = []
        online_count = 0
        admin_count = 0
        kasir_count = 0
        stok_count = 0

        for u in raw_users:
            min_ago = u.get('minutes_ago')
            if min_ago is None:
                min_ago = 9999

            is_active_now = (u.get('is_logged_in') == 1 and min_ago <= 15)
            if is_active_now:
                online_count += 1
                status_text = 'Sedang Aktif'
                status_class = 'online'
            else:
                status_class = 'offline'
                if min_ago < 60:
                    status_text = f'{min_ago} menit lalu'
                elif min_ago < 1440:
                    status_text = f'{min_ago // 60} jam lalu'
                else:
                    tgl_seen = u.get('last_seen')
                    status_text = tgl_seen.strftime('%d %b %Y, %H:%M') if tgl_seen else 'Belum pernah'

            role = u.get('role') or 'admin'
            if role == 'admin':
                admin_count += 1
                role_label = 'Super Admin'
                role_badge_class = 'role-admin'
            elif role == 'kasir':
                kasir_count += 1
                role_label = 'Petugas Kasir'
                role_badge_class = 'role-kasir'
            else:
                stok_count += 1
                role_label = 'Petugas Stok'
                role_badge_class = 'role-stok'

            tgl_created = u.get('created_at')
            created_str = tgl_created.strftime('%d %b %Y') if tgl_created else '-'

            users.append({
                'id': u['id'],
                'username': u['username'],
                'email': u['email'],
                'role': role,
                'role_label': role_label,
                'role_badge_class': role_badge_class,
                'is_online': is_active_now,
                'status_text': status_text,
                'status_class': status_class,
                'last_ip': u.get('last_ip') or '127.0.0.1',
                'created_at': created_str,
                'is_current_user': (u['id'] == session.get('user_id'))
            })

        user_stats = {
            'total_users': len(users),
            'online_users': online_count,
            'admin_count': admin_count,
            'kasir_count': kasir_count,
            'stok_count': stok_count
        }

        return render_template(
            'pengguna.html',
            username=session.get('username'),
            active_page='pengguna',
            users=users,
            stats=user_stats
        )
    except mysql.connector.Error as err:
        flash(f'Gagal memuat data pengguna: {err}', 'error')
        return render_template('pengguna.html', username=session.get('username'), active_page='pengguna', users=[], stats={})
    finally:
        cursor.close()
        conn.close()


@app.route('/api/users/<int:user_id>/role', methods=['PUT'])
@login_required
@role_required(['admin'])
def update_user_role(user_id):
    """Mengubah peran pengguna oleh Super Admin"""
    data = request.json or {}
    new_role = data.get('role', '').strip().lower()
    if new_role not in ['admin', 'kasir', 'stok']:
        return jsonify({"error": "Peran tidak valid. Pilih: admin, kasir, atau stok."}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({"error": "Tidak dapat terhubung ke database."}), 500

    cursor = conn.cursor()
    try:
        cursor.execute("UPDATE users SET role = %s WHERE id = %s", (new_role, user_id))
        conn.commit()
        if cursor.rowcount == 0:
            return jsonify({"error": "Pengguna tidak ditemukan."}), 404
        return jsonify({"message": f"Hak akses pengguna berhasil diubah menjadi '{new_role}'!"}), 200
    except mysql.connector.Error as err:
        return jsonify({"error": str(err)}), 500
    finally:
        cursor.close()
        conn.close()


@app.route('/api/users/<int:user_id>', methods=['DELETE'])
@login_required
@role_required(['admin'])
def delete_user(user_id):
    """Menghapus akun pengguna oleh Super Admin"""
    if user_id == session.get('user_id'):
        return jsonify({"error": "Anda tidak dapat menghapus akun Anda sendiri saat sedang aktif!"}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({"error": "Tidak dapat terhubung ke database."}), 500

    cursor = conn.cursor()
    try:
        cursor.execute("DELETE FROM users WHERE id = %s", (user_id,))
        conn.commit()
        if cursor.rowcount == 0:
            return jsonify({"error": "Pengguna tidak ditemukan."}), 404
        return jsonify({"message": "Akun pengguna berhasil dihapus dari sistem."}), 200
    except mysql.connector.Error as err:
        return jsonify({"error": str(err)}), 500
    finally:
        cursor.close()
        conn.close()


# =====================================================================
# ENDPOINT API - MANAJEMEN BARANG (CRUD)
# =====================================================================

@app.route('/api/barang', methods=['GET'])
def get_barang():
    """Mengambil semua daftar barang (bisa dicari berdasarkan nama/kode)"""
    search_query = request.args.get('search', '')
    conn = get_db_connection()
    if not conn:
        return jsonify({"message": "Database connection failed"}), 500
    
    cursor = conn.cursor(dictionary=True)
    try:
        if search_query:
            query = "SELECT * FROM barang WHERE nama_barang LIKE %s OR kode_barang LIKE %s"
            cursor.execute(query, (f"%{search_query}%", f"%{search_query}%"))
        else:
            query = "SELECT * FROM barang"
            cursor.execute(query)
        
        barang_list = cursor.fetchall()
        return jsonify(barang_list), 200
    except mysql.connector.Error as err:
        return jsonify({"error": str(err)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/barang', methods=['POST'])
def add_barang():
    """Menambah barang baru ke database"""
    data = request.json
    nama = data.get('nama_barang')
    kode = data.get('kode_barang')
    harga = data.get('harga')
    stok = data.get('stok')
    stok_min = data.get('stok_minimum', 5)

    if not all([nama, kode, harga, stok is not None]):
        return jsonify({"message": "Data tidak lengkap"}), 400

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        query = "INSERT INTO barang (nama_barang, kode_barang, harga, stok, stok_minimum) VALUES (%s, %s, %s, %s, %s)"
        cursor.execute(query, (nama, kode, harga, stok, stok_min))
        conn.commit()
        return jsonify({"message": "Barang berhasil ditambahkan!"}), 201
    except mysql.connector.Error as err:
        return jsonify({"error": str(err)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/barang/<int:id_barang>', methods=['PUT'])
def update_barang(id_barang):
    """Mengupdate data barang yang sudah ada"""
    data = request.json
    nama = data.get('nama_barang')
    kode = data.get('kode_barang')
    harga = data.get('harga')
    stok = data.get('stok')
    stok_min = data.get('stok_minimum')

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        query = """UPDATE barang 
                   SET nama_barang = %s, kode_barang = %s, harga = %s, stok = %s, stok_minimum = %s 
                   WHERE id_barang = %s"""
        cursor.execute(query, (nama, kode, harga, stok, stok_min, id_barang))
        conn.commit()
        return jsonify({"message": "Data barang berhasil diperbarui!"}), 200
    except mysql.connector.Error as err:
        return jsonify({"error": str(err)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/barang/<int:id_barang>', methods=['DELETE'])
def delete_barang(id_barang):
    """Menghapus barang dari database"""
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        query = "DELETE FROM barang WHERE id_barang = %s"
        cursor.execute(query, (id_barang,))
        conn.commit()
        return jsonify({"message": "Barang berhasil dihapus!"}), 200
    except mysql.connector.Error as err:
        return jsonify({"error": str(err)}), 500
    finally:
        cursor.close()
        conn.close()


@app.route('/api/barang/<int:id_barang>/restock', methods=['POST'])
def restock_barang(id_barang):
    """Menambah stok barang tertentu (Restock Cepat)"""
    data = request.json or {}
    jumlah_tambah = data.get('jumlah', 0)
    try:
        jumlah_tambah = int(jumlah_tambah)
    except (ValueError, TypeError):
        return jsonify({"error": "Jumlah stok harus berupa angka bulat positif."}), 400

    if jumlah_tambah <= 0:
        return jsonify({"error": "Jumlah restock harus lebih dari 0."}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({"error": "Tidak dapat terhubung ke database."}), 500

    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT stok, nama_barang FROM barang WHERE id_barang = %s", (id_barang,))
        barang = cursor.fetchone()
        if not barang:
            return jsonify({"error": "Barang tidak ditemukan."}), 404

        stok_baru = barang['stok'] + jumlah_tambah
        cursor.execute("UPDATE barang SET stok = %s WHERE id_barang = %s", (stok_baru, id_barang))
        conn.commit()

        return jsonify({
            "message": f"Stok '{barang['nama_barang']}' berhasil ditambah +{jumlah_tambah} (Total: {stok_baru})!",
            "stok_baru": stok_baru
        }), 200
    except mysql.connector.Error as err:
        return jsonify({"error": str(err)}), 500
    finally:
        cursor.close()
        conn.close()


@app.route('/api/transaksi/<int:id_transaksi>', methods=['DELETE'])
@login_required
def delete_transaksi(id_transaksi):
    """Menghapus transaksi dan detailnya dari database"""
    conn = get_db_connection()
    if not conn:
        return jsonify({"error": "Tidak dapat terhubung ke database."}), 500

    cursor = conn.cursor()
    try:
        query = "DELETE FROM transaksi WHERE id_transaksi = %s"
        cursor.execute(query, (id_transaksi,))
        conn.commit()
        if cursor.rowcount == 0:
            return jsonify({"error": "Transaksi tidak ditemukan."}), 404
        return jsonify({"message": "Transaksi berhasil dihapus!"}), 200
    except mysql.connector.Error as err:
        return jsonify({"error": str(err)}), 500
    finally:
        cursor.close()
        conn.close()


@app.route('/api/laporan/transaksi/export')
@login_required
def export_transaksi_csv():
    """Ekspor seluruh riwayat transaksi ke format CSV (kompatibel Microsoft Excel)"""
    conn = get_db_connection()
    if not conn:
        flash('Tidak dapat terhubung ke database.', 'error')
        return redirect(url_for('riwayat_page'))

    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("""
            SELECT id_transaksi, total_harga, metode_pembayaran, bayar, kembalian, status, tanggal 
            FROM transaksi 
            ORDER BY tanggal DESC
        """)
        rows = cursor.fetchall()

        output = io.StringIO()
        # Menambahkan UTF-8 BOM agar terbaca sempurna di Microsoft Excel
        output.write('\ufeff')
        writer = csv.writer(output, delimiter=';')
        writer.writerow(['ID Transaksi', 'Tanggal & Waktu', 'Total Harga (Rp)', 'Metode Pembayaran', 'Uang Diterima (Rp)', 'Uang Kembalian (Rp)', 'Status'])

        for row in rows:
            tgl = row.get('tanggal')
            tgl_str = tgl.strftime('%Y-%m-%d %H:%M:%S') if tgl else ''
            writer.writerow([
                f"#{row['id_transaksi']}",
                tgl_str,
                row['total_harga'],
                row['metode_pembayaran'],
                row['bayar'],
                row['kembalian'],
                row.get('status') or 'Selesai'
            ])

        csv_data = output.getvalue()
        return Response(
            csv_data,
            mimetype='text/csv',
            headers={'Content-Disposition': 'attachment; filename=Laporan_Transaksi_CloudStock.csv'}
        )
    except mysql.connector.Error as err:
        flash(f'Gagal mengekspor laporan: {err}', 'error')
        return redirect(url_for('riwayat_page'))
    finally:
        cursor.close()
        conn.close()


@app.route('/api/laporan/stok/export')
@login_required
@role_required(['admin', 'stok'])
def export_stok_csv():
    """Ekspor seluruh daftar inventaris stok barang ke format CSV"""
    conn = get_db_connection()
    if not conn:
        flash('Tidak dapat terhubung ke database.', 'error')
        return redirect(url_for('stok_page'))

    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT id_barang, kode_barang, nama_barang, harga, stok, COALESCE(stok_minimum, 5) AS stok_minimum FROM barang ORDER BY nama_barang ASC")
        rows = cursor.fetchall()

        output = io.StringIO()
        output.write('\ufeff')
        writer = csv.writer(output, delimiter=';')
        writer.writerow(['ID Barang', 'Kode Barcode', 'Nama Barang', 'Harga Satuan (Rp)', 'Stok Saat Ini', 'Batas Minimum Stok', 'Status Stok'])

        for row in rows:
            stok = row['stok']
            min_stok = row['stok_minimum']
            status_stok = 'Habis' if stok <= 0 else ('Menipis' if stok <= min_stok else 'Aman')
            writer.writerow([
                row['id_barang'],
                row['kode_barang'],
                row['nama_barang'],
                row['harga'],
                stok,
                min_stok,
                status_stok
            ])

        csv_data = output.getvalue()
        return Response(
            csv_data,
            mimetype='text/csv',
            headers={'Content-Disposition': 'attachment; filename=Laporan_Stok_Barang_CloudStock.csv'}
        )
    except mysql.connector.Error as err:
        flash(f'Gagal mengekspor stok: {err}', 'error')
        return redirect(url_for('stok_page'))
    finally:
        cursor.close()
        conn.close()


# =====================================================================
# ENDPOINT API - TRANSAKSI (SIMPAN & KURANGI STOK)
# =====================================================================

@app.route('/api/transaksi', methods=['POST'])
def create_transaksi():
    """
    Menyimpan transaksi baru, detail belanja, 
    dan secara otomatis mengurangi stok barang secara real-time.
    """
    data = request.json
    if not data:
        return jsonify({"error": "Data transaksi kosong."}), 400

    total_harga = data.get('total_harga')
    metode_pembayaran = data.get('metode_pembayaran', 'Tunai')
    bayar = data.get('bayar')
    kembalian = data.get('kembalian')
    items = data.get('items')  # List belanja: [{"id_barang": 1, "jumlah": 2, "subtotal": 29000}]

    if not items or total_harga is None or bayar is None:
        return jsonify({"error": "Data transaksi tidak valid atau keranjang kosong."}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({"error": "Tidak dapat terhubung ke database."}), 500

    cursor = conn.cursor()
    try:
        # Mulai transaction block untuk menjamin konsistensi data (ACID)
        conn.start_transaction()

        # 1. Simpan ke tabel Transaksi (Header)
        query_transaksi = """INSERT INTO transaksi (total_harga, metode_pembayaran, bayar, kembalian) 
                             VALUES (%s, %s, %s, %s)"""
        cursor.execute(query_transaksi, (total_harga, metode_pembayaran, bayar, kembalian))
        id_transaksi_baru = cursor.lastrowid

        detail_columns = get_detail_transaksi_columns(cursor)

        # 2. Iterasi setiap barang yang dibeli untuk dimasukkan ke Detail dan mengurangi Stok
        for item in items:
            id_barang = item.get('id_barang')
            nama_barang = item.get('nama_barang')
            kode_barang = item.get('kode_barang')
            harga = item.get('harga')
            jumlah_beli = item.get('jumlah')
            subtotal = item.get('subtotal')

            if harga is None or jumlah_beli is None or subtotal is None:
                raise Exception('Data item transaksi tidak valid.')

            # Jika id_barang tidak ada, coba cari berdasarkan kode_barang atau nama_barang
            if (id_barang is None or id_barang == 0) and kode_barang:
                cursor.execute("SELECT id_barang, stok, nama_barang FROM barang WHERE kode_barang = %s LIMIT 1", (kode_barang,))
                res_lookup = cursor.fetchone()
                if res_lookup:
                    id_barang = res_lookup[0]

            if id_barang is not None and id_barang != 0 and 'id_barang' in detail_columns:
                cursor.execute("SELECT stok, nama_barang FROM barang WHERE id_barang = %s", (id_barang,))
                res_barang = cursor.fetchone()
                if res_barang:
                    stok_sekarang, nama_barang_db = res_barang[0], res_barang[1]
                    if stok_sekarang < jumlah_beli:
                        raise Exception(f"Stok untuk '{nama_barang_db}' tidak mencukupi (Tersisa: {stok_sekarang})")

                    query_update_stok = "UPDATE barang SET stok = stok - %s WHERE id_barang = %s"
                    cursor.execute(query_update_stok, (jumlah_beli, id_barang))

            insert_columns = ['id_transaksi']
            insert_values = [id_transaksi_baru]
            if 'id_barang' in detail_columns:
                insert_columns.append('id_barang')
                insert_values.append(id_barang if (id_barang and id_barang != 0) else None)
            if 'nama_barang' in detail_columns:
                insert_columns.append('nama_barang')
                insert_values.append(nama_barang or '')
            if 'kode_barang' in detail_columns:
                insert_columns.append('kode_barang')
                insert_values.append(kode_barang)
            if 'harga' in detail_columns:
                insert_columns.append('harga')
                insert_values.append(harga)
            if 'jumlah' in detail_columns:
                insert_columns.append('jumlah')
                insert_values.append(jumlah_beli)
            if 'subtotal' in detail_columns:
                insert_columns.append('subtotal')
                insert_values.append(subtotal)

            column_list = ', '.join(insert_columns)
            placeholder_list = ', '.join(['%s'] * len(insert_values))
            query_detail = f"INSERT INTO detail_transaksi ({column_list}) VALUES ({placeholder_list})"
            cursor.execute(query_detail, tuple(insert_values))

        conn.commit()
        return jsonify({
            "message": "Transaksi berhasil disimpan!", 
            "id_transaksi": id_transaksi_baru,
            "total_harga": format_rupiah(total_harga),
            "bayar": format_rupiah(bayar),
            "kembalian": format_rupiah(kembalian),
            "metode_pembayaran": metode_pembayaran
        }), 201

    except Exception as e:
        # Jika ada error atau stok kurang di tengah jalan, batalkan semua operasi database di atas
        conn.rollback()
        return jsonify({"error": str(e)}), 400
    finally:
        cursor.close()
        conn.close()


if __name__ == '__main__':
    # Inisialisasi tabel saat dijalankan secara langsung
    initialize_tables()
    # Jalankan server lokal di port 5000 dengan mode debug aktif
    app.run(debug=True, port=5000)