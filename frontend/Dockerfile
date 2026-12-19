# Frontend multi-stage: compila el shell y los 4 remotes (Angular 22 + Native Federation) y los sirve con nginx.
# Un solo origen: el shell en "/", cada remote en "/remotes/<dominio>/" y la API en "/api/" (proxy al backend).
# Angular 22 exige Node >= 24.15: la etiqueta 24 siempre trae la última 24.x.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN for p in remote-clinical remote-care remote-shifts remote-admin shell; do npx ng build "$p" || exit 1; done

FROM nginx:stable-alpine
ENV BACKEND_URL=http://backend:8080 \
    DNS_RESOLVER=127.0.0.11 \
    PUBLIC_BASE_URL=http://localhost:4200
COPY docker/default.conf.template /etc/nginx/templates/default.conf.template
COPY docker/40-federation-manifest.sh /docker-entrypoint.d/40-federation-manifest.sh
RUN sed -i 's/\r$//' /docker-entrypoint.d/40-federation-manifest.sh && chmod +x /docker-entrypoint.d/40-federation-manifest.sh
COPY --from=build /app/dist/shell/browser/ /usr/share/nginx/html/
COPY --from=build /app/dist/remote-clinical/browser/ /usr/share/nginx/html/remotes/clinical/
COPY --from=build /app/dist/remote-care/browser/ /usr/share/nginx/html/remotes/care/
COPY --from=build /app/dist/remote-shifts/browser/ /usr/share/nginx/html/remotes/shifts/
COPY --from=build /app/dist/remote-admin/browser/ /usr/share/nginx/html/remotes/admin/
EXPOSE 80
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=6 \
    CMD wget -q -O /dev/null http://127.0.0.1/federation.manifest.json || exit 1
