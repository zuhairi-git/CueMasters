# The CueMasters online service: WebSocket matches (/play), circuit progress and the leaderboard.
# It also serves the built web game, so the same address works as a same-origin game page.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production \
    PORT=8080 \
    CIRCUIT_DATA_FILE=/data/circuit.json \
    LEAGUE_DATA_FILE=/data/league.json
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server ./server
# The server reads the towns of every world from the game itself.
COPY src/cities*.json ./src/
COPY --from=build /app/dist ./dist
# Mount persistent storage here, or progress and the league reset on every deploy.
# (No VOLUME line: some hosts, such as Railway, refuse images that declare one.)
RUN mkdir -p /data
EXPOSE 8080
CMD ["node", "server/start.mjs"]
