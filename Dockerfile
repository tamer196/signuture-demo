# syntax=docker/dockerfile:1
# shared: static-site.Dockerfile v1.0.0 (tamer196/tamer196.github.io/shared)
ARG NODE_IMAGE=node:24.23.0-alpine3.25
ARG NGINX_IMAGE=nginxinc/nginx-unprivileged:1.30.6-alpine3.24

FROM ${NODE_IMAGE} AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build:pages

FROM ${NGINX_IMAGE} AS runtime
# BUILD_DIR: Pages artifact folder; BASE_PATH: "/" or "/<repo>/" (same values as in ci.yml)
ARG BUILD_DIR=dist
ARG BASE_PATH=/
ENV BASE_PATH=${BASE_PATH}
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/${BUILD_DIR} /usr/share/nginx/html${BASE_PATH}
# The pinned base image lags behind security fixes: Trivy reports fixable CRITICAL/HIGH CVEs in nginx 1.30.6 and in
# Alpine packages (openssl, libxml2, busybox, ...). There is no patched nginx-unprivileged 1.30.x tag yet, so
# drop the unused nginx modules (they pin nginx=1.30.6), unpin nginx and take the patched packages from the
# Alpine 3.24 repositories. Remove this block once the base tag is bumped to an image that scans clean.
USER root
RUN apk del --no-cache nginx-module-geoip nginx-module-image-filter nginx-module-njs nginx-module-xslt \
 && sed -i -E 's/^nginx=.*/nginx/' /etc/apk/world \
 && apk upgrade --no-cache
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD ["sh", "-c", "wget -q -O /dev/null \"http://127.0.0.1:8080${BASE_PATH}\""]
