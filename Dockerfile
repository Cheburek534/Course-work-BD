FROM node:22-alpine

WORKDIR /app

# Копіюємо файли залежностей та схему Prisma
COPY package*.json ./
COPY prisma ./prisma
COPY prisma7.config.ts ./

# Встановлюємо залежності та генеруємо клієнт Prisma
RUN npm ci
RUN npx prisma generate

# Копіюємо вихідний код додатка
COPY src ./src
COPY test ./test
COPY jest.config.js ./

CMD ["node", "src/index.js"]
