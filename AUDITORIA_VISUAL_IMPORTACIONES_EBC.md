# Auditoría visual y SEO — Importaciones EBC

**Actualización:** 3 de diciembre de 2026, después de aplicar y publicar ajustes.  
**Cobertura:** portada en navegador de escritorio y móvil emulado (390 × 844 px), catálogo público, páginas de producto/categoría, respuestas HTTP, código fuente y cruce con el reporte Seobility y el PDF del 31 de octubre. Los datos comerciales del catálogo se contrastaron con `/storeadmin/api/public/catalog`.

## Resultado ejecutivo

Se corrigieron y verificaron en producción los problemas técnicos y visuales que podían resolverse sin atribuir datos no confirmados: precio cero, plural de inventario, filtros vacíos, categorías sin productos, superposición de WhatsApp, jerarquía de precios, páginas de producto indexables, metadatos, archivos de rastreo, redirección canónica, charset, versión expuesta de NGINX y páginas 404. También se añadió el icono para inicio en iOS y texto de consulta sobre condiciones de compra.

La API pública ahora devuelve 88 productos y 9 categorías. Sigue habiendo 86 productos sin descripción y 24 sin marca confirmada; sus datos no se completaron por inferencia. El texto de envío, pagos, cambios/devoluciones y privacidad informa que esos detalles están sujetos a confirmación y enlaza al vendedor por WhatsApp. Para publicar políticas completas se necesitan datos aprobados por el negocio.

## Hallazgos cruzados con Seobility

El informe anterior de Seobility indicaba 59% de puntuación On-page: metadata 87%, page quality 48%, page structure 100%, links 63%, server 0% y external factors 0%. Esa medición corresponde a una ejecución previa y no se atribuye como calificación actual: no se ejecutó una nueva evaluación de Seobility después de los cambios.

| Hallazgo | Estado publicado | Evidencia/pendiente |
|---|---|---|
| `www` y dominio sin `www` servían la misma página | **Resuelto.** HTTP y HTTPS de `www` redirigen con 301 al host canónico `https://importacionesebc.store/`. | Verificado con `curl -I`; revisar nuevamente si cambia NGINX. |
| Meta description demasiado larga | **Ajustada.** Se acortó a “Productos de Estados Unidos en Importaciones EBC. Consulta disponibilidad y coordina tu pedido por WhatsApp.” | HTML vivo confirmado. No se midió de nuevo el ancho en píxeles de Seobility. |
| Recomendación de llegar a 800 palabras | **No se añadió texto para cumplir un conteo.** La portada informa de manera útil sobre el catálogo y las condiciones sujetas a confirmación. | No rellenar con contenido repetitivo. |
| Corrector marcó `dia` en vez de `día` | **No se cambió ningún nombre comercial.** La coincidencia del reporte podía pertenecer a un nombre de producto; no se encontró evidencia suficiente para renombrarlo. | Preservar nombres oficiales; corregir solo una frase común identificada con contexto. |
| Faltaba `apple-touch-icon` | **Resuelto.** Se publicó `/apple-touch-icon.png`, 180 × 180 px, generado desde el logo existente sobre el color de marca, y se enlazó desde el HTML. | Archivo disponible en producción. |
| Schema adicional en la portada | **Resuelto.** El HTML inicial de portada incorpora JSON-LD `Organization` y `WebSite`; las fichas conservan JSON-LD `Product`. | La ficha con precio cero omite `offers`, que no sería válido como oferta de valor cero. |
| No hay suficientes enlaces externos/opciones para compartir | **No se cambió.** Seobility lo presentaba como recomendación de baja prioridad, no como una falla funcional. | Mantener solo perfiles y enlaces oficiales que sean útiles. |
| Tiempo de respuesta de 0,41 s | **Sin optimización basada en una sola muestra.** | Se requiere medición repetible Lighthouse/CrUX para priorizar rendimiento. |
| Versión visible de NGINX y falta charset | **Resuelto.** La cabecera ahora presenta `Server: nginx` sin versión y `Content-Type: text/html; charset=utf-8`. | Confirmado en el dominio principal. Se revisó que `trimlybook.com` y `cesarvargas.tech` siguieran respondiendo 200 tras la recarga de NGINX. |
| Title, canonical, H1, ALT y encabezados | **Conservados y verificados en las páginas revisadas.** | Fichas y categorías tienen metadatos por URL; volver a rastrear en Search Console para medir indexación, que no es inmediata. |

