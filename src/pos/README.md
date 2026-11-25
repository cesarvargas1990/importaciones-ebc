# Punto de venta

Para probar el POS local, define explícitamente el API local o mock; nunca uses el fallback de producción en pruebas:

```sh
VITE_STORE_ADMIN_API=http://localhost:3030/storeadmin/api VITE_STORE_ID=importaciones-ebc npm run dev
```

La pantalla de venta carga productos de `/sales/products`, y conserva el ticket por usuario en `sessionStorage` mientras dure la pestaña. Los dibujos de billetes son ilustraciones propias y esquemáticas. Si el dueño aporta sus propias ilustraciones, puede guardarlas en `public/pos/dinero/` con estos nombres exactos (WebP): `2000.webp`, `5000.webp`, `10000.webp`, `20000.webp`, `50000.webp`, `100000.webp`. Las monedas se dibujan con CSS y no requieren archivos.

Para validar el mock, abre dos terminales desde la raíz del repo:

```sh
node src/pos/mockServer.mjs
```

```sh
VITE_STORE_ADMIN_API=http://127.0.0.1:3030/storeadmin/api VITE_STORE_ID=importaciones-ebc npm run dev -- --host 127.0.0.1
```

En `/sales`, inicia como `vendedor` o `admin`, clave `DemoPass1!`. El mock es solo para desarrollo; `admin` puede anular ventas y `vendedor` no.
