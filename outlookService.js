const { Client } = require("@microsoft/microsoft-graph-client");
require("isomorphic-fetch");

class OutlookService {
  constructor() {
    this.client = null;
  }

  // Initialize client with an existing token
  setToken(token) {
    this.client = Client.init({
      authProvider: (done) => {
        done(null, token);
      },
    });
  }

  async createEvent(data) {
    // Modo de Demonstração (Mock) se não houver cliente autenticado
    if (!this.client) {
      console.log("⚠️ Executando em MODO DE DEMONSTRAÇÃO (Sem Azure Secret)");
      return {
        webLink: "https://outlook.live.com/calendar/mock-event",
        id: "mock-id-" + Math.random().toString(36).substr(2, 9)
      };
    }

    try {
      const event = {
        subject: data.titulo,
        body: {
          contentType: "HTML",
          content: data.descricao || "Reunião agendada por Agente de IA",
        },
        start: {
          dateTime: data.inicio,
          timeZone: "America/Bahia",
        },
        end: {
          dateTime: data.fim,
          timeZone: "America/Bahia",
        },
        location: {
          displayName: data.local || "Remoto",
        },
        attendees: data.participantes ? data.participantes.map((email) => ({
          emailAddress: { address: email },
          type: "required",
        })) : [],
        reminderMinutesBeforeStart: 30,
      };

      const response = await this.client.api("/me/events").post(event);
      return response;
    } catch (error) {
      console.error("Error creating Outlook event:", error);
      throw error;
    }
  }

  async listEvents() {
    if (!this.client) throw new Error("Outlook client not authenticated");
    try {
      const response = await this.client.api("/me/events").get();
      return response || { value: [] };
    } catch (error) {
      console.error('Error listing Outlook events:', error);
      return { value: [] };
    }
  }

  async checkConflicts(startTime, endTime) {
    if (!this.client) return false;

    try {
      const scheduleRequest = {
        schedules: ['me'],
        startTime: {
          dateTime: startTime,
          timeZone: 'America/Bahia'
        },
        endTime: {
          dateTime: endTime,
          timeZone: 'America/Bahia'
        },
        availabilityViewInterval: 60
      };

      const response = await this.client.api('/me/calendar/getSchedule').post(scheduleRequest);
      const schedule = response.value[0];
      return schedule.availabilityView && schedule.availabilityView.split('').some(v => v !== '0');
    } catch (error) {
      console.error("Error checking Outlook conflicts:", error);
      return false;
    }
  }

  async deleteEvent(eventId) {
    if (!this.client) throw new Error("Outlook client not authenticated");
    try {
      await this.client.api(`/me/events/${eventId}`).delete();
      return true;
    } catch (error) {
      console.error("Error deleting Outlook event:", error);
      throw error;
    }
  }
}

module.exports = new OutlookService();
