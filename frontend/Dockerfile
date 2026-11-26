FROM node:22-slim AS build
WORKDIR /app
# next.config.mjs rewrites are baked in at build time, so these must be build args.
ARG BACKEND_URL=http://api:4000
ARG NEXT_PUBLIC_EMERGENCY_NUMBER=112
ARG NEXT_PUBLIC_CONTACT_EMAIL=
ENV BACKEND_URL=$BACKEND_URL NEXT_PUBLIC_EMERGENCY_NUMBER=$NEXT_PUBLIC_EMERGENCY_NUMBER NEXT_PUBLIC_CONTACT_EMAIL=$NEXT_PUBLIC_CONTACT_EMAIL NEXT_TELEMETRY_DISABLED=1
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-slim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=build --chown=node:node /app ./
USER node
EXPOSE 3000
CMD ["npm", "start"]
