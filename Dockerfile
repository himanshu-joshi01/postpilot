# Single image that runs both the web app (`npm start`) and the publishing
# worker (`npm run worker`). Full dependencies are kept in the runtime image so
# the tsx worker and Prisma CLI (migrations) are available.

FROM node:22-alpine AS base
# Prisma needs openssl on Alpine. Match the npm version the lockfile was
# generated with (npm 11) so `npm ci` reads it consistently.
RUN apk add --no-cache openssl && npm install -g npm@11
WORKDIR /app

# ---- Build stage: install deps, generate Prisma client, build Next ----
FROM base AS build
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build

# ---- Runner stage ----
FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Bring over the built app plus the sources the worker + migrations need.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/src ./src
COPY --from=build /app/worker ./worker
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/package-lock.json ./package-lock.json
COPY --from=build /app/next.config.ts ./next.config.ts
COPY --from=build /app/tsconfig.json ./tsconfig.json

EXPOSE 3000
CMD ["npm", "start"]
