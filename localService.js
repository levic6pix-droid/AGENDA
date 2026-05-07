const fs = require('fs');
const path = require('path');

const FILE_PATH = path.join(__dirname, 'agendamentos.json');

class LocalService {
    constructor() {
        if (!fs.existsSync(FILE_PATH)) {
            fs.writeFileSync(FILE_PATH, JSON.stringify([], null, 2));
        }
    }

    async createEvent(data) {
        const agendamentos = JSON.parse(fs.readFileSync(FILE_PATH, 'utf8'));
        
        const novoEvento = {
            id: Date.now().toString(),
            ...data,
            createdAt: new Date().toISOString()
        };

        agendamentos.push(novoEvento);
        fs.writeFileSync(FILE_PATH, JSON.stringify(agendamentos, null, 2));
        
        console.log("✅ Evento salvo localmente:", novoEvento.titulo);
        return novoEvento;
    }

    async listEvents() {
        try {
            const data = JSON.parse(fs.readFileSync(FILE_PATH, 'utf8'));
            return Array.isArray(data) ? data : [];
        } catch (error) {
            console.error('Error reading local events:', error);
            return [];
        }
    }

    async deleteEvent(eventId) {
        try {
            let agendamentos = JSON.parse(fs.readFileSync(FILE_PATH, 'utf8'));
            agendamentos = agendamentos.filter(e => e.id !== eventId);
            fs.writeFileSync(FILE_PATH, JSON.stringify(agendamentos, null, 2));
            return true;
        } catch (error) {
            console.error('Error deleting event:', error);
            throw error;
        }
    }

    async checkConflicts(startTime, endTime) {
        const agendamentos = JSON.parse(fs.readFileSync(FILE_PATH, 'utf8'));
        const start = new Date(startTime);
        const end = new Date(endTime);
        
        return agendamentos.some(event => {
            const eventStart = new Date(event.inicio);
            const eventEnd = new Date(event.fim || new Date(eventStart.getTime() + 60*60*1000));
            return (start < eventEnd && end > eventStart);
        });
    }
}

module.exports = new LocalService();
