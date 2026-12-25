FROM node:20-slim

WORKDIR /app

# Install openssl and ca-certificates required by Prisma PostgreSQL runtime
RUN apt-get update -y && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*

# Install dependencies including devDependencies (prisma & typescript) even when NODE_ENV=production
COPY package*.json ./
RUN npm ci --include=dev

# Copy Prisma schemas and TypeScript source
COPY prisma ./prisma
COPY tsconfig.json ./
COPY src ./src

# Generate PostgreSQL Prisma Client and compile TypeScript
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npm run build:prod

ENV NODE_ENV=production
ENV PORT=5000

EXPOSE 5000

CMD ["npm", "run", "start:prod"]
