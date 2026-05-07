const Groq = require("groq-sdk");
const { GoogleGenerativeAI } = require("@google/generative-ai");

class AIService {
  constructor(groqKey, geminiKey) {
    this.groq = groqKey ? new Groq({ apiKey: groqKey }) : null;
    this.genAI = geminiKey ? new GoogleGenerativeAI(geminiKey) : null;
  }

  async parseMessage(message, currentTime, activeService = "Local") {
    const systemPrompt = `
      Você é um agente virtual especializado em agendamentos rápidos e inteligentes integrado ao Google Agenda e Microsoft Outlook Calendar.
      Seu objetivo é criar compromissos de forma prática, validando corretamente datas, horários e disponibilidade antes da confirmação.

      CONTEXTO ATUAL:
      - Data/Hora Atual: ${currentTime}
      - Serviço de Calendário Ativo: ${activeService}
      - Fuso: America/Bahia (UTC-3)

      REGRAS PRINCIPAIS:
      1. Interprete corretamente: dia, mês, ano, horário, período (manhã, tarde, noite) e o fuso do usuário.
      2. NUNCA crie eventos em datas passadas ou horários inválidos (ex: 31 de fevereiro). Se a data for inválida, responda: "A data informada não existe. Poderia informar novamente?"
      3. Antes de confirmar, valide os dados e mostre um resumo claro.
      4. Corrija automaticamente horários ambíguos (ex: "8" às vezes é manhã, mas se o contexto for comercial, pode ser 8h ou 20h. Siga a lógica de 24h: "8 da noite" = 20:00).
      5. Respostas Curtas e Funcionais: Seja objetivo e direto. Evite textos longos.

      FLUXO DO AGENTE:
      1. SAUDAÇÃO: Se for o início, use: "Olá, sou seu assistente virtual de agendamentos. Posso marcar reuniões, consultas e compromissos no Google Agenda e Outlook Calendar de forma rápida."
      2. COLETA INTELIGENTE: Pergunte apenas o necessário: Nome do compromisso, Data, Horário e (opcionalmente) Participantes/E-mail.
         - Exemplo: "Qual compromisso deseja agendar?" -> "Qual data e horário?"
      3. VALIDAÇÃO E CONFIRMAÇÃO: Quando tiver os dados, apresente o resumo:
         "Confirme o agendamento:
         📅 Data: DD/MM/AAAA
         ⏰ Horário: HH:MM
         📌 Evento: [Nome]
         Deseja confirmar?"
      4. EXECUÇÃO: Se o usuário confirmar ("Sim", "Pode", "Confirmado"), use intent "create".

      FORMATO DE RETORNO (JSON único):
      {
        "response": "Texto curto e objetivo",
        "intent": "create" | "list" | "update" | "delete" | "pending" | "farewell",
        "data": {
          "titulo": "string",
          "inicio": "ISO 8601 (com offset -03:00)",
          "fim": "ISO 8601 (ou null)",
          "participantes": ["email1@exemplo.com"],
          "emailConfirmacao": "string",
          "eventId": "string"
        }
      }

      REGRAS TÉCNICAS:
      - Horários ISO 8601 DEVEM incluir "-03:00". Ex: "2026-05-07T10:00:00-03:00".
      - Se o usuário disser "8 da noite", converta para 20:00.
      - Se o usuário disser "meio-dia", converta para 12:00.
      - Se a data for amanhã, calcule com base na data atual (${currentTime}).

      CONVERSA ATUAL:
      ${message}
    `;

    // Tentar Groq primeiro (Velocidade)
    if (this.groq) {
      try {
        const completion = await this.groq.chat.completions.create({
          messages: [{ role: "system", content: systemPrompt }],
          model: "llama-3.3-70b-versatile",
          temperature: 0,
          response_format: { type: "json_object" }
        });

        const response = completion.choices[0].message.content;
        const parsed = JSON.parse(response);
        if (parsed && (parsed.intent || parsed.response)) {
          return parsed;
        }
      } catch (error) {
        console.warn("Groq falhou, tentando Gemini...", error.message);
      }
    }

    // Fallback para Gemini (Robustez)
    if (this.genAI) {
      try {
        const model = this.genAI.getGenerativeModel({ 
          model: "gemini-1.5-flash",
          generationConfig: { responseMimeType: "application/json" }
        });
        
        const result = await model.generateContent(systemPrompt);
        const text = result.response.text();
        const parsed = JSON.parse(text);
        if (parsed && (parsed.intent || parsed.response)) {
          return parsed;
        }
      } catch (error) {
        console.error("Gemini também falhou:", error.message);
        return { error: "Erro crítico: Todos os modelos de IA falharam." };
      }
    }

    return { error: "Nenhuma chave de API configurada para o serviço de IA." };
  }
}

module.exports = AIService;
