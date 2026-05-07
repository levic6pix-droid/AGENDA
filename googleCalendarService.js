const { google } = require('googleapis');

class GoogleCalendarService {
  constructor() {
    this.auth = null;
  }

  setAuth(auth) {
    this.auth = auth;
  }

  async createEvent(data) {
    const calendar = google.calendar({ version: 'v3', auth: this.auth });
    
    const event = {
      summary: data.titulo,
      location: data.local || 'Google Meet',
      description: data.descricao || 'Agendamento realizado via Assistente IA',
      start: {
        dateTime: data.inicio,
        timeZone: 'America/Bahia',
      },
      end: {
        dateTime: data.fim,
        timeZone: 'America/Bahia',
      },
      attendees: data.participantes ? data.participantes.map(email => ({ email })) : [],
      conferenceData: {
        createRequest: {
          requestId: `meet-${Date.now()}`,
          conferenceSolutionKey: { type: 'hangoutsMeet' }
        }
      },
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'popup', minutes: 30 },
          { method: 'email', minutes: 60 },
        ],
      },
    };

    try {
      const response = await calendar.events.insert({
        calendarId: 'primary',
        resource: event,
        conferenceDataVersion: 1, // Ativa a geração de Meet
      });
      return response.data;

    } catch (error) {
      console.error('Error creating Google Calendar event:', error);
      throw error;
    }
  }

  async listEvents() {
    const calendar = google.calendar({ version: 'v3', auth: this.auth });
    try {
      const response = await calendar.events.list({
        calendarId: 'primary',
        timeMin: (new Date()).toISOString(),
        maxResults: 10,
        singleEvents: true,
        orderBy: 'startTime',
      });
      return response.data.items || [];
    } catch (error) {
      console.error('Error listing Google Calendar events:', error);
      return [];
    }
  }

  async deleteEvent(eventId) {
    const calendar = google.calendar({ version: 'v3', auth: this.auth });
    try {
      await calendar.events.delete({
        calendarId: 'primary',
        eventId: eventId,
      });
      return true;
    } catch (error) {
      console.error('Error deleting Google Calendar event:', error);
      throw error;
    }
  }

  async checkConflicts(startTime, endTime) {
    const calendar = google.calendar({ version: 'v3', auth: this.auth });
    try {
      const response = await calendar.freebusy.query({
        resource: {
          timeMin: startTime,
          timeMax: endTime,
          items: [{ id: 'primary' }],
        },
      });
      const busy = response.data.calendars.primary.busy;
      return busy.length > 0;
    } catch (error) {
      console.error('Error checking conflicts:', error);
      return false;
    }
  }
}

module.exports = new GoogleCalendarService();
