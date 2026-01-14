#!/bin/bash
# ZeroLeak Node Deployment & Hardening Script
# Version: 1.0.0

set -e

echo "🛡️ ZeroLeak Node Hardening Script Starting..."

# 1. Update system
echo "📦 Updating system packages..."
sudo apt-get update && sudo apt-get upgrade -y

# 2. Install basic security tools
echo "🔐 Installing security tools (UFW, Fail2Ban)..."
sudo apt-get install -y ufw fail2ban curl git docker.io docker-compose

# 3. Configure Firewall
echo "🧱 Configuring UFW Firewall..."
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable

# 4. SSH Hardening (Recommend manual review)
echo "🔑 SSH Hardening hints:"
echo " - Consider disabling password authentication in /etc/ssh/sshd_config"
echo " - Use 'PasswordAuthentication no' and restart ssh service"

# 5. Docker preparation
echo "🐋 Preparing Docker directories..."
mkdir -p ~/zeroleak/data
chmod 700 ~/zeroleak/data

echo "✅ Basic hardening complete!"
echo "🚀 Next Steps:"
echo "1. Upload your 'zeroleak.env' and 'docker-compose.yml' to ~/zeroleak/"
echo "2. Run 'docker-compose up -d' to start your private node."
