require("dotenv").config();
console.log("Iniciando servidor...");
const express = require("express");
const session = require("express-session");
const cors = require("cors");
const msal = require("@azure/msal-node");
const { google } = require('googleapis');
const RedisStore = require('connect-redis')(session);
const redis = require('redis');
const googleCalendarService = require("./googleCalendarService");
const localService = require("./localService");
const whatsappService = require("./whatsappService");
const AIService = require("./aiService");
const emailService = require("./emailService");

// Função para gerar código único
function generateCode() {
    const random = Math.floor(1000 + Math.random() * 9000);
    const prefixes = ['AG', 'MEET', 'CALL'];
    const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
    return `${prefix}-${random}`;
}

// Inicializar WhatsApp (Movido para o final)

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.set('trust proxy', 1);
const redisClient = redis.createClient({ url: process.env.REDIS_URL || 'redis://redis:6379' });
redisClient.connect().catch(console.error);
app.use(session({
    store: new RedisStore({ client: redisClient }),
    secret: process.env.SESSION_SECRET || "agente-multi-calendar-secret",
    resave: false,
    saveUninitialized: false,
    cookie: { secure: true, httpOnly: true, sameSite: "lax" }
}));
app.use(express.static("public"));

const aiService = new AIService(process.env.GROQ_API_KEY, process.env.GEMINI_API_KEY);

// --- OUTLOOK CONFIG ---
const tenant = process.env.TENANT_ID || "common";
const authority = `https://login.microsoftonline.com/${tenant}`;
const msalConfig = {
    auth: {
        clientId: process.env.CLIENT_ID,
        authority: authority,
        clientSecret: process.env.CLIENT_SECRET,
    }
};
const pca = new msal.ConfidentialClientApplication(msalConfig);

// --- GOOGLE CONFIG ---
const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
);

const tokenManager = require("./tokenManager");

// --- ROUTES ---

app.get("/login/outlook", (req, res) => {
    const authCodeUrlParameters = {
        scopes: ["user.read", "Calendars.ReadWrite"],
        redirectUri: process.env.REDIRECT_URI,
    };
    pca.getAuthCodeUrl(authCodeUrlParameters).then((response) => res.redirect(response)).catch(() => res.redirect("/?error=outlook_auth"));
});

app.get("/callback", async (req, res) => {
    try {
        const response = await pca.acquireTokenByCode({
            code: req.query.code,
            scopes: ["user.read", "Calendars.ReadWrite"],
            redirectUri: process.env.REDIRECT_URI,
        });
        req.session.outlookToken = response.accessToken;
        req.session.activeCalendar = 'outlook';
        res.redirect("/");
    } catch (error) {
        res.redirect("/?error=outlook_token");
    }
});

app.get("/login/google", (req, res) => {
    const { userId } = req.query; // Captura o ID do WhatsApp se vier do chat
    const url = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        prompt: 'consent',
        scope: [
            'https://www.googleapis.com/auth/calendar.events',
            'https://www.googleapis.com/auth/calendar.readonly'
        ],
        state: userId // Passa o ID do WhatsApp no parâmetro state
    });
    res.redirect(url);
});

app.get("/google/callback", async (req, res) => {
    try {
        const { code, state } = req.query;
        const { tokens } = await oauth2Client.getToken(code);
        
        // Se houver state, salva o token vinculado ao WhatsApp
        if (state) {
            tokenManager.saveToken(state, tokens);
            return res.send(`
                <div style="font-family:sans-serif; text-align:center; padding: 50px;">
                    <h1 style="color: #10b981;">✅ Autorizado!</h1>
                    <p>Seu WhatsApp foi conectado ao Google Agenda com sucesso.</p>
                    <p>Pode fechar esta janela e voltar ao chat.</p>
                </div>
            `);
        }

        req.session.googleTokens = tokens;
        req.session.activeCalendar = 'google';
        res.redirect("/");
    } catch (error) {
        console.error('Google Callback Error:', error);
        res.redirect("/?error=google_token");
    }
});


