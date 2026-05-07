const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcodeTerminal = require('qrcode-terminal');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');
const AIService = require('./aiService');
const googleCalendarService = require('./googleCalendarService');
const outlookService = require('./outlookService');
const localService = require('./localService');
const emailService = require('./emailService');
const tokenManager = require('./tokenManager');

// Função para gerar código único
function generateCode() {
    const random = Math.floor(1000 + Math.random() * 9000);
    const prefixes = ['AG', 'MEET', 'CALL'];
    const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
    return `${prefix}-${random}`;
}

class WhatsAppService {
    constructor() {
        this.client = new Client({
            authStrategy: new LocalAuth({
                clientId: "agente-efata"
            }),
            puppeteer: {
                headless: true,
                args: [
                    '--no-sandbox', 
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-accelerated-2d-canvas',
                    '--no-first-run',
                    '--no-zygote',
                    '--disable-gpu',
                    '--disable-extensions'
                ]
            }
        });

        this.aiService = new AIService(process.env.GROQ_API_KEY, process.env.GEMINI_API_KEY);
        this.activeCalendar = {}; 
        this.history = {};
        this.authenticatedUsers = {};
        this.qrData = null;
        this.status = 'INITIALIZING';
        this.botPassword = process.env.WHATSAPP_BOT_PASSWORD || '1234';
    }

