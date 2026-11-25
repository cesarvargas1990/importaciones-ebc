# Despliegue de Importaciones EBC

## NGINX

La configuración vigente se mantiene en el repositorio privado [ngnix_server](https://github.com/cesarvargas1990/ngnix_server), archivo `nginx/sites-available/importacionesebc.store`; este repositorio de frontend no mantiene una copia. En el servidor, el archivo se habilita con el enlace simbólico habitual desde `/etc/nginx/sites-available/importacionesebc.store` hacia `/etc/nginx/sites-enabled/importacionesebc.store`. `/sales` y `/admin` ya funcionan sin cambios en NGINX porque `location /` usa `try_files $uri $uri/ /index.html`, que entrega la SPA para esas rutas. `/storeadmin/` ya se proxifica a `127.0.0.1:3030`.

## Frontend

Desde el checkout del frontend, compila con `npm run build`. En el servidor, reemplaza el contenido de `/home/cvargas/importacionesebc.store/dist` por el contenido compilado de `dist/`. Antes de reemplazarlo, crea una copia de respaldo fechada del directorio actual, por ejemplo `dist.backup-AAAA-MM-DD-HHMM` en el mismo directorio padre. Verifica que `/sales` y `/admin` carguen después del reemplazo.

## Backend

El backend se encuentra en `/home/cvargas/stores-backend`. Antes de cualquier actualización, realiza y verifica un `pg_dump` de la base de datos de la tienda y guarda el respaldo fuera del directorio que se reemplazará. Luego, desde ese directorio, ejecuta:

```sh
docker compose -p storesadmin build app
docker compose -p storesadmin up -d --no-deps app
```

Comprueba el estado del servicio y las rutas de sesión, ventas y vendedores tras la actualización. No guardes volcados de base de datos, claves ni credenciales en este repositorio.
