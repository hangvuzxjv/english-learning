FROM node:20-alpine
WORKDIR /app/gateway
COPY gateway/package*.json ./
RUN npm ci --omit=dev
COPY gateway/src ./src
COPY docs/openapi /app/docs/openapi
EXPOSE 8080
CMD ["npm", "start"]
