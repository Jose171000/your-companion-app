/**
 * Dónde se crea una cuenta nueva. Con VITE_URL_DE_ALTA (https) al compilar, «Crear cuenta» lleva a la página de pago:
 * al confirmarse el pago, la cuenta se crea sola y llega el correo para elegir la contraseña. Sin ella se usa el
 * formulario de la app, con aprobación manual. Los invitados a una tienda no pasan por aquí (/invitacion/registro).
 */
export function enlaceDeAlta(base: string | undefined, codigo: string | null): string | null {
  if (!base?.trim()) return null;
  try {
    const url = new URL(base.trim());
    if (url.protocol !== "https:") return null;
    if (codigo) url.searchParams.set("ref", codigo);
    return url.toString();
  } catch {
    return null;
  }
}
