FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

# Install only the packages the server needs. Copying package files first keeps this layer cached.
COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

# Do not run as root inside the container
USER node

# Render sets PORT. server.js must listen on process.env.PORT.
EXPOSE 4000
CMD ["node", "server.js"]