## Hallazgos del PDF de auditoría SEO (31 de octubre de 2026)

| Hallazgo | Estado actual | Pendiente real |
|---|---|---|
| iPhone destacado publicado a `$0` | **Resuelto en presentación y compra.** El catálogo conserva el dato cero; portada y ficha muestran “Consultar precio”, no dejan agregarlo al carrito y abren WhatsApp con el nombre del producto en el mensaje. No se asignó un precio inventado. | El dueño del catálogo define el precio cuando lo confirme. |
| Mensaje de consulta configurable | **Disponible.** En `/admin`, el editor de categoría permite definir el mensaje heredable; cada producto puede dejarlo vacío para heredar o escribir uno propio. Placeholders: `{productName}` y `{storeName}`. Persistencia PostgreSQL, JSON API y catálogo público ya incluyen `priceInquiryMessage`. | Verificar con una sesión autenticada si se requiere confirmar el guardado desde la cuenta de administración. |
| No existían URLs rastreables por producto/categoría | **Resuelto.** Se generan HTML estáticos para 88 productos y 8 categorías públicas con contenido y metadatos por URL. | Google decide cuándo rastrear e indexar; comprobar la cobertura futura en Search Console. |
| `robots.txt`/`sitemap.xml` respondían HTML | **Resuelto.** `robots.txt` responde `text/plain`; `sitemap.xml` responde `text/xml` e incluye 97 URLs. | Mantener sincronizados rutas y generador de páginas cuando cambie el catálogo. |
| Faltaban title, description, canonical, Open Graph, Twitter y JSON-LD | **Mayormente resuelto.** Se publicaron metadatos individuales, canonical y schema; description de portada acortada. | Nueva evaluación de Seobility no ejecutada; la medición de octubre no debe tomarse como calificación actual. |
| Productos sin descripción/marca | **Pendiente editorial, no técnico.** De los 88 productos actuales, 86 no tienen descripción propia y 24 no tienen marca. Las fichas usan un fallback factual para orientar la consulta, pero no se modificaron los datos fuente. | Completar con ficha, fabricante/modelo y atributos confirmados por el negocio. No inferirlos a partir de una foto o nombre ambiguo. |
| Marcas/filtros sin productos | **Resuelto visualmente.** Las marcas sin productos y las categorías sin productos disponibles no aparecen como opciones vacías. | Revisar cuando se agreguen nuevas categorías. |
| Información de envío, pago, cambios/devolución y privacidad | **Se añadió texto general solicitado:** estos aspectos están sujetos a confirmación y se invita a pedir detalles al vendedor por WhatsApp. Está en la portada, fichas de producto y flujo del carrito. | No se publicaron políticas completas porque todavía no se han proporcionado tiempos, cobertura, medios de pago o condiciones aprobadas. |
| Nombres en inglés/calidad desigual | **Sin traducciones automáticas.** Se mantienen nombres comerciales y de producto tal como aparecen en catálogo. | Si el negocio entrega nombres y datos aprobados, enriquecer las fichas de forma editorial. |
| Rendimiento/Core Web Vitals | **Sin conclusión nueva.** El PDF no ofrece medición repetible y esta actualización no corrió Lighthouse ni CrUX. | Hacer medición de laboratorio y datos de campo antes de cambiar imágenes o arquitectura. |

## Hallazgos visuales del storefront