    initialize() {
        this.client.on('qr', async (qr) => {
            console.log('📢 [WHATSAPP] Novo QR Code recebido!');
            this.status = 'QR_READY';
            try {
                this.qrData = await QRCode.toDataURL(qr);
                qrcodeTerminal.generate(qr, { small: true });
            } catch (err) { console.error(err); }
        });

        this.client.on('authenticated', () => {
            console.log('✅ [WHATSAPP] Autenticado com sucesso!');
        });

        this.client.on('auth_failure', (msg) => {
            console.error('❌ [WHATSAPP] Falha na autenticação:', msg);
            this.status = 'AUTH_FAILURE';
        });

        this.client.on('ready', () => {
            console.log('🚀 [WHATSAPP] Agente conectado e pronto para responder!');
            this.status = 'CONNECTED';
            this.qrData = null;
        });

        this.client.on('message', async (msg) => {
            if (msg.fromMe) return;
            
            console.log(`📩 [WHATSAPP] Mensagem recebida de ${msg.from}: ${msg.body}`);

            // 🛡️ Proteção: Ignorar se não estiver conectado
            if (this.status !== 'CONNECTED') {
                console.log('⏳ [WHATSAPP] Ignorando mensagem: Ainda não está pronto.');
                return;
            }

            const userId = msg.from;
            const text = msg.body.trim();

            try {
                // 🔐 Lógica de Login
                if (!this.authenticatedUsers[userId]) {
                    if (text === this.botPassword) {
                        this.authenticatedUsers[userId] = true;
                        return await msg.reply('✅ **Login realizado!**\nComo posso ajudar com seus agendamentos hoje?');
                    } else {
                        return await msg.reply('🔐 **Acesso Restrito**\nPor favor, informe a senha de acesso para utilizar o Agente.');
                    }
                }

                if (text.toLowerCase() === 'sair' || text.toLowerCase() === 'logout') {
                    delete this.authenticatedUsers[userId];
                    return await msg.reply('👋 **Logout realizado.**');
                }

                const textLower = text.toLowerCase();
                if (!this.activeCalendar[userId]) this.activeCalendar[userId] = 'google';

                // Comandos de configuração de agenda
                if (textLower === 'usar google') {
                    this.activeCalendar[userId] = 'google';
                    const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
                    const authUrl = `${baseUrl}/login/google?userId=${encodeURIComponent(userId)}`;
                    const responseMsg = `🔗 CLIQUE NO LINK PARA AUTORIZAÇÃO : ${authUrl}`;
                    return await msg.reply(responseMsg);
                } else if (textLower === 'usar outlook') {
                    this.activeCalendar[userId] = 'outlook';
                    const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
                    const authUrl = `${baseUrl}/login/outlook?userId=${encodeURIComponent(userId)}`;
                    const responseMsg = `🔗 CLIQUE NO LINK PARA AUTORIZAÇÃO : ${authUrl}`;
                    return await msg.reply(responseMsg);
                } else if (textLower === 'usar local') {
                    this.activeCalendar[userId] = 'local';
                    return await msg.reply('🔄 **Agenda alterada para Local (Offline).**');
                } else if (textLower === 'qual agenda?') {
                    return await msg.reply(`📅 Você está usando atualmente a **${this.activeCalendar[userId]}**.`);
                }

                if (!this.history[userId]) this.history[userId] = [];
                this.history[userId].push({ role: "user", content: msg.body });
                if (this.history[userId].length > 6) this.history[userId].shift();

                const now = new Date();
                const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
                const bahiaTime = new Date(utc - (3 * 60 * 60000));
                const currentTime = bahiaTime.toISOString().replace('Z', '-03:00');

                const currentCal = this.activeCalendar[userId];
                const serviceName = currentCal === 'google' ? 'Google Calendar' : (currentCal === 'outlook' ? 'Microsoft Outlook' : 'Agenda Local');
                
                const historyContext = this.history[userId].map(m => `${m.role === 'user' ? 'Usuário' : 'IA'}: ${m.content}`).join("\n");
                const result = await this.aiService.parseMessage(historyContext, currentTime, serviceName);
                
                if (result.error) return;

                const { response, intent, data } = result;
                this.history[userId].push({ role: "assistant", content: response });

                if (intent === 'create') {
                    if (!data || !data.inicio) { await msg.reply(response); return; }

                    if (!data.fim) {
                        const startDate = new Date(data.inicio);
                        const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
                        data.fim = endDate.toISOString().replace('Z', '-03:00');
                    }

                    const codigo = generateCode();
                    data.codigo = codigo;
                    data.titulo = data.titulo || "Novo Agendamento";
                    data.descricao = (data.descricao || "") + `\n\nCódigo: ${codigo}`;

                    let hasConflict = false;
                    let calendarName = "";
                    let calendarEvent = null;

                    try {
                        if (currentCal === 'google') {
                            const token = tokenManager.getToken(userId);
                            if (!token) throw new Error("TOKEN_MISSING");
                            
                            const oauth2Client = new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, process.env.GOOGLE_REDIRECT_URI);
                            oauth2Client.setCredentials(token);
                            googleCalendarService.setAuth(oauth2Client);

                            try {
                                hasConflict = await googleCalendarService.checkConflicts(data.inicio, data.fim);
                                if (!hasConflict) {
                                    calendarEvent = await googleCalendarService.createEvent(data);
                                    calendarName = "Google Calendar";
                                }
                            } catch (googleErr) {
                                if (googleErr.code === 401) {
                                    tokenManager.deleteToken(userId);
                                    throw new Error("TOKEN_INVALID");
                                }
                                throw googleErr;
                            }
                        } else if (currentCal === 'outlook') {
                            hasConflict = await outlookService.checkConflicts(data.inicio, data.fim);
                            if (!hasConflict) {
                                await outlookService.createEvent(data);
                                calendarName = "Microsoft Outlook";
                            }
                        } else {
                            hasConflict = await localService.checkConflicts(data.inicio, data.fim);
                            if (!hasConflict) {
                                await localService.createEvent(data);
                                calendarName = "Agenda Local";
                            }
                        }

                        if (hasConflict) {
                            return await msg.reply(`⚠️ **Conflito Detectado:** Já existe um compromisso nesse horário na sua agenda ${currentCal}.`);
                        }

                        const emailDestino = data.emailConfirmacao || (data.participantes && data.participantes[0]);
                        if (emailDestino) await emailService.sendConfirmation(emailDestino, data);
                        
                        const dateFormatted = new Date(data.inicio).toLocaleDateString('pt-BR');
                        const timeFormatted = new Date(data.inicio).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'});
                        
                        let meetInfo = '';
                        if (calendarEvent && calendarEvent.hangoutLink) {
                            meetInfo = `\n🔗 **Google Meet:** ${calendarEvent.hangoutLink}\n📋 **Copiar Meet:** \`${calendarEvent.hangoutLink}\``;
                        }
                        
                        return await msg.reply(`✅ **Reunião agendada com sucesso!**\n\n🔖 **Código:** ${codigo}\n📅 **Data:** ${dateFormatted}\n⏰ **Horário:** ${timeFormatted}\n👤 **Participante:** ${emailDestino || 'Nenhum'}${meetInfo}\n\nUm e-mail de confirmação foi enviado.`);
                    } catch (err) {
                        if (err.message === "TOKEN_MISSING" || err.message === "TOKEN_INVALID") {
                            const authUrl = `http://localhost:3000/login/google?userId=${encodeURIComponent(userId)}`;
                            return await msg.reply(`🔗 **Sua conta Google precisa ser conectada**\n\nPara usar o Google Agenda, clique no link abaixo para autorizar:\n${authUrl}\n\nApós autorizar, você poderá agendar normalmente.`);
                        } else {
                            console.error('Erro ao acessar calendário:', err.message);
                            return await msg.reply(`❌ Ocorreu um erro ao acessar sua agenda. Tente novamente mais tarde.`);
                        }
                    }
                } else if (intent === 'list') {
                    let events = [];
                    try {
                        if (currentCal === 'google') {
                            const token = tokenManager.getToken(userId);
                            if (token) {
                                const oauth2Client = new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, process.env.GOOGLE_REDIRECT_URI);
                                oauth2Client.setCredentials(token);
                                googleCalendarService.setAuth(oauth2Client);
                                try {
                                    events = await googleCalendarService.listEvents();
                                } catch (listErr) {
                                    if (listErr.code === 401) {
                                        tokenManager.deleteToken(userId);
                                        throw new Error("TOKEN_INVALID");
                                    }
                                    throw listErr;
                                }
                            } else {
                                throw new Error("TOKEN_MISSING");
                            }
                        } else if (currentCal === 'outlook') events = (await outlookService.listEvents()).value || [];
                        else events = await localService.listEvents();

                        if (!events || events.length === 0) {
                            return await msg.reply(`📋 **Agenda ${currentCal}:**\n\nNenhum compromisso encontrado.`);
                        } else {
                            const eventList = events.slice(0, 5).map(e => {
                                const start = (e.start && e.start.dateTime) || e.inicio;
                                const title = e.summary || e.subject || e.titulo || "(Sem título)";
                                return `- **${title}** (${new Date(start).toLocaleString("pt-BR")})`;
                            }).join("\n");
                            return await msg.reply(`📋 **Próximos compromissos (${currentCal}):**\n\n${eventList}`);
                        }
                    } catch (err) {
                        if (err.message === "TOKEN_MISSING" || err.message === "TOKEN_INVALID") {
                            const authUrl = `http://localhost:3000/login/google?userId=${encodeURIComponent(userId)}`;
                            return await msg.reply(`🔗 **Sua conta Google precisa ser conectada**\n\nPara listar seus compromissos, autorize o acesso aqui:\n${authUrl}`);
                        } else {
                            return await msg.reply("❌ Erro ao listar compromissos.");
                        }
                    }
                } else if (intent === 'farewell') {
                    await msg.reply(response);
                    delete this.history[userId];
                } else {
                    await msg.reply(response);
                }
            } catch (error) {
                console.error('Erro Crítico no WhatsApp:', error);
            }
        });

        this.client.initialize().catch(error => {
            console.error('Erro ao inicializar WhatsApp:', error);
        });
    }
}

module.exports = new WhatsAppService();
