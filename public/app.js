// Gemini Docs Analyzer - Client Application

class GeminiDocsAnalyzer {
  constructor() {
    this.apiKey = localStorage.getItem('gemini_api_key') || '';
    this.selectedFile = null;
    this.selectedPrompt = 'analyze';
    this.currentModel = 'gemini-2.5-flash-preview';
    this.totalAnalyzed = parseInt(localStorage.getItem('total_analyzed') || '0');
    
    this.initElements();
    this.initEventListeners();
    this.loadSavedData();
    this.updateStats();
  }
  
  initElements() {
    // API Key elements
    this.apiKeyInput = document.getElementById('apiKey');
    this.toggleKeyBtn = document.getElementById('toggleKeyVisibility');
    this.verifyKeyBtn = document.getElementById('verifyKey');
    this.keyStatus = document.getElementById('keyStatus');
    
    // File upload elements
    this.uploadArea = document.getElementById('uploadArea');
    this.fileInput = document.getElementById('fileInput');
    this.fileInfo = document.getElementById('fileInfo');
    this.fileName = document.getElementById('fileName');
    this.fileSize = document.getElementById('fileSize');
    this.removeFileBtn = document.getElementById('removeFile');
    this.uploadContent = document.querySelector('.upload-content');
    
    // Prompt elements
    this.promptCards = document.querySelectorAll('.prompt-card');
    this.customPromptArea = document.getElementById('customPromptArea');
    this.customPromptInput = document.getElementById('customPrompt');
    
    // Action buttons
    this.analyzeBtn = document.getElementById('analyzeBtn');
    this.copyResultBtn = document.getElementById('copyResult');
    this.downloadResultBtn = document.getElementById('downloadResult');
    this.retryBtn = document.getElementById('retryBtn');
    this.clearHistoryBtn = document.getElementById('clearHistory');
    
    // Sections
    this.loadingSection = document.getElementById('loadingSection');
    this.resultsSection = document.getElementById('resultsSection');
    this.resultsContent = document.getElementById('resultsContent');
    this.resultsMetadata = document.getElementById('resultsMetadata');
    this.errorSection = document.getElementById('errorSection');
    this.errorMessage = document.getElementById('errorMessage');
    
    // History
    this.historyList = document.getElementById('historyList');
    this.totalAnalyzedEl = document.getElementById('totalAnalyzed');
    
    // Toast container
    this.toastContainer = document.getElementById('toastContainer');
  }
  
