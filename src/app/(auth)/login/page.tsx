import { LoginForm } from "./login-form";
import { NewsTicker } from "@/components/dashboard/news-ticker";
import { tickerItemsForRole } from "@/lib/updates-content";

// « /login?espace=opco » : entrée des organismes clients du module OPCO. Écran neutre, sans la
// marque de Parleremploi ni les nouveautés internes de l'ERP.
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const espaceOpco = (await searchParams).espace === "opco";

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <div className="w-full max-w-sm">
        {espaceOpco ? (
          <div className="mb-8 text-center">
            <h1 className="text-2xl font-semibold tracking-tight">Espace OPCO</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Vos comptes prestataire auprès des 11 OPCO, au même endroit
            </p>
          </div>
        ) : (
          <div className="mb-8 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- asset statique */}
            <img src="/logo-pef.png" alt="" className="mx-auto mb-4 h-20 w-auto" />
            <h1 className="text-2xl font-semibold tracking-tight">ParlerEmploi Formation</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Pilotage de l&apos;organisme de formation
            </p>
          </div>
        )}
        <LoginForm />
        {!espaceOpco && <NewsTicker items={tickerItemsForRole(null, 3)} dismissible={false} className="mt-6" />}
      </div>
    </div>
  );
}
