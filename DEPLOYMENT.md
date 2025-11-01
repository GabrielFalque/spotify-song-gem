# Instructions de Déploiement - Spotify to YouTube

## Architecture

- **Frontend React** : Hébergé sur votre serveur Hetzner (app.spotitoyoutube.com)
- **Backend (Edge Functions)** : Lovable Cloud (Supabase)
- **Clés API** : Sécurisées dans Lovable Cloud Secrets

## 1. Build de l'Application Frontend

Sur votre machine locale (ou sur le serveur) :

```bash
# Cloner le repository
git clone <votre-repo>
cd <votre-projet>

# Installer les dépendances
npm install

# Build pour production
npm run build
```

Ceci créera un dossier `dist/` contenant les fichiers statiques à déployer.

## 2. Transfert des Fichiers vers Hetzner

```bash
# Depuis votre machine locale
scp -r dist/* root@<votre-ip-hetzner>:/var/www/spotitoyoutube/
```

Ou créez le dossier d'abord :

```bash
ssh root@<votre-ip-hetzner>
mkdir -p /var/www/spotitoyoutube
exit
```

## 3. Configuration Nginx

Créez le fichier de configuration Nginx :

```bash
sudo nano /etc/nginx/sites-available/spotitoyoutube
```

Ajoutez cette configuration :

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name app.spotitoyoutube.com;

    root /var/www/spotitoyoutube;
    index index.html;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript application/javascript application/xml+rss application/json;

    # Cache pour assets statiques
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Gérer le routing React (SPA)
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Headers de sécurité
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
}
```

Activez le site :

```bash
sudo ln -s /etc/nginx/sites-available/spotitoyoutube /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

## 4. Obtenir le Certificat SSL avec Certbot

```bash
sudo certbot --nginx -d app.spotitoyoutube.com
```

Suivez les instructions. Certbot modifiera automatiquement la configuration Nginx pour :
- Rediriger HTTP vers HTTPS
- Configurer les certificats SSL
- Ajouter les headers de sécurité SSL

## 5. Configuration Finale

Après l'exécution de Certbot, votre config Nginx ressemblera à :

```nginx
server {
    server_name app.spotitoyoutube.com;

    root /var/www/spotitoyoutube;
    index index.html;

    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript application/javascript application/xml+rss application/json;

    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location / {
        try_files $uri $uri/ /index.html;
    }

    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    listen [::]:443 ssl ipv6only=on;
    listen 443 ssl;
    ssl_certificate /etc/letsencrypt/live/app.spotitoyoutube.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/app.spotitoyoutube.com/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;
}

server {
    if ($host = app.spotitoyoutube.com) {
        return 301 https://$host$request_uri;
    }

    listen 80;
    listen [::]:80;
    server_name app.spotitoyoutube.com;
    return 404;
}
```

## 6. Vérification

1. Vérifiez que le DNS pointe vers votre serveur :
```bash
dig app.spotitoyoutube.com
```

2. Testez HTTPS :
```bash
curl -I https://app.spotitoyoutube.com
```

3. Ouvrez votre navigateur et allez sur : https://app.spotitoyoutube.com

## 7. Mises à Jour Futures

Pour mettre à jour l'application :

```bash
# Build local
npm run build

# Upload vers le serveur
scp -r dist/* root@<votre-ip-hetzner>:/var/www/spotitoyoutube/

# Pas besoin de redémarrer Nginx pour les fichiers statiques
```

## 8. Renouvellement SSL Automatique

Certbot configure automatiquement un cronjob pour renouveler les certificats. Vérifiez :

```bash
sudo systemctl status certbot.timer
```

## Troubleshooting

### Le site ne charge pas
- Vérifiez les logs Nginx : `sudo tail -f /var/nginx/error.log`
- Vérifiez les permissions : `sudo chown -R www-data:www-data /var/www/spotitoyoutube`

### Erreur SSL
- Vérifiez les certificats : `sudo certbot certificates`
- Renouveler manuellement : `sudo certbot renew`

### Problèmes de routing (404 sur /callback)
- Assurez-vous que la directive `try_files` est présente dans la config Nginx

## Notes Importantes

- Les clés API (Spotify, YouTube) restent **sécurisées** dans Lovable Cloud
- Aucune clé sensible n'est dans le frontend
- Les Edge Functions sont déployées automatiquement sur Lovable Cloud
- Votre configuration Spotify avec `https://app.spotitoyoutube.com/callback` fonctionne parfaitement
