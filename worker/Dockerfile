FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY db.js documentProcessor.js geminiService.js index.js jobRunner.js llmService.js worker.js ./

CMD ["node", "worker.js"]