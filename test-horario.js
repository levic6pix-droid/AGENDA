require('dotenv').config();
const AIService = require('./aiService');

// Teste específico para o horário incorreto
async function testHorario() {
  const ai = new AIService(process.env.GROQ_API_KEY, process.env.GEMINI_API_KEY);

  const mensagem = "Reunia teste com levi chagas sex, 08/05/2026 11:00 – 12:30 Remoto";
  const currentTime = "2026-05-07T10:00:00-03:00";

  console.log("🧪 TESTANDO INTERPRETAÇÃO DE HORÁRIO");
  console.log("Mensagem:", mensagem);
  console.log("Data atual:", currentTime);
  console.log("");

  try {
    const resultado = await ai.parseMessage(mensagem, currentTime);
    console.log("✅ Resultado da IA:");
    console.log(JSON.stringify(resultado, null, 2));

    if (resultado.data && resultado.data.inicio) {
      const inicio = new Date(resultado.data.inicio);
      console.log("");
      console.log("📅 Horário interpretado:");
      console.log("Data:", inicio.toLocaleDateString('pt-BR'));
      console.log("Hora início:", inicio.toLocaleTimeString('pt-BR'));
      if (resultado.data.fim) {
        const fim = new Date(resultado.data.fim);
        console.log("Hora fim:", fim.toLocaleTimeString('pt-BR'));
      }
    }

  } catch (error) {
    console.error("❌ Erro:", error.message);
  }
}

testHorario();