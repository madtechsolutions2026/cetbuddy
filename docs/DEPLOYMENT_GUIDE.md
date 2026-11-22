# CetBuddy Production Deployment Guide

## 1. Centralized Backend & MySQL Deployment

### Option A: Docker Compose (Production Ready)
Create `docker-compose.yml` in the project root:
```yaml
version: '3.8'

services:
  mysql:
    image: mysql:8.0
    restart: always
    environment:
      MYSQL_ROOT_PASSWORD: secure_root_password
      MYSQL_DATABASE: cetbuddy
    ports:
      - "3306:3306"
    volumes:
      - mysql_data:/var/lib/mysql
      - ./backend/src/db/schema.mysql.sql:/docker-entrypoint-initdb.d/schema.sql

  backend:
    build: ./backend
    restart: always
    ports:
      - "5000:5000"
    environment:
      PORT: 5000
      NODE_ENV: production
      JWT_SECRET: super_secure_jwt_secret_prod
      MYSQL_HOST: mysql
      MYSQL_USER: root
      MYSQL_PASSWORD: secure_root_password
      MYSQL_DATABASE: cetbuddy
      RAZORPAY_KEY_ID: rzp_live_xxx
      RAZORPAY_KEY_SECRET: rzp_secret_xxx
    depends_on:
      - mysql

volumes:
  mysql_data:
```

### Option B: PM2 on Ubuntu / Linux VPS
```bash
cd backend
npm ci --production
pm2 start src/server.js --name "cetbuddy-api"
pm2 save
pm2 startup
```

---

## 2. Admin Web Portal Deployment

### Static Hosting (Vercel / Netlify / AWS S3 / Cloudflare Pages / Nginx)
```bash
cd admin
npm run build
# Deploy the generated dist/ folder to your static hosting provider or Nginx server.
```

**Nginx Configuration:**
```nginx
server {
    listen 80;
    server_name admin.cetbuddy.com;

    root /var/www/cetbuddy-admin/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://localhost:5000/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

---

## 3. Mobile Application Build (Android APK/AAB & iOS IPA)

Using Expo Application Services (EAS):

```bash
cd mobile

# Install EAS CLI globally
npm install -g eas-cli

# Login to Expo
eas login

# Configure project
eas build:configure

# Build Android APK (for direct device distribution)
eas build -p android --profile preview

# Build Android App Bundle (for Google Play Store)
eas build -p android --profile production

# Build iOS App Store Package
eas build -p ios --profile production
```

