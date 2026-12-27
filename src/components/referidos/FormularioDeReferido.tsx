import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { NuevoReferido } from "@/lib/referidos-api";
import { NECESIDADES, Necesidad, telefonoValido } from "@/lib/referidos-logic";

export const claseDeLista = "h-11 w-full rounded-md border dark:border-white/10 bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

export function Campo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return <label className="block space-y-1.5 min-w-0"><span className="text-sm font-medium">{titulo}</span>{children}</label>;
}

/** Los datos de un referido. `antes` permite pedir algo más (la agencia elige quién lo recomendó). */
export function FormularioDeReferido({ onEnviar, enviando, listo = true, antes }: { onEnviar: (r: NuevoReferido) => void; enviando: boolean; listo?: boolean; antes?: React.ReactNode }) {
  const [nombre, setNombre] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [telefono, setTelefono] = useState("");
  const [necesita, setNecesita] = useState<Necesidad>("gestion");
  const [revisado, setRevisado] = useState(false);
  const malTelefono = revisado && !telefonoValido(telefono);

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    setRevisado(true);
    if (!nombre.trim() || !telefonoValido(telefono) || !listo || enviando) return;
    onEnviar({ name: nombre.trim(), company: empresa.trim() || undefined, phone: telefono.trim(), need: necesita });
  };

  return (
    <form className="space-y-4" onSubmit={enviar} noValidate>
      {antes}
      <Campo titulo="Nombre">
        <Input className="h-11" maxLength={120} value={nombre} onChange={(e) => setNombre(e.target.value)} aria-invalid={revisado && !nombre.trim()} />
        {revisado && !nombre.trim() && <span className="block text-xs text-destructive dark:text-red-400">Escribe el nombre de tu referido.</span>}
      </Campo>
      <Campo titulo="Empresa o tienda (opcional)"><Input className="h-11" maxLength={120} value={empresa} onChange={(e) => setEmpresa(e.target.value)} /></Campo>
      <Campo titulo="WhatsApp">
        <Input className="h-11" type="tel" maxLength={30} placeholder="+51" value={telefono} onChange={(e) => setTelefono(e.target.value)} aria-invalid={malTelefono} />
        {malTelefono && <span className="block text-xs text-destructive dark:text-red-400">Escribe un número completo, como 987 654 321.</span>}
      </Campo>
      <Campo titulo="Qué necesita">
        <select className={claseDeLista} value={necesita} onChange={(e) => setNecesita(e.target.value as Necesidad)}>
          {Object.entries(NECESIDADES).map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
        </select>
      </Campo>
      <Button type="submit" disabled={enviando || !listo} className="h-11 w-full bg-[#FFD21E] font-bold text-[#111111] hover:bg-[#F5C400]">
        {enviando && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Registrar referido
      </Button>
    </form>
  );
}
