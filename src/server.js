import express from 'express';
import multer from 'multer';
import mammoth from 'mammoth';
import pdfParse from 'pdf-parse';
import { GoogleGenerativeAI } from '@google/generative-ai';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Настройка multer для загрузки файлов
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB лимит
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
      'application/pdf',
      'text/plain',
      'text/markdown',
      'text/csv'
    ];
    const allowedExtensions = ['.docx', '.doc', '.pdf', '.txt', '.md', '.csv'];
    const ext = path.extname(file.originalname).toLowerCase();
    
    if (allowedTypes.includes(file.mimetype) || allowedExtensions.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`Неподдерживаемый формат файла: ${file.mimetype || ext}`));
    }
  }
});

// Хранилище истории анализов (в памяти)
let analysisHistory = [];
const MAX_HISTORY = 50;

// Инициализация Gemini
let genAI = null;
let model = null;

function initGemini(apiKey) {
  if (!apiKey) {
    throw new Error('API ключ не предоставлен');
  }
  genAI = new GoogleGenerativeAI(apiKey);
  model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
  return true;
}

// Функция извлечения текста из файлов
async function extractTextFromFile(file) {
  const ext = path.extname(file.originalname).toLowerCase();
  const buffer = file.buffer;
  
  switch (ext) {
    case '.docx':
      const docxResult = await mammoth.extractRawText({ buffer });
      return docxResult.value;
    
    case '.doc':
      throw new Error('Формат .doc устарел. Пожалуйста, конвертируйте файл в .docx');
    
    case '.pdf':
      const pdfResult = await pdfParse(buffer);
      return pdfResult.text;
    
    case '.txt':
    case '.md':
    case '.csv':
      return buffer.toString('utf-8');
    
    default:
      throw new Error(`Неподдерживаемый формат: ${ext}`);
  }
}

// API Endpoints

// Проверка статуса API ключа
app.post('/api/verify-key', (req, res) => {
  try {
    const { apiKey } = req.body;
    if (!apiKey) {
      return res.status(400).json({ error: 'API ключ не предоставлен' });
    }
    initGemini(apiKey);
    res.json({ success: true, message: 'API ключ валиден' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Анализ документа
app.post('/api/analyze', upload.single('document'), async (req, res) => {
  try {
    const { apiKey, prompt, customPrompt } = req.body;
    
    if (!apiKey) {
      return res.status(400).json({ error: 'API ключ не предоставлен' });
    }
    
    if (!req.file) {
      return res.status(400).json({ error: 'Файл не загружен' });
    }
    
    // Инициализируем Gemini если нужно
    if (!model) {
      initGemini(apiKey);
    }
    
    // Извлекаем текст из файла
    const documentText = await extractTextFromFile(req.file);
    
    if (!documentText || documentText.trim().length === 0) {
      return res.status(400).json({ error: 'Не удалось извлечь текст из документа' });
    }
    
    // Формируем промпт
    let finalPrompt = '';
    const selectedPrompt = prompt || 'analyze';
    
    const promptTemplates = {
      analyze: `Проанализируй следующий документ и предоставь:
1. Краткое содержание
2. Основные темы и ключевые моменты
3. Структуру документа
4. Выводы и рекомендации

Документ:
${documentText}`,
      
      summarize: `Создай краткую сводку следующего документа (максимум 500 слов):

${documentText}`,
      
      extract: `Извлеки всю ключевую информацию из документа в структурированном виде:
- Даты
- Имена
- Организации
- Числовые данные
- Важные факты

Документ:
${documentText}`,
      
      translate: `Переведи следующий документ на английский язык, сохраняя структуру и форматирование:

${documentText}`,
      
      questions: `Составь список из 10 ключевых вопросов, на которые отвечает этот документ:

${documentText}`,
      
      custom: customPrompt ? `${customPrompt}\n\nДокумент:\n${documentText}` : documentText
    };
    
    finalPrompt = promptTemplates[selectedPrompt] || promptTemplates.analyze;
    
    // Отправляем в Gemini
    const result = await model.generateContent(finalPrompt);
    const response = await result.response;
    const analysisResult = response.text();
    
    // Сохраняем в историю
    const historyItem = {
      id: Date.now(),
      fileName: req.file.originalname,
      prompt: selectedPrompt,
      timestamp: new Date().toISOString(),
      documentLength: documentText.length,
      resultPreview: analysisResult.substring(0, 200) + '...'
    };
    
    analysisHistory.unshift(historyItem);
    if (analysisHistory.length > MAX_HISTORY) {
      analysisHistory.pop();
    }
    
    res.json({
      success: true,
      result: analysisResult,
      metadata: {
        fileName: req.file.originalname,
        fileSize: req.file.size,
        documentLength: documentText.length,
        prompt: selectedPrompt
      }
    });
    
  } catch (error) {
    console.error('Ошибка анализа:', error);
    res.status(500).json({ 
      error: error.message || 'Ошибка при анализе документа',
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

// Получение истории
app.get('/api/history', (req, res) => {
  res.json(analysisHistory);
});

// Очистка истории
app.delete('/api/history', (req, res) => {
  analysisHistory = [];
  res.json({ success: true, message: 'История очищена' });
});

// Доступные модели Gemini
app.get('/api/models', async (req, res) => {
  const models = [
    { id: 'gemini-2.5-flash-preview-05-20', name: 'Gemini 2.5 Flash (Рекомендуется)', recommended: true },
    { id: 'gemini-3-flash', name: 'Gemini 3 Flash', recommended: false },
    { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash', recommended: false },
    { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro', recommended: false }
  ];
  res.json(models);
});

// Смена модели
app.post('/api/model', (req, res) => {
  const { modelId, apiKey } = req.body;
  if (!apiKey || !modelId) {
    return res.status(400).json({ error: 'Не указан API ключ или модель' });
  }
  
  try {
    genAI = new GoogleGenerativeAI(apiKey);
    model = genAI.getGenerativeModel({ model: modelId });
    res.json({ success: true, model: modelId });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Запуск сервера
app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════╗
║   🚀 Gemini Docs Analyzer запущен!                    ║
║   📁 Папка: ${path.join(__dirname, '..')}
║   🌐 Сервер: http://localhost:${PORT}                   ║
║   📄 Поддерживаемые форматы: .docx, .pdf, .txt, .md   ║
╚══════════════════════════════════════════════════════╝
  `);
});