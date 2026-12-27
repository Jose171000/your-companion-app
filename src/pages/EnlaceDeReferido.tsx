import { Navigate, useParams } from "react-router-dom";
import { CLAVE_DEL_CODIGO, guardarCodigo } from "@/lib/referidos-logic";

/** El enlace de quien recomienda (/r/codigo): se recuerda el código y se lleva a pedir la cuenta. */
export default function EnlaceDeReferido() {
  const { codigo } = useParams();
  if (codigo) {
    try { localStorage.setItem(CLAVE_DEL_CODIGO, guardarCodigo(codigo.slice(0, 60), Date.now())); } catch { /* sin almacenamiento: va en la dirección */ }
  }
  return <Navigate to={`/register?ref=${encodeURIComponent(codigo ?? "")}`} replace />;
}
