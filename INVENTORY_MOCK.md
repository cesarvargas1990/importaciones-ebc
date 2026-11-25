# Mock de confirmación de inventario

Activar con `VITE_INVENTORY_MOCK=1 npm run dev`. La tienda seguirá cargando el catálogo normal desde `VITE_STORE_ADMIN_API`, pero el clic en **Pedir por WhatsApp** simula localmente el POST `/public/orders`: devuelve referencia `DEMO-*` y abre el WhatsApp con esa referencia; si el carrito excede el `stock` informado para un producto con `trackInventory: true`, simula un 409. Sin el flag, la tienda llama al endpoint real. No se guarda ni descuenta inventario en el mock.

Para apuntar a backend local sin mock: `VITE_STORE_ADMIN_API=http://localhost:3030/storeadmin/api VITE_STORE_ID=importaciones-ebc npm run dev`.
