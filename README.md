# Agente de Agendamento Inteligente Multi-Plataforma

Este é um agente inteligente de nível corporativo que automatiza agendamentos via linguagem natural, integrando Microsoft Outlook, Google Calendar e uma Agenda Local.

## 🚀 Funcionalidades
- **IA Dual-Model**: Utiliza **Groq (Llama 3.3)** para ultra-velocidade e **Gemini 1.5 Flash** para robustez e precisão.
- **Multi-Calendário**: Suporte nativo para Outlook e Google Calendar via OAuth2.
- **Modo Local (Offline)**: Funciona mesmo sem nuvem, salvando agendamentos localmente.
- **Detecção de Conflitos**: Verifica automaticamente se você já tem compromissos no horário solicitado.
- **Interface Premium**: Design de última geração com glassmorphism, temas vibrantes e animações fluidas.

## 🛠️ Configuração

1. **Variáveis de Ambiente**:
   Crie um arquivo `.env` na raiz do projeto:
   ```env
   # Microsoft Outlook (Azure)
   CLIENT_ID=seu_client_id
   CLIENT_SECRET=seu_client_secret
   TENANT_ID=common
   REDIRECT_URI=http://localhost:3000/callback

   # Google Calendar
   GOOGLE_CLIENT_ID=seu_google_id
   GOOGLE_CLIENT_SECRET=seu_google_secret
   GOOGLE_REDIRECT_URI=http://localhost:3000/google/callback

   # Modelos de IA
   GEMINI_API_KEY=sua_chave_gemini
   GROQ_API_KEY=sua_chave_groq

   PORT=3000
   ```

2. **Instalação**:
   ```bash
   npm install
   ```

3. **Execução**:
   ```bash
   npm run dev
   ```

## 🧱 Arquitetura
1. **Frontend**: Vanilla JS + CSS (Glassmorphism + Dynamic Blobs).
2. **Backend**: Node.js + Express + Session Management.
3. **Serviços**:
   - `aiService`: Orquestração de modelos (Groq/Gemini).
   - `outlookService`: Integração Microsoft Graph.
   - `googleCalendarService`: Integração Google Calendar API.
   - `localService`: Persistência em JSON local.

## 🧠 Exemplos de Comando
- *"Marcar café com Maria amanhã às 10h"*
- *"O que eu tenho agendado para sexta?"*
- *"Reunião de equipe às 15h sobre o novo projeto"*
- *"Agendar call com suporte@empresa.com hoje às 17:30"*
