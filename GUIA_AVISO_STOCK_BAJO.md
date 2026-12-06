# Cómo activar el aviso de pocas unidades

El aviso se configura al editar una categoría o un producto. Si no configuras un umbral, el aviso queda apagado. El producto debe tener activado **Controlar inventario** para que se muestre.

## Activarlo para un solo producto

Ejemplo: **Camiseta Under Armour Project Rock – Blanco crema**.

1. Entra a [importacionesebc.store/admin](https://importacionesebc.store/admin) e inicia sesión.
2. Abre **Productos** y busca la camiseta.
3. Pulsa **Editar**.
4. En **Aviso de stock bajo**, selecciona **Umbral propio**.
5. En **Umbral propio**, escribe la cantidad desde la que quieres mostrar el aviso. Por ejemplo, escribe `3` para mostrarlo cuando queden 3 unidades o menos.
6. Pulsa **Guardar cambios**.

Con un umbral de `3`, si quedan 3 unidades se muestra **“¡Últimas 3 unidades!”**; si queda 1, **“¡Última unidad!”**. Cuando el stock llega a cero, se muestra **“Agotado”**.

## Aplicarlo a todos los productos de una categoría

1. Entra a **Categorías** y pulsa **Editar** en la categoría deseada.
2. En **Umbral de stock bajo**, escribe la cantidad. Por ejemplo, `5` muestra el aviso cuando quedan 5 unidades o menos.
3. Guarda los cambios.
4. En cada producto que deba usar ese valor, deja **Aviso de stock bajo** en **Heredar de la categoría**.

## Qué significa cada opción en un producto

- **Heredar de la categoría:** usa el umbral configurado en su categoría.
- **Desactivar aviso:** no muestra aviso para ese producto, aunque su categoría tenga un umbral.
- **Umbral propio:** usa la cantidad definida en ese producto y reemplaza la de la categoría.

El aviso solo se muestra si **Controlar inventario** está activado y hay más de cero unidades. El valor `0` en una categoría significa que el aviso está apagado para los productos que heredan ese ajuste.
