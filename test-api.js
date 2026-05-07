const http = require('http');

// Teste 1: Verificar status de autenticação
console.log('=== TESTE 1: Status de Autenticação ===');
const req1 = http.get('http://localhost:3000/api/auth-status', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    console.log('Status:', res.statusCode);
    console.log('Resposta:', JSON.parse(data));
    
    // Teste 2: Conectar ao modo local
    console.log('\n=== TESTE 2: Conectando ao Modo Local ===');
    const req2 = http.get('http://localhost:3000/api/use-local', (res) => {
      console.log('Status:', res.statusCode);
      
      // Teste 3: Enviar mensagem de chat
      console.log('\n=== TESTE 3: Enviando Mensagem de Chat ===');
      const postData = JSON.stringify({ message: 'Quero agendar uma reunião amanhã às 14:00' });
      
      const options = {
        hostname: 'localhost',
        port: 3000,
        path: '/api/chat',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData)
        }
      };
      
      const req3 = http.request(options, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          console.log('Status:', res.statusCode);
          try {
            const response = JSON.parse(data);
            console.log('Resposta recebida:');
            console.log('  - Intent:', response.intent || 'não definido');
            console.log('  - Response:', response.response ? response.response.substring(0, 100) + '...' : 'vazio');
            
            // Teste 4: Listar eventos
            console.log('\n=== TESTE 4: Listando Eventos ===');
            const listData = JSON.stringify({ message: 'Qual é minha agenda?' });
            const req4 = http.request(options, (res) => {
              let data = '';
              res.on('data', chunk => data += chunk);
              res.on('end', () => {
                console.log('Status:', res.statusCode);
                try {
                  const response = JSON.parse(data);
                  console.log('Eventos:', response.response ? response.response.substring(0, 150) : 'nenhum');
                  
                  console.log('\n✅ TODOS OS TESTES COMPLETADOS COM SUCESSO!');
                  process.exit(0);
                } catch (e) {
                  console.error('Erro ao fazer parse:', e.message);
                  console.error('Resposta:', data);
                  process.exit(1);
                }
              });
            });
            
            req4.on('error', (e) => {
              console.error('Erro no teste 4:', e.message);
              process.exit(1);
            });
            
            req4.write(listData);
            req4.end();
            
          } catch (e) {
            console.error('Erro ao fazer parse:', e.message);
            console.error('Resposta:', data);
            process.exit(1);
          }
        });
      });
      
      req3.on('error', (e) => {
        console.error('Erro no teste 3:', e.message);
        process.exit(1);
      });
      
      req3.write(postData);
      req3.end();
    });
  });
});

req1.on('error', (e) => {
  console.error('Erro no teste 1:', e.message);
  process.exit(1);
});