  initEventListeners() {
    // API Key
    this.apiKeyInput.addEventListener('input', () => {
      this.apiKey = this.apiKeyInput.value;
      localStorage.setItem('gemini_api_key', this.apiKey);
      this.updateAnalyzeButton();
    });
    
    this.toggleKeyBtn.addEventListener('click', () => {
      const type = this.apiKeyInput.type === 'password' ? 'text' : 'password';
      this.apiKeyInput.type = type;
      this.toggleKeyBtn.querySelector('.eye-icon').textContent = type === 'password' ? '👁️' : '🙈';
    });
    
    this.verifyKeyBtn.addEventListener('click', () => this.verifyApiKey());
    
    // File upload
    this.uploadArea.addEventListener('click', () => this.fileInput.click());
    this.fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
    this.removeFileBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.removeFile();
    });
    
    // Drag and drop
    this.uploadArea.addEventListener('dragover', (e) => {
      e.preventDefault();
      this.uploadArea.classList.add('dragover');
    });
    
    this.uploadArea.addEventListener('dragleave', () => {
      this.uploadArea.classList.remove('dragover');
    });
    
    this.uploadArea.addEventListener('drop', (e) => {
      e.preventDefault();
      this.uploadArea.classList.remove('dragover');
      const files = e.dataTransfer.files;
      if (files.length > 0) {
        this.handleFileSelect({ target: { files } });
      }
    });
    
    // Prompt selection
    this.promptCards.forEach(card => {
      card.addEventListener('click', () => {
        this.promptCards.forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        this.selectedPrompt = card.dataset.prompt;
        
        if (this.selectedPrompt === 'custom') {
          this.customPromptArea.style.display = 'block';
        } else {
          this.customPromptArea.style.display = 'none';
        }
      });
    });
    
    // Analyze button
    this.analyzeBtn.addEventListener('click', () => this.analyzeDocument());
    
    // Result actions
    this.copyResultBtn.addEventListener('click', () => this.copyResult());
    this.downloadResultBtn.addEventListener('click', () => this.downloadResult());
    this.retryBtn.addEventListener('click', () => this.retry());
    
    // History
    this.clearHistoryBtn.addEventListener('click', () => this.clearHistory());
  }
  
  loadSavedData() {
    if (this.apiKey) {
      this.apiKeyInput.value = this.apiKey;
    }
    this.updateAnalyzeButton();
    this.loadHistory();
  }
  
  updateStats() {
    this.totalAnalyzedEl.textContent = `Проанализировано: ${this.totalAnalyzed}`;
  }
  
  updateAnalyzeButton() {
    this.analyzeBtn.disabled = !this.apiKey || !this.selectedFile;
  }
  
  handleFileSelect(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const allowedExtensions = ['.docx', '.doc', '.pdf', '.txt', '.md', '.csv'];
    const ext = '.' + file.name.split('.').pop().toLowerCase();
    
    if (!allowedExtensions.includes(ext)) {
      this.showToast('Неподдерживаемый формат файла', 'error');
      return;
    }
    
    if (file.size > 50 * 1024 * 1024) {
      this.showToast('Файл слишком большой (максимум 50MB)', 'error');
      return;
    }
    
    this.selectedFile = file;
    this.fileName.textContent = file.name;
    this.fileSize.textContent = this.formatFileSize(file.size);
    this.uploadContent.style.display = 'none';
    this.fileInfo.style.display = 'flex';
    this.updateAnalyzeButton();
  }
  
  removeFile() {
    this.selectedFile = null;
    this.fileInput.value = '';
    this.uploadContent.style.display = 'block';
    this.fileInfo.style.display = 'none';
    this.updateAnalyzeButton();
  }
  
  formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }
  
  async verifyApiKey() {
    if (!this.apiKey) {
      this.showKeyStatus('Введите API ключ', 'error');
      return;
    }
    
    this.verifyKeyBtn.disabled = true;
    this.verifyKeyBtn.innerHTML = '<span>Проверка...</span>';
    
    try {
      const response = await fetch('/api/verify-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: this.apiKey })
      });
      
      const data = await response.json();
      
      if (response.ok) {
        this.showKeyStatus('✓ API ключ валиден', 'success');
        this.showToast('API ключ подтвержден', 'success');
      } else {
        this.showKeyStatus(data.error || 'Ошибка проверки', 'error');
      }
    } catch (error) {
      this.showKeyStatus('Ошибка соединения', 'error');
    } finally {
      this.verifyKeyBtn.disabled = false;
      this.verifyKeyBtn.innerHTML = '<span>Проверить ключ</span>';
    }
  }
  
  showKeyStatus(message, type) {
    this.keyStatus.textContent = message;
    this.keyStatus.className = `key-status ${type}`;
    setTimeout(() => {
      this.keyStatus.className = 'key-status';
    }, 5000);
  }
  
  async analyzeDocument() {
    if (!this.apiKey || !this.selectedFile) return;
    
    // Show loading
    this.loadingSection.style.display = 'block';
    this.resultsSection.style.display = 'none';
    this.errorSection.style.display = 'none';
    this.analyzeBtn.disabled = true;
    
    const formData = new FormData();
    formData.append('document', this.selectedFile);
    formData.append('apiKey', this.apiKey);
    formData.append('prompt', this.selectedPrompt);
    if (this.selectedPrompt === 'custom') {
      formData.append('customPrompt', this.customPromptInput.value);
    }
    
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        body: formData
      });
      
      const data = await response.json();
      
      if (response.ok) {
        this.showResults(data);
        this.totalAnalyzed++;
        localStorage.setItem('total_analyzed', this.totalAnalyzed.toString());
        this.updateStats();
        this.loadHistory();
      } else {
        this.showError(data.error || 'Ошибка при анализе');
      }
    } catch (error) {
      this.showError('Ошибка соединения с сервером');
    } finally {
      this.loadingSection.style.display = 'none';
      this.analyzeBtn.disabled = false;
    }
  }
  
  showResults(data) {
    this.resultsSection.style.display = 'block';
    this.resultsContent.textContent = data.result;
    
    this.resultsMetadata.innerHTML = `
      <span>📄 ${data.metadata.fileName}</span>
      <span>📊 ${data.metadata.documentLength.toLocaleString()} символов</span>
      <span>⏱️ ${new Date().toLocaleTimeString('ru-RU')}</span>
    `;
    
    this.currentResult = data.result;
    this.currentFileName = data.metadata.fileName;
  }
  
  showError(message) {
    this.errorSection.style.display = 'block';
    this.errorMessage.textContent = message;
  }
  
  retry() {
    this.errorSection.style.display = 'none';
    this.analyzeDocument();
  }
  
  async copyResult() {
    if (!this.currentResult) return;
    
    try {
      await navigator.clipboard.writeText(this.currentResult);
      this.showToast('Скопировано в буфер обмена', 'success');
    } catch (error) {
      this.showToast('Ошибка копирования', 'error');
    }
  }
  
  downloadResult() {
    if (!this.currentResult) return;
    
    const blob = new Blob([this.currentResult], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analysis_${this.currentFileName || 'document'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    this.showToast('Файл скачан', 'success');
  }
  
  async loadHistory() {
    try {
      const response = await fetch('/api/history');
      const history = await response.json();
      
      if (history.length === 0) {
        this.historyList.innerHTML = '<p class="empty-state">История пуста</p>';
        return;
      }
      
      this.historyList.innerHTML = history.map(item => `
        <div class="history-item" data-id="${item.id}">
          <div class="history-item-name">${item.fileName}</div>
          <div class="history-item-time">${this.formatTime(item.timestamp)}</div>
        </div>
      `).join('');
    } catch (error) {
      console.error('Error loading history:', error);
    }
  }
  
  formatTime(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
  
  async clearHistory() {
    try {
      await fetch('/api/history', { method: 'DELETE' });
      this.loadHistory();
      this.showToast('История очищена', 'success');
    } catch (error) {
      this.showToast('Ошибка очистки истории', 'error');
    }
  }
  
  showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <span>${type === 'success' ? '✓' : type === 'error' ? '✕' : '⚠'}</span>
      <span>${message}</span>
    `;
    
    this.toastContainer.appendChild(toast);
    
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }
}

// Initialize application
document.addEventListener('DOMContentLoaded', () => {
  window.app = new GeminiDocsAnalyzer();
});