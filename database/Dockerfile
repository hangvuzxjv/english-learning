FROM node:20-alpine
WORKDIR /seed
COPY package*.json ./
RUN npm ci --omit=dev
COPY seed.js ./
CMD ["npm", "run", "seed"]
