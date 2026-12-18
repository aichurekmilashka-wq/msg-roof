#!/usr/bin/env bash
set -u

cd "$(dirname "$0")" || exit 1

VENV_DIR=".venv-mac"
REQ_FILE="requirements.txt"
PKG_URL="https://www.python.org/ftp/python/3.12.8/python-3.12.8-macos11.pkg"
PKG_TMP="/tmp/python-3.12.8-macos11.pkg"

echo "=========================================="
echo "  Запуск сайта МС37 (macOS)"
echo "=========================================="
echo "Папка проекта: $(pwd)"
echo "Архитектура: $(uname -m), macOS: $(sw_vers -productVersion 2>/dev/null || echo 'неизвестна')"
echo ""

# Проверка, что Python существует, не является заглушкой Xcode и версии >= 3.12
is_good_python() {
    local py_bin="$1"
    [ -x "$py_bin" ] || return 1

    # На macOS /usr/bin/python3 без Command Line Tools открывает окно установки Xcode
    if [ "$py_bin" = "/usr/bin/python3" ]; then
        xcode-select -p >/dev/null 2>&1 || return 1
    fi

    "$py_bin" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 12) else 1)' >/dev/null 2>&1
}

find_system_python() {
    local candidates=(
        "$(command -v python3.13 2>/dev/null || true)"
        "$(command -v python3.12 2>/dev/null || true)"
        "/Library/Frameworks/Python.framework/Versions/3.13/bin/python3"
        "/Library/Frameworks/Python.framework/Versions/3.12/bin/python3"
        "/usr/local/bin/python3.13"
        "/usr/local/bin/python3.12"
        "/usr/local/bin/python3"
        "/opt/homebrew/bin/python3.13"
        "/opt/homebrew/bin/python3.12"
        "/opt/homebrew/bin/python3"
        "$(command -v python3 2>/dev/null || true)"
    )

    for cand in "${candidates[@]}"; do
        if [ -n "$cand" ] && is_good_python "$cand"; then
            echo "$cand"
            return 0
        fi
    done
    return 1
}

ensure_uv() {
    export PATH="$HOME/.local/bin:$HOME/.cargo/bin:$PATH"
    if command -v uv >/dev/null 2>&1; then
        return 0
    fi
    echo "-> Пробую установить автономный менеджер Python (uv) без прав администратора..."
    if curl -LsSf https://astral.sh/uv/install.sh | sh; then
        export PATH="$HOME/.local/bin:$HOME/.cargo/bin:$PATH"
        command -v uv >/dev/null 2>&1 && return 0
    fi
    return 1
}

install_pkg_python() {
    echo ""
    echo "-> Скачиваю официальный установщик Python 3.12 (поддерживает macOS 10.9+)..."
    curl -L --fail -o "$PKG_TMP" "$PKG_URL" || return 1
    echo "-> Для установки Python 3.12 потребуется ввести пароль от вашего Mac:"
    sudo installer -pkg "$PKG_TMP" -target / || return 1
    rm -f "$PKG_TMP"
    is_good_python "/Library/Frameworks/Python.framework/Versions/3.12/bin/python3"
}

# 1. Готовим виртуальное окружение .venv-mac
if [ ! -x "$VENV_DIR/bin/python" ] || ! is_good_python "$VENV_DIR/bin/python"; then
    rm -rf "$VENV_DIR"

    SYS_PY="$(find_system_python || true)"
    if [ -n "$SYS_PY" ]; then
        echo "-> Найден подходящий Python: $SYS_PY"
        "$SYS_PY" -m venv "$VENV_DIR" || {
            echo "Ошибка создания виртуального окружения."
            exit 1
        }
    else
        echo "-> Подходящий Python (3.12+) не найден. Выполняю автоматическую установку..."
        if ensure_uv && uv python install 3.12 && uv venv "$VENV_DIR" --python 3.12; then
            echo "-> Python 3.12 и окружение успешно установлены через uv."
        elif install_pkg_python; then
            echo "-> Python 3.12 установлен через официальный установщик."
            "/Library/Frameworks/Python.framework/Versions/3.12/bin/python3" -m venv "$VENV_DIR" || exit 1
        else
            echo ""
            echo "ОШИБКА: Не удалось автоматически установить Python 3.12."
            echo "Установите Python 3.12 вручную с https://www.python.org/downloads/macos/ и запустите скрипт снова."
            exit 1
        fi
    fi
fi

VENV_PY="$VENV_DIR/bin/python"

# 2. Устанавливаем зависимости, если Django или Pillow ещё не установлены
if ! "$VENV_PY" -c "import django, PIL" >/dev/null 2>&1; then
    echo "-> Устанавливаю зависимости из $REQ_FILE..."
    if command -v uv >/dev/null 2>&1; then
        uv pip install --python "$VENV_PY" -r "$REQ_FILE" || "$VENV_PY" -m pip install --upgrade pip && "$VENV_PY" -m pip install -r "$REQ_FILE"
    else
        "$VENV_PY" -m pip install --upgrade pip
        "$VENV_PY" -m pip install -r "$REQ_FILE"
    fi
fi

# 3. Применяем миграции базы данных
echo "-> Проверяю миграции базы данных..."
"$VENV_PY" manage.py migrate --noinput

# 4. Находим свободный порт начиная с 8000
PORT=$("$VENV_PY" -c '
import socket
for port in range(8000, 8020):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        if s.connect_ex(("127.0.0.1", port)) != 0:
            print(port)
            break
')
PORT="${PORT:-8000}"

URL="http://127.0.0.1:${PORT}/"
echo ""
echo "=========================================="
echo "  Сервер запущен: $URL"
echo "  Для остановки нажмите Ctrl + C"
echo "=========================================="
echo ""

# Открываем сайт в браузере по умолчанию через 2 секунды
(sleep 2 && open "$URL") >/dev/null 2>&1 &

exec "$VENV_PY" manage.py runserver "127.0.0.1:${PORT}"
