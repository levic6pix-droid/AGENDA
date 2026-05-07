const nodemailer = require('nodemailer');

class EmailService {
    constructor() {
        this.transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST || 'smtp.ethereal.email',
            port: process.env.SMTP_PORT || 587,
            secure: process.env.SMTP_SECURE === 'true',
            auth: {
                user: process.env.SMTP_USER || 'placeholder@ethereal.email',
                pass: process.env.SMTP_PASS || 'password'
            }
        });
    }

    async sendConfirmation(to, eventData) {
        if (!to) return;

        const mailOptions = {
            from: `"Agente de Agendamentos" <${process.env.SMTP_USER || 'agente@exemplo.com'}>`,
            to: to,
            subject: 'Confirmação de Agendamento',
            text: `
Olá,

Seu agendamento foi confirmado com sucesso.

📌 Evento: ${eventData.titulo}
📅 Data: ${new Date(eventData.inicio).toLocaleDateString('pt-BR')}
⏰ Horário: ${new Date(eventData.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
🔖 Código: ${eventData.codigo}

Obrigado.
            `,
            html: `
                <div style="font-family: sans-serif; line-height: 1.5; color: #333;">
                    <h2>Olá,</h2>
                    <p>Seu agendamento foi confirmado com sucesso.</p>
                    <ul style="list-style: none; padding: 0;">
                        <li>📌 <strong>Evento:</strong> ${eventData.titulo}</li>
                        <li>📅 <strong>Data:</strong> ${new Date(eventData.inicio).toLocaleDateString('pt-BR')}</li>
                        <li>⏰ <strong>Horário:</strong> ${new Date(eventData.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</li>
                        <li>🔖 <strong>Código:</strong> ${eventData.codigo}</li>
                    </ul>
                    <p>Obrigado.</p>
                </div>
            `
        };

        try {
            const info = await this.transporter.sendMail(mailOptions);
            console.log('✅ E-mail enviado:', info.messageId);
            return info;
        } catch (error) {
            console.error('❌ Erro ao enviar e-mail:', error);
        }
    }
}

module.exports = new EmailService();
