# Квартиры под сдачу

Личная страница для просмотра квартир на Кипре, где аренда покрывает ипотеку. Данные собирает [bazaraki-parser](https://github.com/IliaSidash/bazaraki-parser) (приватный) в Supabase.

- Вход по ссылке на почту (Supabase Auth). Читать данные могут только адреса из таблицы `app_users`.
- В браузере только publishable-ключ: без входа разрешённым адресом он ничего не открывает.
- Аренда, расстояние до моря и возраст дома посчитаны парсером. Платёж и остаток считаются на странице, параметры ипотеки сохраняются в браузере.
- Вкладка «Алерты» редактирует правила Telegram-алертов (таблица `alert_rules`).
- Vite + React + TypeScript, компоненты [shadcn/ui](https://ui.shadcn.com). Пуш в `main` собирает сайт и публикует его на GitHub Pages (`.github/workflows/pages.yml`).

```bash
npm ci
npm run dev      # http://localhost:5173/realty/
npm run build
```
