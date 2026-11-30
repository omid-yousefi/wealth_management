FROM node:22-alpine

WORKDIR /app
ENV API_URL=http://backend:8000
COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

EXPOSE 3000
CMD ["npm", "run", "start"]
