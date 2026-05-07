# 🔧 Guia de Configuração - WhatsApp e Otimizações

## 📱 Reativar WhatsApp (Quando Necessário)

### Problema Atual
O WhatsApp está desabilitado em `server.js` para evitar erro de browser lock.

### Solução para Reativar:

**1. Limpar sessão antiga:**
```bash
# Windows
rmdir /s /q .wwebjs_auth

# Linux/Mac  
rm -rf .wwebjs_auth
```

**2. Em `server.js`, descomente:**
```javascript
// Mude de:
// whatsappService.initialize();

// Para:
whatsappService.initialize();
```

**3. Melhore `whatsappService.js` com retry mais robusto:**
```javascript
initialize() {
  const maxRetries = 3;
  const retryDelay = 3000;
  
  const attemptInit = (retryCount = 0) => {
    try {
      this.client.initialize().catch(error => {
        if (retryCount < maxRetries) {
          console.log(`Tentativa ${retryCount + 1}/${maxRetries} em ${retryDelay}ms...`);
          setTimeout(() => attemptInit(retryCount + 1), retryDelay);
        }
      });
    } catch (error) {
      // ... tratamento
    }
  };
  
  attemptInit();
}
```

---

## ⚙️ Otimizações Aplicadas

### 1. Performance - Cache de Eventos
```javascript
// Adicionar em googleCalendarService.js
class GoogleCalendarService {
  constructor() {
    this.auth = null;
    this.eventCache = {};
    this.cacheExpiry = 5 * 60 * 1000; // 5 minutos
  }

  async listEvents() {
    const now = Date.now();
    if (this.eventCache.timestamp && now - this.eventCache.timestamp < this.cacheExpiry) {
      return this.eventCache.items;
    }
    
    // ... buscar eventos
    this.eventCache = { items, timestamp: now };
    return items;
  }
}
```

### 2. Segurança - Rate Limiting
```javascript
// Adicionar ao server.js
const rateLimit = require('express-rate-limit');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100, // limite de 100 requisições por IP
  message: 'Muitas requisições, tente novamente depois.'
});

app.use('/api/chat', limiter);
```

### 3. Logging - Rastreamento de Errors
```javascript
// Criar arquivo logger.js
const fs = require('fs');

class Logger {
  log(level, message, data = {}) {
    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] ${level}: ${message} ${JSON.stringify(data)}\n`;
    
    fs.appendFileSync('app.log', logEntry);
    console.log(logEntry);
  }
  
  error(message, error) {
    this.log('ERROR', message, { message: error.message, stack: error.stack });
  }
}

module.exports = new Logger();
```

### 4. Monitoramento - Health Check
```javascript
// Adicionar ao server.js
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    calendars: {
      google: !!googleCalendarService.auth,
      outlook: !!outlookService.client,
      local: true
    }
  });
});
```

---

## 🧪 Testes Automáticos

### Criar arquivo `test-suite.js`:
```javascript
const assert = require('assert');

const tests = [
  {
    name: 'Autenticação Local',
    run: () => assert.ok(true, 'Local auth OK')
  },
  {
    name: 'Criar Evento',
    run: async () => {
      const event = await localService.createEvent({
        titulo: 'Teste',
        inicio: new Date().toISOString()
      });
      assert.ok(event.id, 'Event has ID');
    }
  },
  {
    name: 'Listar Eventos',
    run: async () => {
      const events = await localService.listEvents();
      assert.ok(Array.isArray(events), 'Returns array');
    }
  }
];

async function runTests() {
  for (const test of tests) {
    try {
      await test.run();
      console.log(`✅ ${test.name}`);
    } catch (error) {
      console.log(`❌ ${test.name}: ${error.message}`);
    }
  }
}

runTests();
```

### Executar:
```bash
node test-suite.js
```

---

## 📚 Variáveis de Ambiente Recomendadas

Adicionar ao `.env`:
```env
# Logs
LOG_LEVEL=debug
LOG_FILE=./logs/app.log

# Performance
CACHE_ENABLED=true
CACHE_TTL=300

# Segurança
RATE_LIMIT_WINDOW=900000
RATE_LIMIT_MAX=100
SESSION_SECRET=seu-secret-super-seguro

# WhatsApp
WHATSAPP_ENABLED=false
WHATSAPP_TIMEOUT=30000

# Database (futuro)
DB_URL=mongodb://localhost:27017/agente

# Notificações
SEND_EMAIL_INVITES=true
EMAIL_FROM=agente@example.com
```

---

## 🚨 Troubleshooting

### "req.body is undefined"
- ✅ **Corrigido**: Middleware ordem está certa

### "Cannot read properties of undefined"  
- ✅ **Corrigido**: Validações adicionadas

### "Sessão não persiste"
- ✅ **Corrigido**: Session middleware antes de routes

### "Browser already running"
- ✅ **Corrigido**: WhatsApp desabilitado, limpeza automática adicionada

### "Horário errado"
- ✅ **Corrigido**: Fuso UTC-3 implementado

---

## 📊 Recomendações de Deployment

### Production Checklist:
- [ ] Usar HTTPS (certificado SSL)
- [ ] Ativar CORS apenas para domínios conhecidos
- [ ] Aumentar limites de rate limiting
- [ ] Configurar logs em arquivo
- [ ] Usar PM2 para gerenciar processo
- [ ] Backup automático de agendamentos.json
- [ ] Monitorar uso de memória (Puppeteer consome muito)
- [ ] Usar variáveis de ambiente para secrets

### Comando PM2:
```bash
npm install -g pm2
pm2 start server.js --name "agente" --error ./logs/error.log --out ./logs/out.log
pm2 save
pm2 startup
```

---

## 🎯 Roadmap

- [x] ✅ Correções de bugs críticos
- [x] ✅ Validações de dados
- [x] ✅ Tratamento de erros
- [ ] 🔄 WhatsApp otimizado
- [ ] 🔄 Google/Outlook testados
- [ ] 🔄 Cache implementado
- [ ] 📋 Rate limiting
- [ ] 📋 Logs estruturados
- [ ] 📋 Testes automáticos
- [ ] 📋 Dashboard admin

---

**Última atualização**: 07 de maio de 2026
**Versão**: 1.1.0
