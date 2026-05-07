FROM node:20-alpine

# Create app directory
WORKDIR /app

# Install app dependencies (only production)
COPY package*.json ./
RUN npm ci --only=production

# Bundle app source
COPY . .

# Install PM2 globally (process manager that keeps the app alive)
RUN npm install -g pm2

# Expose the port the app runs on
EXPOSE 3000

# Use pm2-runtime to start the server and automatically restart on crashes
CMD ["pm2-runtime", "server.js"]