app.get("/api/use-local", (req, res) => {
    req.session.useLocal = true;
    req.session.activeCalendar = 'local';
    res.redirect("/");
});

app.get("/api/logout", (req, res) => {
    req.session.destroy();
    res.redirect("/");
});

app.get("/api/auth-status", (req, res) => {
    res.json({ 
        outlook: !!req.session.outlookToken,
        google: !!req.session.googleTokens,
        local: req.session.useLocal || false,
        active: req.session.activeCalendar || 'none'
    });
});

app.get("/api/whatsapp-status", (req, res) => {
    res.json({ 
        status: whatsappService.status,
        qr: whatsappService.qrData
    });
});


app.post("/api/chat", async (req, res) => {
    const { message } = req.body;
    
    if (!message || typeof message !== 'string' || message.trim().length === 0) {
        return res.status(400).json({ error: "Mensagem inválida. Por favor, digite algo." });
    }
    
    let { outlookToken, googleTokens, activeCalendar, useLocal } = req.session;

    // Definir agenda padrão como Google quando ainda não houver escolha
    if (!activeCalendar) {
        activeCalendar = 'google';
        req.session.activeCalendar = 'google';
    }

    if (!outlookToken && !googleTokens && !useLocal) {
        return res.status(401).json({ error: "Por favor, conecte uma agenda ou use o modo local." });
    }
    if (!req.session.chatHistory) req.session.chatHistory = [];
    req.session.chatHistory.push({ role: "user", content: message });
    if (req.session.chatHistory.length > 6) req.session.chatHistory.shift();

    try {
        const now = new Date();
        const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
        const bahiaTime = new Date(utc - (3 * 60 * 60000));
        const currentTime = bahiaTime.toISOString().replace('Z', '-03:00');
        const serviceName = activeCalendar === 'google' ? 'Google Calendar' : (activeCalendar === 'outlook' ? 'Microsoft Outlook' : 'Agenda Local');
        
        const historyContext = req.session.chatHistory.map(m => `${m.role === 'user' ? 'Usuário' : 'IA'}: ${m.content}`).join("\n");
        const result = await aiService.parseMessage(historyContext, currentTime, serviceName);
        
        if (result.error) return res.json({ response: result.error });

        const { response, intent, data } = result;
        req.session.chatHistory.push({ role: "assistant", content: response });

        if (intent === 'pending' || intent === 'farewell') {
            return res.json({ response: response });
        }

        if (intent === 'list') {
            try {
                let events = [];
                if (activeCalendar === 'google') {
                    oauth2Client.setCredentials(googleTokens);
                    googleCalendarService.setAuth(oauth2Client);
                    events = await googleCalendarService.listEvents();
                } else if (activeCalendar === 'outlook') {
                    outlookService.setToken(outlookToken);
                    const outlookRes = await outlookService.listEvents();
                    events = (outlookRes && outlookRes.value) ? outlookRes.value : [];
                } else {
                    events = await localService.listEvents();
                }

                if (!events || events.length === 0) {
                    return res.json({ response: "📋 **Seus próximos compromissos:**\n\nNenhum compromisso encontrado." });
                }

                const eventList = events.map(e => {
                    const start = (e.start && e.start.dateTime) || e.inicio;
                    const title = e.summary || e.subject || e.titulo || "(Sem título)";
                    return `- **${title}** (${new Date(start).toLocaleString("pt-BR", { timeZone: 'America/Bahia' })})`;
                }).join("\n");
                return res.json({ response: `📋 **Seus próximos compromissos:**\n\n${eventList}` });
            } catch (error) {
                console.error('[LIST ERROR]', error.message);
                return res.json({ response: "❌ Erro ao listar compromissos. Tente novamente." });
            }
        }

        if (intent === 'delete') {
            try {
                const eventId = data && data.eventId;
                if (!eventId) return res.json({ response: "❌ Não foi possível identificar o compromisso." });
                
                if (activeCalendar === 'google') {
                    oauth2Client.setCredentials(googleTokens);
                    googleCalendarService.setAuth(oauth2Client);
                    await googleCalendarService.deleteEvent(eventId);
                } else if (activeCalendar === 'outlook') {
                    outlookService.setToken(outlookToken);
                    await outlookService.deleteEvent(eventId);
                } else {
                    await localService.deleteEvent(eventId);
                }
                return res.json({ response: `🗑️ **Cancelamento concluído!** Removido com sucesso.` });
            } catch (error) {
                return res.json({ response: "❌ Erro ao cancelar. Tente novamente." });
            }
        }

        if (intent === 'create') {
            try {
                if (!data || !data.inicio) return res.json({ response: "❌ Horário não identificado." });
                
                const start = data.inicio;
                if (!data.fim) {
                    const startDate = new Date(start);
                    const endDate = new Date(startDate.getTime() + 60*60*1000);
                    data.fim = endDate.toISOString().replace('Z', '-03:00');
                }
                const end = data.fim;
            
                let hasConflict = false;
                if (activeCalendar === 'google') {
                    oauth2Client.setCredentials(googleTokens);
                    googleCalendarService.setAuth(oauth2Client);
                    hasConflict = await googleCalendarService.checkConflicts(start, end);
                } else if (activeCalendar === 'outlook') {
                    outlookService.setToken(outlookToken);
                    hasConflict = await outlookService.checkConflicts(start, end);
                } else {
                    hasConflict = await localService.checkConflicts(start, end);
                }

                if (hasConflict) {
                    return res.json({ response: `⚠️ **Conflito Detectado:** Já existe um compromisso nesse horário na sua agenda ${activeCalendar}.` });
                }

                const codigo = generateCode();
                data.codigo = codigo;
                data.titulo = data.titulo || "Novo Agendamento";
                data.descricao = (data.descricao || "") + `\n\nCódigo: ${codigo}`;
                
                let calendarEvent = null;
                if (activeCalendar === 'google') {
                    calendarEvent = await googleCalendarService.createEvent(data);
                } else if (activeCalendar === 'outlook') {
                    await outlookService.createEvent(data);
                } else {
                    await localService.createEvent(data);
                }

                const emailDestino = data.emailConfirmacao || (data.participantes && data.participantes[0]);
                if (emailDestino) {
                    await emailService.sendConfirmation(emailDestino, data);
                }

                // Build response with optional Google Meet link
                const dateFormatted = new Date(data.inicio).toLocaleDateString('pt-BR');
                const timeFormatted = new Date(data.inicio).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'});
                let meetInfo = '';
                if (calendarEvent && calendarEvent.hangoutLink) {
                    meetInfo = `\n🔗 **Google Meet:** ${calendarEvent.hangoutLink}\n📋 **Copiar Meet:** \`${calendarEvent.hangoutLink}\``;
                }

                return res.json({ 
                    response: `✅ **Reunião agendada com sucesso!**\n\n🔖 **Código:** ${codigo}\n📅 **Data:** ${dateFormatted}\n⏰ **Horário:** ${timeFormatted}\n👤 **Participante:** ${emailDestino || 'Nenhum'}${meetInfo}\n\nUm e-mail de confirmação foi enviado.` 
                });
            } catch (error) {
                console.error('[CREATE ERROR]', error.message);
                return res.json({ response: "❌ Erro ao criar agendamento. Tente novamente." });
            }
        }

        res.json({ response: response || "Como posso ajudar?" });
    } catch (error) {
        console.error("[CHAT ERROR]", error.message);
        res.status(500).json({ error: "Erro interno no servidor." });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Agente rodando em http://localhost:${PORT}`);
    // Inicializar WhatsApp após o servidor estar pronto
    whatsappService.initialize();
});
