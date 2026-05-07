const http = require('http');

// Teste específico para o caso do usuário: "Reunia teste com levi chagas sex, 08/05/2026 11:00 – 12:30 Remoto"
async function testAgendamentoLevi() {
  console.log("🧪 TESTANDO AGENDAMENTO: Reunia teste com levi chagas");
  console.log("Data: 08/05/2026 11:00 – 12:30 (Remoto)");
  console.log("");

  const agent = new http.Agent({ keepAlive: true });

  try {
    // 1. Verificar status inicial
    console.log("1️⃣ Verificando status inicial...");
    const statusResponse = await makeRequest('GET', '/api/auth-status');
    console.log("Status:", statusResponse.statusCode);
    console.log("Resposta:", statusResponse.data);
    console.log("");

    // 2. Conectar ao modo local
    console.log("2️⃣ Conectando ao modo local...");
    const localResponse = await makeRequest('GET', '/api/use-local');
    console.log("Status:", localResponse.statusCode);
    const cookies = localResponse.headers['set-cookie'];
    console.log("Cookies recebidas:", cookies ? cookies.length : 0);
    console.log("");

    // 3. Enviar mensagem de agendamento
    console.log("3️⃣ Enviando mensagem de agendamento...");
    const messageData = {
      message: "Reunia teste com levi chagas sex, 08/05/2026 11:00 – 12:30 Remoto"
    };
    const chatResponse = await makeRequest('POST', '/api/chat', 'application/json', JSON.stringify(messageData), cookies);
    console.log("Status:", chatResponse.statusCode);
    console.log("Resposta da IA:", chatResponse.data);
    console.log("");

    // 4. Confirmar agendamento (simular resposta "sim")
    console.log("4️⃣ Confirmando agendamento...");
    const confirmData = {
      message: "sim"
    };
    const confirmResponse = await makeRequest('POST', '/api/chat', 'application/json', JSON.stringify(confirmData), cookies);
    console.log("Status:", confirmResponse.statusCode);
    console.log("Confirmação:", confirmResponse.data);
    console.log("");

    // 5. Verificar agendamentos
    console.log("5️⃣ Verificando agendamentos criados...");
    const eventsResponse = await makeRequest('GET', '/api/events', 'application/json', null, cookies);
    console.log("Status:", eventsResponse.statusCode);
    console.log("Eventos:", eventsResponse.data);

    console.log("");
    console.log("✅ TESTE COMPLETO - AGENDAMENTO LEVI CHAGAS");

  } catch (error) {
    console.error("❌ Erro no teste:", error.message);
  }

  agent.destroy();
}

function makeRequest(method, path, contentType = null, data = null, cookies = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 3000,
      path: path,
      method: method,
      headers: {}
    };

    if (contentType) {
      options.headers['Content-Type'] = contentType;
    }

    if (cookies) {
      options.headers['Cookie'] = cookies.join('; ');
    }

    if (data && contentType === 'application/json') {
      options.headers['Content-Length'] = Buffer.byteLength(data);
    }

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = body ? JSON.parse(body) : {};
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            data: parsed
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            data: body
          });
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    if (data) {
      req.write(data);
    }
    req.end();
  });
}

testAgendamentoLevi();