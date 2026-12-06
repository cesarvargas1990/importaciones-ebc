const CART_STORAGE_KEY = 'importaciones-ebc-cart-v1';

export function readCart() {
  try {
    const value = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value.filter(item => item && item.id && Number(item.quantity) > 0) : [];
  } catch {
    return [];
  }
}

export function persistCart(items) {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // El carrito sigue funcionando en memoria si el navegador bloquea el almacenamiento.
  }
}