| Hallazgo original | Estado publicado | Verificación |
|---|---|---|
| Precio de tarjeta demasiado grande | **Ajustado.** El precio de tarjeta quedó en tamaño moderado (18 px en escritorio, 15 px en móvil); la ficha conserva jerarquía legible. | Build de producción y visita en viewport de 390 px. |
| Botón flotante de WhatsApp cubría acciones en móvil | **Resuelto.** El botón flotante se oculta mientras cubre una acción principal visible. | Inicio móvil emulado; consola del navegador sin errores. |
| Aviso `¡Últimas 1 unidades!` | **Resuelto.** Para inventario controlado con stock 1 se muestra `¡Última unidad!`; cantidades mayores usan plural. | Código desplegado; el ajuste de umbral se hereda por producto/categoría. |
| Categorías sin productos o imagen vacía | **Resuelto visualmente.** Se excluyen categorías sin productos disponibles y se usa la imagen de producto como alternativa cuando falta imagen de categoría. | Inicio vivo mostró solo categorías con productos y conteos. |
| Marcas con `(0)` productos | **Resuelto.** Las opciones se calculan con productos públicos y no muestran marcas vacías. | Inicio vivo: filtros sin opciones con cero productos. |
| Dos destacados ocupaban cuatro columnas | **Ajustado.** La grilla de destacados se dimensiona al número de tarjetas. | Estilo incorporado al bundle vigente. |
| iPhone con `$0` | **Resuelto.** En destacados y ficha aparece “Consultar precio” con enlace que incluye el nombre del producto. No se muestra botón para carrito. | Navegador: el enlace observado abre `wa.me` con consulta para “iPhone 18 pro y 18 pro max”; el texto visible no contiene `$0`. |
| Ficha informativa de compra | **Ajustada.** La portada y cada ficha indican que los términos se confirman con el vendedor, con acceso a WhatsApp. | Texto verificado en HTML desplegado y navegador. |
| Breadcrumb de ficha se superponía con el logo al desplazarse | **Resuelto.** El encabezado SEO ya no es sticky; la ruta conserva espacio propio y se puede envolver en pantallas estrechas. | Ficha revisada en escritorio y móvil emulados: encabezado termina en y=63 px, breadcrumb inicia en y=87 px, sin superposición. |

## Revisión técnica y evidencia de producción

- `npm run build` completó correctamente con variables explícitas: `VITE_STORE_ADMIN_API=/storeadmin/api`, `VITE_STORE_ID=importaciones-ebc` y `SEO_CATALOG_URL=https://importacionesebc.store/storeadmin/api/public/catalog`.
- Backend: `npm test` pasó 6 pruebas; `node --check` pasó para `server.js`, `store.js` y `postgres-store.js`.
- Antes del cambio del esquema se guardó `pg_dump` comprimido con permisos `600` en el servidor y se respaldaron los cuatro archivos de backend afectados. Se desplegó solo el servicio `app`; el contenedor PostgreSQL siguió activo.
- El catálogo público en vivo respondió 200 con 88 productos y 9 categorías, todas con el nuevo campo `priceInquiryMessage`.
- La portada y las rutas `/sales`, `/admin`, `/robots.txt`, `/sitemap.xml` respondieron 200; un producto y una ruta no existente confirmaron 404 real.
- `https://www.importacionesebc.store/` y `http://www.importacionesebc.store/` redirigieron a `https://importacionesebc.store/`.
- La ficha del iPhone respondió 200 con “Consultar precio”, nota de confirmación, CTA de WhatsApp y schema Product sin oferta de precio cero.
- La consola del navegador no reportó errores al revisar la ficha del producto y la portada.

## Pendientes que sí requieren datos del negocio

1. Confirmar precio del iPhone 18 pro y 18 pro max, si se desea reemplazar “Consultar precio”.
2. Enviar las descripciones y marcas correctas de los 86/24 registros incompletos, priorizando productos destacados.
3. Compartir las condiciones aprobadas para publicar tiempos y cobertura de envío, medios de pago, cambios/devoluciones y privacidad. Mientras tanto, el sitio las presenta expresamente como sujetas a confirmación y enlaza con el vendedor.
4. Repetir evaluación Seobility y tomar medición Lighthouse/CrUX para conocer las métricas posteriores. No se afirma una nueva puntuación ni una mejora en Core Web Vitals.
