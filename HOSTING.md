# Dockerization & Production Hosting Guide

This guide details how to build Docker containers for **BudgetBee** and deploy it to a live cloud server (VPS like AWS EC2, DigitalOcean, or Linode) so other users can securely access it.

---

## 🏗️ 1. Docker Architecture

BudgetBee has a pre-configured multi-container Docker structure via `docker-compose.yml` in the root workspace.

### Core Services
1.  **`backend-api`**: Runs the FastAPI app on port `8000`.
2.  **`frontend`**: Serves the Angular SSR application on port `4000`.
3.  **`fintech-db`**: PostgreSQL container with pgvector plugins for search support on port `5432`.

### Dockerfile Definitions

#### A. Backend (`backend/Dockerfile`)
The backend compiles a lightweight python-slim image, installs dependencies, copies code, and mounts the ASGI server:
```dockerfile
FROM python:3.11-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

#### B. Frontend (`frontend/Dockerfile`)
The frontend uses a multi-stage node builder to compile Angular templates and run the Angular SSR Server:
```dockerfile
FROM node:20 AS build
WORKDIR /usr/src/app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

FROM node:20-alpine
WORKDIR /usr/src/app
COPY --from=build /usr/src/app/dist/app /usr/src/app/dist/app
COPY package*.json ./
RUN npm install --omit=dev
EXPOSE 4000
CMD ["npm", "run", "serve:ssr:app"]
```

---

## 🚀 2. Deploying to a Live Cloud Server (VPS)

Follow these steps to deploy on a Linux server (Ubuntu 22.04 LTS is recommended).

### Step 1: Provision your Server & DNS
1.  Launch a virtual machine on AWS EC2, DigitalOcean, or Linode (minimum 2GB RAM recommended).
2.  Point your domain name DNS records to your server's public IP address:
    *   `budgetbee.example.com` (Frontend) -> `YOUR_SERVER_IP`
    *   `api.budgetbee.example.com` (Backend) -> `YOUR_SERVER_IP`

### Step 2: Install Docker & Docker Compose
SSH into your server and run:
```bash
sudo apt update && sudo apt upgrade -y
# Install Docker
sudo apt install docker.io -y
sudo systemctl enable --now docker
# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.2/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

### Step 3: Clone Project & Configure Production Variables
1.  Clone your project repository on the server.
2.  Create a `.env` file in the root workspace folder:
    ```env
    GEMINI_API_KEY="your-gemini-api-key"
    JWT_SECRET_KEY="generate-a-secure-random-key"
    ```

3.  Configure `docker-compose.yml` environment variables to point to your live domains:
    *   Under `backend-api` environment, change `FRONTEND_URL` to `https://budgetbee.example.com`.
    *   Under `frontend` environment, change `BACKEND_URL` to `https://api.budgetbee.example.com`.

### Step 4: Run the Application
From the repository root on the server, execute:
```bash
docker-compose up -d --build
```
This builds and starts all containers in detached mode.

---

## 🔒 3. Configure Reverse Proxy & SSL (Nginx & Let's Encrypt)

To secure traffic with HTTPS and map domain names to ports `4000` (frontend) and `8000` (backend), install Nginx on the server.

### Step 1: Install Nginx
```bash
sudo apt install nginx -y
```

### Step 2: Setup Nginx Sites Config
Create a configuration file: `/etc/nginx/sites-available/budgetbee`
```nginx
server {
    server_name budgetbee.example.com;

    location / {
        proxy_pass http://localhost:4000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}

server {
    server_name api.budgetbee.example.com;

    location / {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable the configuration:
```bash
sudo ln -s /etc/nginx/sites-available/budgetbee /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### Step 3: Install Certbot & Generate SSL Certificates
Let's Encrypt provides free SSL certificates. Run:
```bash
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d budgetbee.example.com -d api.budgetbee.example.com
```
Follow the interactive prompts to enable automatic HTTPS redirects. Nginx is now fully configured! Your app is live at `https://budgetbee.example.com` and open for other users to register and use.
