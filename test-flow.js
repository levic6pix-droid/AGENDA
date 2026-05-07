const http = require('http');

function makeRequest(options, body = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: data,
          cookies: res.headers['set-cookie'] || []
        });
      });
    });

    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function runTests() {
  try {
    console.log('=== TESTE 1: Verificar Status Inicial ===');
    let res = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/api/auth-status',
      method: 'GET'
    });
    console.log('Status:', res.status);
    console.log('Resposta:', res.body);
    
    let cookies = [];
    
    console.log('\n=== TESTE 2: Conectar ao Modo Local ===');
    res = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/api/use-local',
      method: 'GET'
    });
    console.log('Status:', res.status);
    cookies = res.cookies;
    console.log('Cookies recebidas:', cookies);
    
    console.log('\n=== TESTE 3: Enviar Mensagem de Chat ===');
    const chatBody = JSON.stringify({ message: 'Quero agendar uma reunião amanhã às 14:00' });
    
    res = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/api/chat',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(chatBody),
        'Cookie': cookies.length > 0 ? cookies[0].split(';')[0] : ''
      }
    }, chatBody);
    
    console.log('Status:', res.status);
    if (res.status === 401) {
      console.log('❌ Erro: Sessão não foi mantida!');
      console.log('Resposta:', res.body);
    } else {
      try {
        const response = JSON.parse(res.body);
        console.log('✅ Resposta recebida:');
        console.log('  Intent:', response.intent || 'não definido');
        console.log('  Message:', response.response ? response.response.substring(0, 120) : 'vazio');
        
        // Verificar se agendamento foi criado
        console.log('\n=== TESTE 4: Verificar Agendamentos ===');
        const listBody = JSON.stringify({ message: 'Qual é minha agenda?' });
        
        res = await makeRequest({
          hostname: 'localhost',
          port: 3000,
          path: '/api/chat',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(listBody),
            'Cookie': cookies.length > 0 ? cookies[0].split(';')[0] : ''
          }
        }, listBody);
        
        const listResponse = JSON.parse(res.body);
        console.log('Eventos:', listResponse.response ? listResponse.response.substring(0, 150) : 'nenhum');
        console.log('\n✅ TESTES COMPLETADOS!');
      } catch (e) {
        console.error('Erro ao fazer parse JSON:', e.message);
        console.error('Resposta:', res.body);
      }
    }
    
    process.exit(0);
  } catch (error) {
    console.error('Erro:', error.message);
    process.exit(1);
  }
}

// Esperar o servidor estar pronto
setTimeout(runTests, 1000);
