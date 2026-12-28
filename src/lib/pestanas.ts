import { useSyncExternalStore } from 'react';

/**
 * La pestaña abierta de cada sección, fuera de la pantalla: así el menú, el buscador y el inicio pueden abrir una pestaña y saber
 * cuál se está viendo. Vive solo en memoria.
 */
export type ConPestanas = 'admin' | 'marketplaces' | 'estrategia' | 'analytics';

let abiertas: Partial<Record<ConPestanas, string>> = {};
const oyentes = new Set<() => void>();
const escuchar = (fn: () => void) => { oyentes.add(fn); return () => { oyentes.delete(fn); }; };

export function abrirPestana(seccion: ConPestanas, pestana: string) {
  if (abiertas[seccion] === pestana) return;
  abiertas = { ...abiertas, [seccion]: pestana };
  oyentes.forEach((fn) => fn());
}

export const usePestanas = () => useSyncExternalStore(escuchar, () => abiertas);

/** Como `useState`, para la pantalla que tiene las pestañas. */
export function usePestana(seccion: ConPestanas, inicial: string): [string, (pestana: string) => void] {
  return [usePestanas()[seccion] ?? inicial, (p) => abrirPestana(seccion, p)];
}

/** Baja hasta una parte de la pantalla; si todavía está cargando, la espera unos segundos. */
export function irAAncla(id: string) {
  const limite = Date.now() + 6_000;
  const intentar = () => {
    const el = document.getElementById(id);
    // Oculta (otra sección) todavía no tiene lugar en la pantalla.
    if (el && el.offsetParent !== null) {
      el.querySelector<HTMLElement>('[data-plegar][aria-expanded="false"]')?.click();
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    else if (Date.now() < limite) setTimeout(intentar, 120);
  };
  setTimeout(intentar, 50);
}
