# Despliegue y mantenimiento

## Cumpleaños del equipo

Docker Compose activa el programador interno con `BIRTHDAY_REMINDERS=1`. No requiere cron.
El proceso comprueba los cumpleaños al arrancar y cada 15 minutos entre las 10 y las 21 h de Madrid.
Solo envía una tanda por día. Si se registra otra fecha después del envío, el nombre se verá en Personal.
El 29 de febrero solo coincide en años bisiestos.

La junta edita o borra el día y mes en Administración → Jugadores (DD/MM).
Las fechas anteriores se conservan. El archivo de importación solo completa fichas sin registro.
Cada jugador activa «Cumpleaños de mis compañeros» en Mi perfil → Notificaciones → Preferencias de avisos.
El aviso del día incluye los nombres de los jugadores que cumplen años y abre Plantilla.

### Cargar las fechas de la plantilla

El archivo local `data/birthdays.json` contiene únicamente identificadores de ficha y fechas MM-DD.
Queda fuera de Git. Para copiarlo al volumen tras desplegar la aplicación, desde PowerShell en el repositorio, sustituye SERVIDOR por el host SSH del club.

```powershell
Get-Content -Raw -Encoding utf8 data/birthdays.json | ssh root@SERVIDOR 'cd /opt/aldapan-gora && docker compose exec -T web sh -c "umask 077 && cat > /app/data/birthdays.tmp && mv /app/data/birthdays.tmp /app/data/birthdays.json" && docker compose restart web'
```

La aplicación importa las fechas al abrir la base de datos. Cada cuenta aprobada vinculada a un jugador activo
usa la fecha de su ficha salvo que ya haya guardado otra fecha o la haya borrado. La importación no activa avisos.
Para desactivar los envíos en un entorno de pruebas, quitar la variable o asignarle el valor 0.

## Actualizar la web

```bash
cd /opt/aldapan-gora
git pull origin main
docker compose up -d --build
docker compose ps
```

## Perfil editor de noticias

El editor de noticias puede entrar al panel y crear noticias nuevas, pero no puede editar jugadores, borrar noticias ni modificar noticias existentes.

En el servidor, editar `/opt/aldapan-gora/.env` y anadir:

```env
NEWS_EDITOR_EMAIL="correo-del-companero@example.com"
NEWS_EDITOR_NAME="Nombre del companero"
NEWS_EDITOR_PASSWORD="contrasena-segura"
```

Despues aplicar cambios:

```bash
cd /opt/aldapan-gora
docker compose up -d --build
```

## Comprobar salud

```bash
docker compose exec web node -e "fetch('http://127.0.0.1:3000/api/health').then(async r => console.log(r.status, await r.text()))"
```

## Sincronizar clasificación y jornadas oficiales

La web consulta los CSV públicos del Ayuntamiento de Madrid. Cada sincronización actualiza los resultados de los demás equipos y recalcula la clasificación. Los partidos del Aldapan nunca se sobrescriben: se registran desde el club.

Antes de desplegar, añadir a `/opt/aldapan-gora/.env` una clave larga y privada:

```env
MADRID_SYNC_SECRET="una-clave-larga-y-unica"
```

Después del despliegue, ejecutar una primera sincronización:

```bash
cd /opt/aldapan-gora
bash scripts/sync-madrid-data.sh
```

Programar la ejecución cada noche a las 02:30:

```cron
30 2 * * * cd /opt/aldapan-gora && bash scripts/sync-madrid-data.sh >> /var/log/aldapan-madrid-sync.log 2>&1
```

El Ayuntamiento publica normalmente el fichero de competición una vez por semana. La tarea nocturna conserva siempre el último fichero disponible y recogerá cualquier corrección que publiquen.

## Crear una copia de seguridad

```bash
cd /opt/aldapan-gora
bash scripts/backup-data.sh
```

Las copias se guardan en `/opt/backups/aldapan-gora` y se conservan durante 14 días.

## Programar copia diaria

```bash
crontab -e
```

Añadir esta línea:

```cron
30 3 * * * cd /opt/aldapan-gora && bash scripts/backup-data.sh >> /var/log/aldapan-backup.log 2>&1
```
