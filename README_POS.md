# Punto de venta y control de ventas

La ruta `/sales` aloja el punto de venta de mostrador. `/admin` contiene el historial de ventas y la gestión de vendedores para las cuentas `store_admin` y `master`; el rol `seller` entra directamente al punto de venta y no carga las secciones administrativas.

## Historial

`src/pos/SalesHistory.jsx` exporta `SalesHistory({ request, storeId, user })`. La función `request` recibe una ruta relativa a `/storeadmin/api` y opciones de `fetch`, resuelve el JSON y rechaza con un error que incluye `status` y `data`. El componente consulta `GET /sales` con periodo y filtros, solicita el resumen del servidor para todos los resultados filtrados, y pagina la tabla a 25 filas. El filtro predeterminado es hoy en `America/Bogota`; también se puede filtrar por ventas completadas, anuladas o ambas. Los totales y unidades corresponden a ventas completadas, mientras las tarjetas separan cantidad e importe anulados. El administrador puede anular una venta con motivo obligatorio de 3 a 300 caracteres y reimprimir la tirilla; el historial conserva datos y marca cada anulación. CSV solicita todas las páginas del filtro actual, incluye estado y motivo de anulación, y antepone apóstrofo a celdas que puedan ejecutarse como fórmulas.

La tabla expande cada venta para mostrar productos, precio cobrado y precio de lista cuando difieren, recibido, cambio y referencia. Administradores también pueden filtrar por vendedor y consultar los resúmenes por vendedor.

## Acceso de vendedores

En **Vendedores**, `store_admin` y `master` pueden crear cuentas con nombre, usuario y clave inicial de al menos ocho caracteres, cambiar claves y activar o desactivar cuentas. El username se normaliza a minúsculas en el formulario. Los errores del servidor, incluido un username duplicado, se muestran junto al formulario o el listado.

## Configuración local

Define explícitamente `VITE_STORE_ADMIN_API` y `VITE_STORE_ID` al probar. El fallback de API del proyecto apunta al dominio público y no debe utilizarse para pruebas locales. La capa de autenticación del POS conserva la cookie con `credentials: 'include'` y maneja los errores 401.
