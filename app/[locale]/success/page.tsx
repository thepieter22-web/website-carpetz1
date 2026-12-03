import Stripe from "stripe";
import Image from "next/image";
import { getTranslations, unstable_setRequestLocale } from "next-intl/server";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

// Leest het bestelnummer uit de URL: altijd per bezoek opbouwen, nooit vooraf.
export const dynamic = "force-dynamic";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function generateMetadata({ params: { locale } }: { params: { locale: string } }) {
  const t = await getTranslations({ locale, namespace: "Meta.success" });
  return { title: t("title"), robots: { index: false } };
}

export default async function SuccessPage({
  params: { locale },
  searchParams,
}: {
  params: { locale: string };
  searchParams: { session_id?: string };
}) {
  unstable_setRequestLocale(locale);
  const t = await getTranslations("Success");
  const sessionId = searchParams.session_id;

  let orderNumber = t("unknown");
  let isDesign = false;
  let previewUrl = "";

  // Ongeldige of onvolledige sessie (bv. een oude link): de pagina toont dan gewoon "Onbekend" i.p.v. te crashen.
  if (sessionId?.startsWith("cs_")) {
    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId, {
        expand: ["payment_intent"],
      });
      const paymentIntent = session.payment_intent as Stripe.PaymentIntent | null;
      const metadata = paymentIntent?.metadata ?? {};
      orderNumber = metadata.orderNumber || t("unknown");
      isDesign = metadata.productKind === "design";
      // Enkel een voorvertoning uit onze eigen Blob-opslag tonen.
      if (/^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//.test(metadata.previewUrl ?? "")) previewUrl = metadata.previewUrl;
    } catch {}
  }

  // Design deurmatten: geen proefdruk, meteen in productie.
  const steps = t.raw(isDesign ? "designSteps" : "steps") as string[];

  return (
    <>
      <SiteHeader />

      <main className="min-h-screen bg-secondary/20">
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-20">
          <div className="rounded-2xl border bg-card p-6 text-center shadow-sm sm:p-10">
            <h1 className="font-serif text-3xl font-semibold sm:text-4xl">{t("title")}</h1>
            <p className="mt-4 text-muted-foreground">{t("paymentReceived")}</p>
            <p className="mt-4 font-medium text-[#C69C4D]">{t("orderNumber", { number: orderNumber })}</p>
            <p className="mt-2 text-muted-foreground">{isDesign ? t("designNext") : t("proofComing")}</p>

            {/* De bestelde mat rolt uit (zelfde animatie als op de designpagina). */}
            {previewUrl && (
              <div className="mt-8 flex justify-center pb-2">
                <div className="mat-peek relative w-36 sm:w-44">
                  <div className="mat-unroll-sheet relative overflow-hidden rounded-[4px] shadow-xl">
                    <Image
                      src={previewUrl}
                      alt={t("previewAlt")}
                      width={400}
                      height={600}
                      sizes="(min-width: 640px) 176px, 144px"
                      className="block h-auto w-full"
                    />
                  </div>
                  <div className="mat-unroll-roll absolute -inset-x-[3%]" />
                </div>
              </div>
            )}

            <div className="mt-8 space-y-1 rounded-lg bg-muted p-6 text-center">
              {steps.map((step) => (
                <p key={step}>{step}</p>
              ))}
            </div>

            <div className="mt-6 text-sm text-muted-foreground">
              <p>{t("questions")}</p>
              <p className="mt-1">{t("contact")}</p>
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
