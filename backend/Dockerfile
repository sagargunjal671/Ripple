FROM node:20-alpine

WORKDIR /app

# Copy package files
COPY package.json ./
COPY ../packages/shared/package.json ./packages/shared/

# Install dependencies
RUN npm install

# Copy source
COPY . .

# Generate Prisma client
RUN npx prisma generate

EXPOSE 3001

CMD ["npm", "run", "dev"]
