const fs = require('fs');
const path = require('path');

const TOKENS_FILE = path.join(__dirname, 'tokens.json');

class TokenManager {
    constructor() {
        if (!fs.existsSync(TOKENS_FILE)) {
            fs.writeFileSync(TOKENS_FILE, JSON.stringify({}));
        }
    }

    saveToken(userId, tokens) {
        const data = JSON.parse(fs.readFileSync(TOKENS_FILE));
        data[userId] = tokens;
        fs.writeFileSync(TOKENS_FILE, JSON.stringify(data, null, 2));
    }

    getToken(userId) {
        const data = JSON.parse(fs.readFileSync(TOKENS_FILE));
        return data[userId] || null;
    }

    deleteToken(userId) {
        const data = JSON.parse(fs.readFileSync(TOKENS_FILE));
        delete data[userId];
        fs.writeFileSync(TOKENS_FILE, JSON.stringify(data, null, 2));
    }
}

module.exports = new TokenManager();
