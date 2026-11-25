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

## Clientes guardados

El POS consulta y guarda clientes con `/customers?storeId=...`; la búsqueda espera 250 ms y admite selección con flechas y Enter. `F3` lleva al buscador del cliente; el cliente y el ticket se guardan juntos en `sessionStorage` bajo la clave del usuario. «Limpiar», «Nueva venta» y «Salir» quitan esa venta local; una sesión vencida conserva el ticket para recuperar el trabajo al iniciar sesión de nuevo.

El mock en `mockServer.mjs` simula GET/POST/PATCH de clientes, búsqueda por nombre/documento/teléfono y el conflicto 409 de documento duplicado. Prueba sin tocar los servicios compartidos del coordinador usando puertos alternos:

```sh
POS_MOCK_PORT=3031 node src/pos/mockServer.mjs
```

En otra terminal, desde la raíz del repo:

```sh
VITE_STORE_ADMIN_API=http://127.0.0.1:3031/storeadmin/api VITE_STORE_ID=importaciones-ebc npm run dev -- --host 127.0.0.1 --port 5174
```

Abre `http://127.0.0.1:5174/sales`; credenciales mock `vendedor` o `admin` con clave `DemoPass1!`. El mock inicia con dos clientes de ejemplo. Crear el documento `52123456` vuelve a mostrar el cliente de María Fernanda como duplicado y permite seleccionarlo.
