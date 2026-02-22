# Gemini Docs Analyzer 📄

Веб-приложение для анализа документов через Google Gemini API с поддержкой форматов .docx, .pdf, .txt, .md, .csv.

## Возможности

- 📁 **Поддержка форматов**: .docx, .pdf, .txt, .markdown, .csv
- 🤖 **Google Gemini API**: Используйте мощные AI-модели Google для анализа
- 📊 **Готовые промпты**: Полный анализ, сводка, извлечение данных, перевод, вопросы
- ✏️ **Свой промпт**: Напишите любой запрос к документу
- 📋 **Копирование**: Быстрое копирование результата
- 💾 **Скачивание**: Экспорт анализа в текстовый файл
- 📜 **История**: Сохранение истории анализов
- 🔄 **Выбор модели**: Gemini 2.0 Flash, Gemini 1.5 Pro/Flash

## Установка

```bash
cd gemini-docs-analyzer
npm install
```

## Запуск

```bash
npm start
```

Приложение будет доступно по адресу: http://localhost:3000

## Получение API ключа

1. Перейдите в [Google AI Studio](https://aistudio.google.com/)
2. Нажмите "Get API Key"
3. Скопируйте ключ и вставьте в приложении

## Структура проекта

```
gemini-docs-analyzer/
├── public/
│   ├── index.html      # Главная страница
│   ├── styles.css      # Стили
│   └── app.js          # Клиентский JavaScript
├── src/
│   └── server.js       # Express сервер
├── package.json
├── .env.example
└── README.md
```

## API Endpoints

| Endpoint | Method | Описание |
|----------|--------|----------|
| `/api/verify-key` | POST | Проверка API ключа |
| `/api/analyze` | POST | Анализ документа |
| `/api/history` | GET | Получить историю |
| `/api/history` | DELETE | Очистить историю |
| `/api/models` | GET | Список моделей |
| `/api/model` | POST | Смена модели |

## Технологии

- **Backend**: Node.js, Express
- **Frontend**: Vanilla JavaScript, CSS3
- **AI**: Google Generative AI SDK
- **Document Processing**: mammoth (docx), pdf-parse (pdf)