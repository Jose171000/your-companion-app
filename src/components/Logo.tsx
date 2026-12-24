import { cn } from "@/lib/utils";

/** El logo de Synkro. En modo oscuro las letras van en blanco. La altura se define con `className` («h-8»). */
export function Logo({ className }: { className?: string }) {
  return (
    <>
      <img src="/synkro-logo.png" alt="Synkro AI" className={cn("w-auto object-contain dark:hidden", className)} />
      <img src="/synkro-logo-oscuro.png" alt="Synkro AI" className={cn("w-auto object-contain hidden dark:block", className)} />
    </>
  );
}
