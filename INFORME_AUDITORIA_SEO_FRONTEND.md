# Auditoría SEO de desarrollo — Importaciones EBC

**Fecha:** 3 de diciembre de 2026  
**Sitio revisado:** [https://importacionesebc.store](https://importacionesebc.store)  
**Alcance:** oportunidades que puede ejecutar el equipo de frontend; auditoría de solo lectura. Dos agentes revisaron el sitio publicado y el código por separado. No se implementaron cambios.

## Resumen ejecutivo

Hay cuatro correcciones inmediatas de rastreo y contenido: publicar `robots.txt` y `sitemap.xml` reales, completar los metadatos del documento, crear páginas con URL propia para los productos y manejar las rutas desconocidas como páginas inexistentes. La limitación común es que el servidor entrega una carcasa HTML vacía y React carga el catálogo después; por eso conviene acompañar las páginas indexables con renderizado previo o renderizado en servidor.

## Hallazgos priorizados

| Prioridad | Hallazgo | Esfuerzo | Impacto SEO esperado |
|---|---|---:|---|
| P1 | `robots.txt` y `sitemap.xml` devuelven la aplicación HTML | Bajo | Alto para rastreo |
| P1 | No hay URL indexable por producto | Alto | Alto para búsquedas de producto |
| P1 | El HTML inicial no contiene el catálogo | Alto | Alto para descubrimiento y consistencia |
| P2 | Metadatos genéricos y sin metadatos sociales/canonical | Bajo | Medio |
| P2 | Toda ruta desconocida muestra la tienda con HTTP 200 | Bajo/medio | Medio; evita páginas “soft 404” |
| P3 | Las imágenes del catálogo no declaran carga diferida ni dimensiones | Bajo | Bajo/medio; rendimiento y experiencia |

### 1. Publicar archivos reales de rastreo

**Evidencia.** En la comprobación del 3 de diciembre, `/robots.txt` y `/sitemap.xml` respondieron `200 text/html` y el mismo documento HTML de la portada. En el repo, `public/` contiene imágenes y favicon, pero no esos dos archivos; el shell permite que el fallback de la SPA responda para las rutas desconocidas.

**Acción.** Añadir `public/robots.txt` con reglas explícitas para permitir el catálogo y excluir rutas privadas como `/admin` y `/sales`; incluir la URL absoluta del sitemap. Generar `public/sitemap.xml` con la portada y, una vez existan páginas públicas de producto/categoría, incluir sus URLs canónicas activas. Revisar que el servidor priorice los archivos existentes antes del fallback.

**Criterio de cierre.** Ambos endpoints responden `200` con `text/plain` y `application/xml` respectivamente; el XML valida y el sitemap solo lista URLs públicas canónicas.

### 2. Dar una URL permanente a cada producto

**Evidencia.** `src/Storefront.jsx:72` abre los detalles mediante `onOpen(product)` en una tarjeta; `src/Storefront.jsx:183-187` representa el detalle como modal. La ruta de la aplicación en `src/Storefront.jsx:103` solo distingue `/admin` y `/sales`; el resto presenta el storefront. No se observa una ruta de detalle de producto.

**Acción.** Crear rutas legibles y estables, por ejemplo `/productos/<slug>`, con contenido de producto rastreable: nombre, marca/categoría, descripción, precio y disponibilidad cuando corresponda. La navegación a detalle debe actualizar la URL y permitir compartir/recargar la página; generar canonical y metadatos propios por producto. Añadir enlaces HTML rastreables desde el catálogo y el sitemap. Acordar primero la forma del slug y la resolución de producto para que sobreviva a cambios de nombre.

**Criterio de cierre.** Una URL de producto abre y recarga ese producto directamente, tiene canonical propio y aparece como enlace en el catálogo y sitemap.

### 3. Servir contenido indexable en el HTML inicial

**Evidencia.** La respuesta HTML de `/` observada en producción contiene el contenedor vacío `#root` y carga `/src/main.jsx`. En el código, `src/main.jsx:16` monta React y `src/Storefront.jsx:63` solicita `/public/catalog` desde el navegador. El catálogo y sus textos aparecen tras ejecutar JavaScript.

**Acción.** Para las páginas que se quieran posicionar —portada, categorías y productos— incorporar prerenderizado durante `build` o renderizado en servidor, usando los datos publicados del catálogo. Si por ahora se mantiene el cliente, conservar renderizado funcional para usuarios y crawlers, y validar cómo Google ve la versión renderizada; no depender exclusivamente de que todos los rastreadores ejecuten JavaScript.

**Criterio de cierre.** El HTML entregado para una URL pública incluye título, descripción principal y contenido central de esa URL sin depender de una petición cliente posterior; validar con inspección de URL/renderizado de Google.

### 4. Completar metadatos por página

**Evidencia.** `index.html:5-8` define viewport, color, favicon y un único título genérico. No contiene descripción, canonical, Open Graph ni Twitter Card. Como el catálogo se carga después de montar React, el documento inicial no ofrece metadatos específicos para una categoría o producto.

**Acción.** Definir título y descripción únicos para portada, categoría y producto; añadir canonical absoluta y metadatos Open Graph (`og:title`, `og:description`, `og:url`, `og:image`) y equivalentes Twitter. Usar texto e imagen existentes del catálogo, con fallback editorial para campos vacíos; evitar generar descripciones repetidas o promesas comerciales no verificadas. Emitir los metadatos dentro del HTML prerenderizado/servido de cada ruta.

**Criterio de cierre.** Cada ruta pública tiene título, descripción y canonical únicos y consistentes en el HTML inicial; compartir un producto muestra su nombre e imagen correctos.

### 5. Manejar rutas inexistentes como no encontradas

**Evidencia.** En producción, rutas no existentes consultadas como `/producto-inexistente` respondieron con el mismo shell HTML `200` de la portada. En `src/Storefront.jsx:103`, cualquier ruta distinta a `/admin` o `/sales` termina en `<Storefront />`.

**Acción.** Añadir una vista 404 para slugs de producto/categoría que no existan, con enlaces útiles al catálogo. Marcar esa vista como `noindex`. Si el alojamiento actual siempre aplica fallback a `index.html` con estado `200`, coordinar el ajuste del hosting para entregar estado HTTP `404` en rutas desconocidas; una vista cliente por sí sola no cambia el estado HTTP.

**Criterio de cierre.** Una URL inexistente no presenta la portada como si fuera el recurso solicitado; el servidor o la capa de hosting responde 404 y la interfaz ofrece navegación de retorno.

### 6. Mejorar carga de imágenes en el catálogo

**Evidencia.** `src/Storefront.jsx:72` renderiza imágenes de tarjetas con `src` y `alt`, pero sin `loading`, `decoding`, `width` o `height`. En cambio, las imágenes dentro de detalles enriquecidos sí reciben `loading="lazy"` y `decoding="async"` (`src/Storefront.jsx:155-177`).

**Acción.** Añadir dimensiones conocidas para reservar espacio y reducir saltos de layout. Usar `loading="lazy"` y `decoding="async"` para tarjetas fuera del primer viewport; priorizar la imagen principal visible inicialmente y no diferirla. Mantener `alt` descriptivo, que ya se define con el nombre del producto.

**Criterio de cierre.** Las imágenes conservan proporción antes de descargar; las imágenes fuera del primer viewport se difieren y la primera imagen visible no queda retrasada.

## Orden sugerido de ejecución

1. Publicar `robots.txt` y sitemap; comprobar MIME, contenido y URLs.
2. Resolver URLs permanentes de producto y estados de ruta 404.
3. Implementar prerenderizado/renderizado de rutas indexables y metadatos por ruta.
4. Ajustar carga y dimensiones de imágenes.
5. Volver a validar con Google Search Console, inspección de URL, Rich Results Test y medición de rendimiento móvil.

## Límites de esta auditoría

La revisión combinó lectura del repositorio y respuestas HTTP públicas observadas el 3 de diciembre de 2026. No se usaron Search Console, analítica, Lighthouse/PageSpeed, pruebas de indexación real ni sesión móvil visual; por eso el informe identifica oportunidades técnicas verificables y no estima tráfico, posiciones o conversiones. La presencia de JavaScript por sí sola no demuestra que Google no indexe una página; el riesgo aquí es la dependencia de renderizado cliente, más la ausencia de URLs y metadatos específicos.

## Referencias

- [Google Search Central: JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)
- [Google Search Central: Build and submit a sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [Google Search Central: Control snippets in search results](https://developers.google.com/search/docs/appearance/snippet)
- [Google Search Central: Product structured data](https://developers.google.com/search/docs/appearance/structured-data/product-snippet)
- [Google Search Central: Google Images SEO best practices](https://developers.google.com/search/docs/appearance/google-images)
