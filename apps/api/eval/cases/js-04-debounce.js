/**
 * Atrasa a execução de `fn` até que `esperaMs` se passem sem novas chamadas.
 */
export function debounce(fn, esperaMs) {
  let timer;

  function debounced(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      fn.apply(this, args);
    }, esperaMs);
  }

  debounced.cancel = () => {
    clearTimeout(timer);
    timer = undefined;
  };

  return debounced;
}
