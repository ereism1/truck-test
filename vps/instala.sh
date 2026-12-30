#!/bin/bash
# Prepara uma VPS Ubuntu ou Debian pra servir o jogo. Uso: sudo bash instala.sh seudominio.com.br
# Pode rodar de novo sem estragar nada. Não mexe em firewall nem em outros sites do Caddy.
set -euo pipefail
D=${1:-}; [[ $D =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$ ]] || { echo "Uso: sudo bash instala.sh seudominio.com.br"; exit 1; }
[ "$(id -u)" = 0 ] || { echo "Roda com sudo."; exit 1; }
if ! command -v caddy >/dev/null && command -v ss >/dev/null && ss -ltnH '( sport = :80 or sport = :443 )' | grep -q .; then
  echo "Já tem outro programa nas portas 80 ou 443. Parei antes de mexer. Vê qual é com: ss -ltnp"; exit 1; fi
AQUI=$(cd "$(dirname "$0")" && pwd)
apt-get update -qq; apt-get install -y -qq caddy git ca-certificates
id truco >/dev/null 2>&1 || useradd --system --home-dir /srv/truco --shell /usr/sbin/nologin truco
install -d -o truco -g truco -m 755 /srv/truco
install -m 755 "$AQUI/atualiza.sh" /usr/local/bin/truco-atualiza
runuser -u truco -- env HOME=/srv/truco /usr/local/bin/truco-atualiza

cat > /etc/systemd/system/truco-atualiza.service <<'S'
[Unit]
Description=Busca a versao nova do Truco Gauderio
After=network-online.target
Wants=network-online.target
[Service]
Type=oneshot
User=truco
Environment=HOME=/srv/truco
ExecStart=/usr/local/bin/truco-atualiza
NoNewPrivileges=yes
ProtectSystem=strict
ReadWritePaths=/srv/truco
PrivateTmp=yes
S
cat > /etc/systemd/system/truco-atualiza.timer <<'S'
[Unit]
Description=Procura versao nova do Truco Gauderio a cada 2 minutos
[Timer]
OnBootSec=1min
OnUnitActiveSec=2min
[Install]
WantedBy=timers.target
S

# o site do jogo fica num arquivo so dele, do lado do que ja existir
install -d /etc/caddy/sites
sed "s/DOMINIO/$D/g" "$AQUI/Caddyfile" > /etc/caddy/sites/truco.caddy
touch /etc/caddy/Caddyfile
if ! grep -q 'import sites/' /etc/caddy/Caddyfile; then
  cp /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.antes-do-truco"
  # se so tem a pagina de boas-vindas do Caddy, ela sai
  grep -q '/usr/share/caddy' /etc/caddy/Caddyfile && : > /etc/caddy/Caddyfile
  printf '\nimport sites/*.caddy\n' >> /etc/caddy/Caddyfile
fi
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || { echo "A configuração do Caddy não passou na conferência:"; caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile; exit 1; }
systemctl daemon-reload; systemctl enable -q --now truco-atualiza.timer caddy; systemctl reload caddy || systemctl restart caddy
echo "Pronto. Abre https://$D (o certificado pode levar um minuto na primeira vez)."
