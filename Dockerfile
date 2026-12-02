# Imagem Node.js 24
FROM node:24-bookworm-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Compila e confere que o main.js foi gerado
RUN npm run build && \
    find dist -name "main.js"

ENV NODE_ENV=production
ENV PORT=7541

EXPOSE 7541

CMD ["npm", "run", "start:prod"]
