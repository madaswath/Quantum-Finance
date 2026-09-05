# PocketFi v2 — GCP VM Deployment

## Prerequisites

- GCP Compute Engine VM (Ubuntu 22.04+, 2 GB+ RAM)
- Firewall: allow TCP **3000** (frontend) and **8000** (optional direct API)
- Docker + Docker Compose on the VM
- Git clone access to this repository

## One-time VM setup

```bash
sudo apt update && sudo apt install -y docker.io git
sudo usermod -aG docker \$USER
# log out and back in
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-\$(uname -s)-\$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

## Configure environment

On the VM, in `pocketfi_v2/`:

```bash
cp .env.example .env
# Edit .env — set POSTGRES_PASSWORD, Clerk keys, GEMINI_API_KEY
# Set VITE_APP_URL=http://YOUR_VM_EXTERNAL_IP:3000
```

## Deploy from your laptop

```bash
cd pocketfi_v2
export GCP_HOST=YOUR_VM_IP
export GCP_USER=ubuntu
export BRANCH=feature/pocketfi-v2
chmod +x scripts/deploy-gcp.sh
./scripts/deploy-gcp.sh
```

## Deploy directly on the VM

```bash
git clone https://github.com/Madaswath/Quantum-Finance.git
cd Quantum-Finance
git checkout feature/pocketfi-v2
cd pocketfi_v2
cp .env.example .env   # then edit
docker compose up -d --build
```

Open **http://YOUR_VM_IP:3000**
