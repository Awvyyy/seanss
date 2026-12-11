#!/usr/bin/env bash
set -euo pipefail

# Render's public edge supplies CF-Connecting-IP. Free services have no private ingress.
sed \
    -e "s/listen 80;/listen ${PORT};/" \
    -e 's|http://backend:8080|http://127.0.0.1:8080|g' \
    -e 's|proxy_set_header X-Forwarded-For \$remote_addr;|proxy_set_header X-Forwarded-For $client_ip;|' \
    -e 's|proxy_set_header X-Forwarded-Proto \$scheme;|proxy_set_header X-Forwarded-Proto https;|' \
    -e '/server_tokens off;/a\    location = /healthz { proxy_pass http://127.0.0.1:8080/actuator/health/readiness; }' \
    /etc/nginx/seanss.conf.template > /etc/nginx/sites-enabled/default

cat > /etc/nginx/conf.d/client-ip.conf <<'NGINX'
map $http_cf_connecting_ip $client_ip {
    "" $remote_addr;
    default $http_cf_connecting_ip;
}
NGINX
sed -i 's/^worker_processes auto;/worker_processes 1;/' /etc/nginx/nginx.conf
nginx -t

java -jar /app/app.jar &
app_pid=$!
nginx -g 'daemon off;' &
nginx_pid=$!

shutdown() {
    kill -QUIT "$nginx_pid" 2>/dev/null || true
    kill -TERM "$app_pid" 2>/dev/null || true
    wait "$nginx_pid" "$app_pid" || true
}

trap 'shutdown; exit 0' TERM INT
status=0
wait -n "$app_pid" "$nginx_pid" || status=$?
shutdown
exit "$((status == 0 ? 1 : status))"
