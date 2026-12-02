MentorMatch — Полный проект (Frontend + Django Backend + БД)

1. Запуск с реальной базой данных (Django + SQLite / PostgreSQL):
   Из папки проекта выполните:
   .venv\Scripts\python.exe manage.py migrate
   .venv\Scripts\python.exe manage.py runserver

   После запуска откройте в браузере:
   http://127.0.0.1:8000/

   Для переключения на PostgreSQL задайте переменные окружения:
   PG_NAME, PG_USER, PG_PASSWORD, PG_HOST, PG_PORT
   и установите psycopg[binary]. SQL-схема для PostgreSQL также сохранена в schema.sql.

2. Статический режим (GitHub Pages / открытие index.html напрямую):
   Если бэкенд не запущен, script.js автоматически работает в локальном демо-режиме через localStorage.

3. Демо-аккаунты (засеваются автоматически в БД):
   - Ученик: maxim@example.ru / 123456
   - Ментор: anna@example.ru / 123456
   - Администратор: admin@mentormatch.ru / admin123
