#!/bin/sh
set -e

CERT_PATH="${NGINX_SSL_CERT_PATH:-/etc/letsencrypt/live/pocketfi.in/fullchain.pem}"
SSL_MODE="${NGINX_SSL_MODE:-auto}"

use_ssl=0
case "$SSL_MODE" in
  on|https|true|1)
    use_ssl=1
    ;;
  off|http|false|0)
    use_ssl=0
    ;;
  auto|*)
    if [ -f "$CERT_PATH" ]; then
      use_ssl=1
    fi
    ;;
esac

if [ "$use_ssl" -eq 1 ]; then
  if [ ! -f "$CERT_PATH" ]; then
    echo "nginx: ERROR NGINX_SSL_MODE requires TLS cert at $CERT_PATH but file is missing" >&2
    exit 1
  fi
  cp /etc/nginx/templates/nginx.ssl.conf /etc/nginx/conf.d/default.conf
  echo "nginx: using HTTPS config ($CERT_PATH found)"
else
  cp /etc/nginx/templates/nginx.http.conf /etc/nginx/conf.d/default.conf
  echo "nginx: using HTTP-only config (no TLS cert at $CERT_PATH)"
  echo "nginx: production uses host Caddy for TLS — keep NGINX_SSL_MODE=off; see deploy/Caddyfile"
fi

exec nginx -g "daemon off;"
