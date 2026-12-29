# Image du serveur de jeu en ligne (utilisée pour Hugging Face Spaces, ou tout hébergeur Docker).
FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.js rooms.js ./
ENV PORT=7860
EXPOSE 7860
USER node
CMD ["node", "server.js"]
