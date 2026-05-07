const chatContainer = document.getElementById('chat-container');
const userInput = document.getElementById('user-input');
const sendBtn = document.getElementById('send-btn');
const authOverlay = document.getElementById('auth-overlay');
const statusBadge = document.getElementById('status-badge');

async function checkAuth() {
    try {
        const response = await fetch('/api/auth-status');
        const data = await response.json();
        const logoutBtn = document.querySelector('.logout-btn');
        
        if (!data.outlook && !data.google && !data.local) {
            authOverlay.style.display = 'flex';
            if (logoutBtn) logoutBtn.style.display = 'none';
        } else {
            authOverlay.style.display = 'none';
            if (logoutBtn) logoutBtn.style.display = 'flex';
            // Update status text
            const statusText = statusBadge.querySelector('span');
            if (data.active === 'outlook') statusText.innerText = 'Outlook Ativo';
            else if (data.active === 'google') statusText.innerText = 'Google Ativo';
            else if (data.active === 'local') statusText.innerText = 'Agenda Local';
        }
    } catch (e) {
        console.error("Auth check failed", e);
    }
}

checkAuth();

function appendMessage(text, sender) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', sender);
    
    // Better markdown-to-html conversion
    const formattedText = text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/### (.*?)\n/g, '<h3>$1</h3>')
        .replace(/\n/g, '<br>');
        
    msgDiv.innerHTML = formattedText;
    chatContainer.appendChild(msgDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;
    return msgDiv;
}

async function handleSendMessage() {
    const message = userInput.value.trim();
    if (!message) return;
    
    // Verificar autenticação antes de enviar
    try {
        const authResponse = await fetch('/api/auth-status');
        const authData = await authResponse.json();
        if (!authData.outlook && !authData.google && !authData.local) {
            appendMessage('❌ **Erro:** Você precisa conectar uma agenda primeiro.', 'bot');
            return;
        }
    } catch (e) {
        console.error('Auth check failed', e);
        appendMessage('❌ **Erro:** Não foi possível verificar sua autenticação.', 'bot');
        return;
    }

    appendMessage(message, 'user');
    userInput.value = '';
    
    // Add "thinking" state
    const thinkingDiv = appendMessage('Consultando IA...', 'bot');
    thinkingDiv.classList.add('thinking');

    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message })
        });

        const data = await response.json();
        
        if (thinkingDiv.parentNode) chatContainer.removeChild(thinkingDiv);

        if (data.error) {
            appendMessage(`❌ **Erro:** ${data.error}`, 'bot');
        } else if (!data.response) {
            appendMessage('❌ **Erro:** Resposta vazia recebida. Tente novamente.', 'bot');
        } else {
            appendMessage(data.response, 'bot');
        }
    } catch (error) {
        if (thinkingDiv.parentNode) chatContainer.removeChild(thinkingDiv);
        appendMessage('❌ **Erro de conexão:** Não foi possível falar com o servidor.', 'bot');
        console.error(error);
    }
}

async function checkWhatsAppStatus() {
    try {
        const response = await fetch('/api/whatsapp-status');
        const data = await response.json();
        
        const qrImage = document.getElementById('qr-image');
        const qrLoading = document.getElementById('qr-loading');
        const whatsappConnected = document.getElementById('whatsapp-connected');
        
        if (data.status === 'CONNECTED') {
            qrImage.style.display = 'none';
            qrLoading.style.display = 'none';
            whatsappConnected.style.display = 'block';
        } else if (data.status === 'QR_READY' && data.qr) {
            qrImage.src = data.qr;
            qrImage.style.display = 'block';
            qrLoading.style.display = 'none';
            whatsappConnected.style.display = 'none';
        } else {
            qrImage.style.display = 'none';
            qrLoading.style.display = 'block';
            qrLoading.innerText = 'Aguardando QR Code...';
            whatsappConnected.style.display = 'none';
        }
    } catch (e) {
        console.error("WhatsApp status check failed", e);
    }
}

// Check every 5 seconds
setInterval(checkWhatsAppStatus, 5000);
checkWhatsAppStatus();

sendBtn.addEventListener('click', handleSendMessage);
userInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleSendMessage();
});

