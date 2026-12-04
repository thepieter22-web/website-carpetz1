"use client";

import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PaymentIcons } from "@/components/payment-icons";
import { Link } from "@/navigation";
import { calculateOrderTotals, parseOrderSpec } from "@/lib/mat-config";
import { usePriceFormatter } from "@/lib/format";
import { readOrderAsset, readOrderSummary, type OrderSummary } from "@/lib/order-assets";
import { isPostcodeFormat, useAddressAssist, type AddressCheck } from "@/components/cart/use-address-assist";
import {
  DELIVERY_COUNTRIES,
  determineVat,
  hasValidVatFormat,
  needsViesCheck,
  normalizeVatNumber,
  type CountryCode,
  type ViesStatus,
} from "@/lib/vat";

type TextField =
  | "company"
  | "vatNumber"
  | "firstName"
  | "lastName"
  | "email"
  | "phone"
  | "street"
  | "postalCode"
  | "city"
  | "deliveryStreet"
  | "deliveryPostalCode"
  | "deliveryCity";

type FieldErrorKey = "required" | "invalidEmail" | "invalidPhone" | "invalidPostcode";

type ViesState =
  | { status: "idle" | "checking" }
  | { status: ViesStatus; vatNumber: string; name: string | null; key: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const PHONE_PREFIXES = { BE: "+32", NL: "+31" } as const;
type PhonePrefix = (typeof PHONE_PREFIXES)[CountryCode];

/**
 * Telefoonnummer met landcode: "0470 12 34 56" + "+32" → { prefix: "+32", national: "470123456" }.
 * Typt de klant zelf een internationaal nummer (+31…, 0031…), dan wint dat.
 */
function parsePhone(prefix: PhonePrefix, value: string) {
  const raw = value.trim();
  let digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+") || digits.startsWith("00")) {
    digits = digits.replace(/^00/, "");
    const own = (Object.values(PHONE_PREFIXES) as string[]).find((p) => digits.startsWith(p.slice(1)));
    if (own) return { prefix: own as PhonePrefix, national: digits.slice(own.length - 1).replace(/^0/, "") };
  }
  return { prefix, national: digits.replace(/^0/, "") };
}

/** België: 8 cijfers (vast) of 9 (gsm); Nederland: 9 cijfers, telkens zonder de 0 vooraan. */
function isValidPhone(prefix: PhonePrefix, value: string) {
  const p = parsePhone(prefix, value);
  return p.prefix === "+31" ? p.national.length === 9 : p.national.length === 8 || p.national.length === 9;
}

// Volgorde = volgorde op het scherm (eerste fout krijgt de focus).
const FIELD_ORDER: TextField[] = [
  "company",
  "vatNumber",
  "firstName",
  "lastName",
  "email",
  "phone",
  "postalCode",
  "city",
  "street",
  "deliveryPostalCode",
  "deliveryCity",
  "deliveryStreet",
];

