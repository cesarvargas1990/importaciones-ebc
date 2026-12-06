# Despliegue de Importaciones EBC

## NGINX

La configuración se mantiene en el repositorio privado [ngnix_server](https://github.com/cesarvargas1990/ngnix_server), archivo `nginx/sites-available/importacionesebc.store`; los encabezados globales se definen en `nginx/nginx.conf`. En el servidor, el archivo se habilita con el enlace simbólico habitual desde `/etc/nginx/sites-available/importacionesebc.store` hacia `/etc/nginx/sites-enabled/importacionesebc.store`. El host canónico es `importacionesebc.store`; `www` redirige con 301 al mismo host y conserva la ruta y la consulta. El servidor añade charset UTF-8 y oculta su versión. `/admin` y `/sales` conservan el fallback a la SPA; las rutas estáticas de producto y categoría se sirven desde `dist/`, y las demás rutas desconocidas responden `404` con `404.html`. `/storeadmin/` se proxifica a `127.0.0.1:3030`.

## Frontend

El build genera `robots.txt`, `sitemap.xml`, páginas HTML prerenderizadas para categorías y productos visibles, metadatos por página y JSON-LD Product. El generador consulta el catálogo público, así que fija las variables del entorno también en compilaciones locales; por ejemplo, para producción:

```sh
VITE_STORE_ADMIN_API=/storeadmin/api VITE_STORE_ID=importaciones-ebc SEO_CATALOG_URL=https://importacionesebc.store/storeadmin/api/public/catalog npm run build
```

En el servidor, reemplaza el contenido de `/home/cvargas/importacionesebc.store/dist` por el contenido compilado de `dist/`. Antes de reemplazarlo, crea una copia de respaldo fechada del directorio actual, por ejemplo `dist.backup-AAAA-MM-DD-HHMM` en el mismo directorio padre. Verifica `/`, `/robots.txt`, `/sitemap.xml`, una ruta de producto, una ruta de categoría, `/sales`, `/admin` y una ruta inexistente después del reemplazo.

## Backend

El backend se encuentra en `/home/cvargas/stores-backend`. Antes de cualquier actualización, realiza y verifica un `pg_dump` de la base de datos de la tienda y guarda el respaldo fuera del directorio que se reemplazará. Luego, desde ese directorio, ejecuta:

```sh
docker compose -p storesadmin build app
docker compose -p storesadmin up -d --no-deps app
```

Comprueba el estado del servicio y las rutas de sesión, ventas y vendedores tras la actualización. No guardes volcados de base de datos, claves ni credenciales en este repositorio.