export default function CartPage({
  searchParams,
}: {
  searchParams: Record<string, string | undefined>;
}) {
  const t = useTranslations("Cart");
  const tPayment = useTranslations("Payment");
  const tAll = useTranslations();
  const locale = useLocale();
  const formatPrice = usePriceFormatter();

  // Enkel specificaties komen uit de URL; prijzen worden hier alleen
  // voor weergave berekend. De checkout API rekent zelf opnieuw.
  const spec = parseOrderSpec(searchParams);

  const matName = spec
    ? tAll(`MatTypes.${spec.type === "outdoor" ? spec.outdoorSubtype : spec.indoorSubtype}.title`)
    : "";

  const [customerType, setCustomerType] = useState("particulier");
  const [sameAddress, setSameAddress] = useState(true);
  const [country, setCountry] = useState<CountryCode>("BE");
  const [deliveryCountry, setDeliveryCountry] = useState<CountryCode>("BE");
  const [phonePrefix, setPhonePrefix] = useState<PhonePrefix>("+32");
  const [values, setValues] = useState<Record<TextField, string>>({
    company: "",
    vatNumber: "",
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    street: "",
    postalCode: "",
    city: "",
    deliveryStreet: "",
    deliveryPostalCode: "",
    deliveryCity: "",
  });
  const [errors, setErrors] = useState<Partial<Record<TextField, FieldErrorKey>>>({});
  const [vatTouched, setVatTouched] = useState(false);
  const [vies, setVies] = useState<ViesState>({ status: "idle" });
  const [submitting, setSubmitting] = useState(false);
  const [previewImage, setPreviewImage] = useState("");
  const [summary, setSummary] = useState<OrderSummary>({ kind: "logomat" });
  const fieldRefs = useRef<Partial<Record<TextField, HTMLInputElement | null>>>({});

  useEffect(() => {
    const image = readOrderAsset("matPreview");
    if (image) setPreviewImage(image);
    setSummary(readOrderSummary());
  }, []);

  const isBusiness = customerType === "zakelijk";
  const hasSeparateDelivery = isBusiness && !sameAddress;
  // Het leveringsland bepaalt de btw.
  const effectiveDeliveryCountry = hasSeparateDelivery ? deliveryCountry : country;
  const checkVat = needsViesCheck(effectiveDeliveryCountry, isBusiness);
  const normalizedVat = normalizeVatNumber(values.vatNumber, country);
  const vatFormatOk = hasValidVatFormat(normalizedVat.country, normalizedVat.number);
  const viesKey = `${normalizedVat.full}|${effectiveDeliveryCountry}`;

  // Live controle bij VIES (enkel als het btw-nummer tot 0% kan leiden).
  useEffect(() => {
    if (!checkVat || !vatFormatOk) {
      setVies({ status: "idle" });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setVies({ status: "checking" });
      try {
        const response = await fetch("/api/vat/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            vatNumber: normalizedVat.full,
            country,
            deliveryCountry: effectiveDeliveryCountry,
          }),
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data?.error);
        setVies({ status: data.status, vatNumber: data.vatNumber, name: data.name, key: viesKey });
      } catch (error) {
        if (controller.signal.aborted) return;
        setVies({ status: "unavailable", vatNumber: normalizedVat.full, name: null, key: viesKey });
      }
    }, 600);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // viesKey bevat nummer + leveringsland; country enkel als prefix-terugval.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkVat, vatFormatOk, viesKey, country]);

  const currentVies = "key" in vies && vies.key === viesKey ? vies : null;
  const vatDecision = determineVat({
    deliveryCountry: effectiveDeliveryCountry,
    isBusiness,
    vies: currentVies,
  });
  const totals = spec ? calculateOrderTotals(spec, vatDecision.rate) : null;
  const isZeroRate = vatDecision.treatment === "intra_community";

  // Particulieren zien alles incl. btw (zoals op de productpagina), bedrijven excl. btw.
  const showInclVat = !isBusiness && vatDecision.rate > 0;
  const round = (n: number) => Math.round(n * 100) / 100;
  const productVat = totals ? round(totals.productExclVat * vatDecision.rate) : 0;
  const shippingVat = totals ? round(totals.vat - productVat) : 0;

  const isDesign = summary.kind === "design";
  // Maat zoals in de configurator: design deurmatten "diepte × breedte", logomatten "breedte × hoogte".
  const sizeLabel = spec ? (isDesign ? `${spec.height} × ${spec.width} cm` : `${spec.width} × ${spec.height} cm`) : "";
  const productTitle = isDesign ? `${summary.name} – ${summary.color}` : matName;
  // Design deurmatten: voor de klant "gratis verzending"; de verzendkost zit in de matprijs (het totaal blijft gelijk).
  const shippingRow = (amount: string, label: string) => (
    <div className="flex justify-between gap-4">
      <span>{isDesign ? t("shippingFree") : label}</span>
      <span className={isDesign ? "font-medium text-green-700" : undefined}>{isDesign ? t("free") : amount}</span>
    </div>
  );
  const editHref = spec && summary.kind === "design"
    ? {
        pathname: "/design-deurmatten/[slug]" as const,
        params: { slug: summary.slug },
        query: {
          wijzig: "1",
          kleur: summary.colorId,
          b: String(spec.width),
          d: String(spec.height),
          rand: spec.rubberBorder ? "1" : "0",
          plaatsing: spec.placement,
          onderzijde: spec.backing,
          ...(summary.repeat ? { herhaling: String(summary.repeat) } : {}),
        },
      }
    : { pathname: "/logomat" as const, query: { wijzig: "1" }, hash: "configurator" };
  const editLink = (
    <Link href={editHref} className="inline-flex min-h-12 items-center text-sm font-medium text-[#C69C4D] underline underline-offset-4 hover:text-[#B88D3C]">
      {t("edit")}
    </Link>
  );

  const detailRows: [string, string][] = spec
    ? [
        [t("dimensions"), sizeLabel],
        [t("rubberBorder"), spec.rubberBorder ? t("yes") : t("no")],
        [t("placement"), spec.placement === "frame" ? (isDesign ? t("placementRecess") : t("placementFrame")) : t("placementFloor")],
        ...(isDesign || spec.backing === "tpe"
          ? [[t("backing"), spec.backing === "tpe" ? t("backingTpe") : t("backingVinyl")] as [string, string]]
          : []),
        [t("quantity"), String(spec.quantity)],
      ]
    : [];

  // Design deurmatten: geen voordelenlijst (de logomat toont proefdruk, productie en levering).
  const perks = isDesign ? [] : (t.raw("perks") as string[]);

  const activeFields = FIELD_ORDER.filter((name) => {
    if (name === "company" || name === "vatNumber") return isBusiness;
    if (name.startsWith("delivery")) return hasSeparateDelivery;
    return true;
  });

  const validateField = (name: TextField, value: string): FieldErrorKey | undefined => {
    const trimmed = value.trim();
    if (!trimmed) return "required";
    if (name === "email" && !EMAIL_PATTERN.test(trimmed)) return "invalidEmail";
    if (name === "phone" && !isValidPhone(phonePrefix, trimmed)) return "invalidPhone";
    if (name === "postalCode" && !isPostcodeFormat(country, trimmed)) return "invalidPostcode";
    if (name === "deliveryPostalCode" && !isPostcodeFormat(deliveryCountry, trimmed)) return "invalidPostcode";
    return undefined;
  };

  const setValue = (name: TextField, value: string) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    // Een getoonde fout verdwijnt zodra het veld correct is.
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
    }
  };

  const handleCheckout = async () => {
    if (!spec || submitting) return;

    const newErrors: Partial<Record<TextField, FieldErrorKey>> = {};
    for (const name of activeFields) {
      const error = validateField(name, values[name]);
      if (error) newErrors[name] = error;
    }
    setErrors(newErrors);

    const firstInvalid = activeFields.find((name) => newErrors[name]);
    if (firstInvalid) {
      const input = fieldRefs.current[firstInvalid];
      input?.focus({ preventScroll: true });
      input?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setSubmitting(true);
    try {
      const trimmed = Object.fromEntries(
        activeFields.map((name) => [name, values[name].trim()])
      ) as Partial<Record<TextField, string>>;
      const phone = parsePhone(phonePrefix, values.phone);
      trimmed.phone = `${phone.prefix} ${phone.national}`;
      // Nederlandse postcode netjes als "1012 JS" doorsturen.
      const formatPostcode = (c: CountryCode, v?: string) =>
        c === "NL" && v ? v.replace(/\s+/g, "").toUpperCase().replace(/^(\d{4})([A-Z]{2})$/, "$1 $2") : v;
      trimmed.postalCode = formatPostcode(country, trimmed.postalCode);
      if (trimmed.deliveryPostalCode) trimmed.deliveryPostalCode = formatPostcode(deliveryCountry, trimmed.deliveryPostalCode);

      const response = await fetch("/api/create-checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          previewImage: readOrderAsset("matPreview"),
          logoImage: readOrderAsset("matLogo"),
          // Patroonmat: design + herhaling voor het interne drukbestand (de server controleert alles).
          printSpec: (() => {
            try {
              return JSON.parse(readOrderAsset("matPrint") || "null");
            } catch {
              return null;
            }
          })(),
          // Eigen teksten op de mat (inhoud, lettertype, kleur) voor de productie.
          // Naam en kleur van een design deurmat, voor de productnaam op de betaalpagina van Stripe.
          summary,
          customTexts: (() => {
            try {
              return JSON.parse(readOrderAsset("matTexts") || "[]");
            } catch {
              return [];
            }
          })(),
          // Taal van de klant: bepaalt de taal van Stripe, de bevestigingsmail en de factuur.
          locale,
          // Enkel productspecificaties, geen prijzen of btw-tarief: de server beslist zelf.
          product: spec,
          customerType,
          ...trimmed,
          country,
          ...(hasSeparateDelivery ? { deliveryCountry } : {}),
        }),
      });

      const data = await response.json();

      if (data.url) {
        window.location.href = data.url;
        return;
      }
      alert(data.error || t("checkoutError"));
    } catch {
      alert(t("checkoutError"));
    }
    setSubmitting(false);
  };

  const field = (
    name: TextField,
    placeholder: string,
    extra: InputHTMLAttributes<HTMLInputElement> = {},
    after?: ReactNode,
    before?: ReactNode
  ) => {
    const error = errors[name];
    const errorId = `${name}-error`;
    return (
      <div className="flex min-w-0 flex-col gap-1">
        <label htmlFor={name} className="text-sm font-medium">
          {placeholder}
        </label>
        <div className="flex gap-2">
        {before}
        <input
          ref={(el) => {
            fieldRefs.current[name] = el;
          }}
          id={name}
          name={name}
          required
          aria-required="true"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : after ? `${name}-status` : undefined}
          className={`min-h-12 w-full rounded-lg border bg-card p-3 text-base sm:text-sm ${
            error ? "border-destructive ring-1 ring-destructive" : ""
          }`}
          value={values[name]}
          onChange={(e) => setValue(name, e.target.value)}
          onBlur={(e) => {
            if (name === "vatNumber") setVatTouched(true);
            // Na een eerste poging tot afrekenen: meteen terugkoppeling bij elk veld.
            if (Object.keys(errors).length > 0) {
              setErrors((prev) => ({ ...prev, [name]: validateField(name, e.target.value) }));
            }
          }}
          {...extra}
        />
        </div>
        {error && (
          <p id={errorId} className="text-sm text-destructive">
            {t(`errors.${error}`)}
          </p>
        )}
        {!error && after}
      </div>
    );
  };

  const countrySelect = (
    id: string,
    value: CountryCode,
    onChange: (value: CountryCode) => void,
    autoComplete: string
  ) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {t("country")}
      </label>
      <select
        id={id}
        name={id}
        required
        autoComplete={autoComplete}
        className="min-h-12 rounded-lg border bg-card p-3 text-base sm:text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value as CountryCode)}
      >
        {DELIVERY_COUNTRIES.map((code) => (
          <option key={code} value={code}>
            {t(`countries.${code}`)}
          </option>
        ))}
      </select>
    </div>
  );

  // Status van de btw-controle onder het btw-nummer.
  let vatStatus: ReactNode = null;
  if (isBusiness && checkVat && values.vatNumber.trim()) {
    let tone = "text-muted-foreground";
    let lines: string[] = [];
    if (vies.status === "checking") {
      lines = [t("vies.checking")];
    } else if (currentVies?.status === "valid") {
      const validLine = currentVies.name
        ? t("vies.valid", { name: currentVies.name })
        : t("vies.validNoName");
      if (isZeroRate) {
        tone = "text-emerald-700";
        lines = [validLine, t("vies.zeroRate")];
      } else {
        tone = "text-amber-700";
        lines = [validLine, t("vies.wrongCountry")];
      }
    } else if (currentVies?.status === "unavailable") {
      tone = "text-amber-700";
      lines = [t("vies.unavailable")];
    } else if (currentVies?.status === "invalid" || (!vatFormatOk && vatTouched)) {
      tone = "text-amber-700";
      lines = [t("vies.invalid")];
    }
    if (lines.length) {
      vatStatus = (
        <div id="vatNumber-status" role="status" aria-live="polite" className={`text-sm ${tone}`}>
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      );
    }
  }

  const hasErrors = Object.values(errors).some(Boolean);

  const mainAddress = useAddressAssist({
    country,
    postcode: values.postalCode,
    street: values.street,
    city: values.city,
    setCity: (v) => setValue("city", v),
    setStreet: (v) => setValue("street", v),
  });
  const deliveryAddress = useAddressAssist({
    country: deliveryCountry,
    postcode: values.deliveryPostalCode,
    street: values.deliveryStreet,
    city: values.deliveryCity,
    setCity: (v) => setValue("deliveryCity", v),
    setStreet: (v) => setValue("deliveryStreet", v),
  });

  // Onder de gemeente: keuze bij meerdere gemeenten met dezelfde postcode, of een onbekende postcode.
  const cityAssist = (name: TextField, assist: ReturnType<typeof useAddressAssist>, current: string) => {
    if (assist.unknownPostcode) {
      return (
        <p id={`${name}-status`} className="text-sm text-amber-700">
          {t("address.unknownPostcode")}
        </p>
      );
    }
    if (assist.places.length < 2) return undefined;
    return (
      <div id={`${name}-status`} className="flex flex-wrap items-center gap-x-2 text-sm">
        <span className="text-muted-foreground">{t("address.pickCity")}</span>
        {assist.places.map((place) => (
          <button
            key={place}
            type="button"
            onClick={() => assist.pickCity(place)}
            aria-pressed={current === place}
            className={`min-h-11 rounded-full px-1 underline underline-offset-4 sm:min-h-8 ${current === place ? "font-semibold text-foreground" : "text-[#C69C4D]"}`}
          >
            {place}
          </button>
        ))}
      </div>
    );
  };

  // Onder straat en huisnummer: resultaat van de controle in het adresregister.
  const streetAssist = (name: TextField, check: AddressCheck) =>
    check ? (
      <p id={`${name}-status`} role="status" className={`text-sm ${check === "ok" ? "text-emerald-700" : "text-amber-700"}`}>
        {check === "ok" ? t("address.found") : t("address.notFound")}
      </p>
    ) : undefined;

  const postcodeProps = (c: CountryCode, autoComplete: string): InputHTMLAttributes<HTMLInputElement> =>
    c === "NL"
      ? { autoComplete, inputMode: "text", autoCapitalize: "characters", maxLength: 7 }
      : { autoComplete, inputMode: "numeric", maxLength: 4 };

  const phonePrefixSelect = (
    <select
      aria-label={t("phonePrefix")}
      value={phonePrefix}
      onChange={(e) => setPhonePrefix(e.target.value as PhonePrefix)}
      className="min-h-12 shrink-0 rounded-lg border bg-card px-2 text-base sm:text-sm"
    >
      {(Object.entries(PHONE_PREFIXES) as [CountryCode, PhonePrefix][]).map(([code, prefix]) => (
        <option key={code} value={prefix}>
          {code} {prefix}
        </option>
      ))}
    </select>
  );

  // Ander land gekozen en nog geen telefoonnummer: landcode volgt mee.
  const changeCountry = (c: CountryCode) => {
    setCountry(c);
    if (!values.phone.trim()) setPhonePrefix(PHONE_PREFIXES[c]);
  };

  return (
    <>
      <SiteHeader />

      <main className="min-h-screen bg-secondary/20">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-16">
          <div className="mb-10">
            <h1 className="font-serif text-3xl font-semibold sm:text-5xl">{t("title")}</h1>
            <p className="mt-3 text-muted-foreground">{t("intro")}</p>
          </div>

          {/* Smartphone/tablet: meteen zien wat je bestelt en wat het kost (volledig overzicht onderaan). */}
          {spec && (
            <div className="-mt-4 mb-6 flex items-center gap-4 rounded-xl border bg-card p-4 shadow-sm lg:hidden">
              {previewImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewImage} alt="" className="h-20 w-16 shrink-0 rounded border bg-white object-contain" />
              )}
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 font-semibold leading-snug">{productTitle}</p>
                <p className="text-sm text-muted-foreground">{sizeLabel}</p>
                <a href="#order-summary" className="inline-flex min-h-11 items-center text-sm font-medium text-[#C69C4D] underline underline-offset-4">
                  {t("viewSummary")}
                </a>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-xs text-muted-foreground">{showInclVat ? t("totalIncl") : t("total")}</p>
                <p className="text-lg font-bold text-[#C69C4D]">{formatPrice(totals?.grandTotal ?? 0)}</p>
              </div>
            </div>
          )}

          <div className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
            {/* Linkerkolom */}
            <div className="min-w-0">
              <form
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  handleCheckout();
                }}
                className="rounded-xl border bg-card p-5 shadow-sm sm:p-8"
              >
                <h2 className="text-2xl font-semibold">{t("customerDetails")}</h2>

                <div className="mt-6 flex gap-3 sm:gap-4">
                  <button
                    type="button"
                    onClick={() => setCustomerType("particulier")}
                    className={`min-h-12 flex-1 rounded-lg border px-4 py-3 sm:flex-none ${!isBusiness ? "bg-[#C69C4D] text-white" : ""}`}
                  >
                    {t("private")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomerType("zakelijk")}
                    className={`min-h-12 flex-1 rounded-lg border px-4 py-3 sm:flex-none ${isBusiness ? "bg-[#C69C4D] text-white" : ""}`}
                  >
                    {t("business")}
                  </button>
                </div>

                <div className="mt-6 flex flex-col gap-4">
                  {isBusiness && (
                    <>
                      {field("company", t("companyName"), { autoComplete: "organization" })}
                      {field("vatNumber", t("vatNumber"), { autoCapitalize: "characters", spellCheck: false }, vatStatus)}
                    </>
                  )}

                  {field("firstName", t("firstName"), { autoComplete: "given-name" })}
                  {field("lastName", t("lastName"), { autoComplete: "family-name" })}
                  {field("email", t("email"), { type: "email", autoComplete: "email", inputMode: "email" })}
                  {field("phone", t("phone"), { type: "tel", autoComplete: "tel-national", inputMode: "tel" }, undefined, phonePrefixSelect)}

                  <h3 className="mt-8 text-lg font-semibold">
                    {isBusiness ? t("invoiceAddress") : t("deliveryAddress")}
                  </h3>

                  {countrySelect("country", country, changeCountry, "country")}
                  <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
                    {field("postalCode", t("postalCode"), postcodeProps(country, "postal-code"))}
                    {field("city", t("city"), { autoComplete: "address-level2" })}
                    {cityAssist("city", mainAddress, values.city) && (
                      <div className="col-span-2 -mt-1">{cityAssist("city", mainAddress, values.city)}</div>
                    )}
                  </div>
                  {field("street", t("street"), { autoComplete: "address-line1" }, streetAssist("street", mainAddress.check))}

                  {isBusiness && (
                    <label className="flex min-h-12 items-center gap-3 text-sm">
                      <input
                        type="checkbox"
                        className="size-5 shrink-0"
                        checked={sameAddress}
                        onChange={(e) => setSameAddress(e.target.checked)}
                      />
                      {t("sameAddress")}
                    </label>
                  )}

                  {hasSeparateDelivery && (
                    <>
                      <h3 className="mt-4 text-lg font-semibold">{t("deliveryAddress")}</h3>
                      {countrySelect("deliveryCountry", deliveryCountry, setDeliveryCountry, "shipping country")}
                      <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
                        {field("deliveryPostalCode", t("postalCode"), postcodeProps(deliveryCountry, "shipping postal-code"))}
                        {field("deliveryCity", t("city"), { autoComplete: "shipping address-level2" })}
                        {cityAssist("deliveryCity", deliveryAddress, values.deliveryCity) && (
                          <div className="col-span-2 -mt-1">{cityAssist("deliveryCity", deliveryAddress, values.deliveryCity)}</div>
                        )}
                      </div>
                      {field("deliveryStreet", t("street"), { autoComplete: "shipping address-line1" }, streetAssist("deliveryStreet", deliveryAddress.check))}
                    </>
                  )}
                </div>

                {/* Met Enter in een veld kan de klant ook verder (onzichtbare verzendknop). */}
                <button type="submit" className="sr-only" tabIndex={-1} aria-hidden="true" />
              </form>
            </div>

            {/* Rechterkolom */}
            <div id="order-summary" className="scroll-mt-24 self-start rounded-xl border bg-card p-5 shadow-sm sm:p-8 lg:sticky lg:top-24">
              <h2 className="mb-4 text-xl font-semibold">{t("summary")}</h2>

              {previewImage && (
                <div className="mb-6 flex h-[300px] items-center justify-center rounded-lg border bg-secondary/40 p-6 sm:p-8">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewImage}
                    alt={isDesign ? t("previewAltDesign") : t("previewAlt")}
                    className="max-h-full max-w-full rounded-[3px] object-contain shadow-md"
                  />
                </div>
              )}

              <div className="rounded-lg border p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {isDesign ? t("yourMatDesign") : t("yourMat")}
                </h3>
                <p className="mt-1 text-base font-semibold">{productTitle}</p>
                <dl className="mt-3 space-y-1.5 text-sm">
                  {detailRows.map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="text-right font-medium">{value}</dd>
                    </div>
                  ))}
                </dl>
                {spec && <div className="mt-1">{editLink}</div>}
              </div>

              <div className="mt-6 space-y-4">
                {showInclVat ? (
                  <>
                    <div className="flex justify-between gap-4">
                      <span>{t("productPriceIncl")}</span>
                      <span>{formatPrice(isDesign ? (totals?.grandTotal ?? 0) : (totals?.productExclVat ?? 0) + productVat)}</span>
                    </div>
                    {shippingRow(formatPrice((totals?.shipping ?? 0) + shippingVat), t("shippingIncl"))}
                  </>
                ) : (
                  <>
                    <div className="flex justify-between gap-4">
                      <span>{t("productPrice")}</span>
                      <span>{formatPrice(round((totals?.productExclVat ?? 0) + (isDesign ? (totals?.shipping ?? 0) : 0)))}</span>
                    </div>
                    {shippingRow(formatPrice(totals?.shipping ?? 0), t("shipping"))}
                    <div className="flex justify-between gap-4">
                      <span>{t("vat", { percent: Math.round(vatDecision.rate * 100) })}</span>
                      <span>{formatPrice(totals?.vat ?? 0)}</span>
                    </div>
                  </>
                )}
                {isZeroRate && (
                  <p className="text-xs leading-relaxed text-muted-foreground">{t("vatExemptNote")}</p>
                )}
                <div className="flex justify-between gap-4 border-t pt-4">
                  <span className="font-semibold">{showInclVat ? t("totalIncl") : t("total")}</span>
                  <span className="text-2xl font-bold text-[#C69C4D]">{formatPrice(totals?.grandTotal ?? 0)}</span>
                </div>
                {showInclVat && (
                  <p className="-mt-2 text-right text-xs text-muted-foreground">
                    {t("vatIncluded", { percent: Math.round(vatDecision.rate * 100), amount: formatPrice(totals?.vat ?? 0) })}
                  </p>
                )}
              </div>

              {perks.length > 0 && (
                <div className="mt-6 space-y-2 text-sm text-muted-foreground">
                  {perks.map((perk) => (
                    <p key={perk}>{perk}</p>
                  ))}
                </div>
              )}

              {hasErrors && (
                <p role="alert" className="mt-6 text-sm font-medium text-destructive">
                  {t("errors.formIncomplete")}
                </p>
              )}

              <button
                type="button"
                className="mt-4 min-h-12 w-full rounded-lg bg-[#C69C4D] px-6 py-4 font-medium text-white hover:bg-[#B88D3C] disabled:opacity-50"
                disabled={!spec || submitting || vies.status === "checking"}
                onClick={handleCheckout}
              >
                {t("checkout")}
              </button>

              <div className="mt-4 space-y-2 text-xs leading-relaxed text-muted-foreground">
                <p>{t("customNote")}</p>
                <p>
                  {t.rich("termsNote", {
                    terms: (chunks) => (
                      <Link href="/algemene-voorwaarden" className="underline underline-offset-2 hover:text-foreground">
                        {chunks}
                      </Link>
                    ),
                  })}
                </p>
                <p>
                  {t.rich("questions", {
                    tel: (chunks) => (
                      <a href="tel:+32488236581" className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-2 sm:min-h-0">
                        {chunks}
                      </a>
                    ),
                  })}
                </p>
              </div>

              {/* Betaalmethoden (Stripe) */}
              <div className="mt-4 flex flex-col items-center gap-2.5">
                <p className="text-xs text-muted-foreground">{tPayment("checkoutNote")}</p>
                <PaymentIcons className="justify-center" />
              </div>
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

