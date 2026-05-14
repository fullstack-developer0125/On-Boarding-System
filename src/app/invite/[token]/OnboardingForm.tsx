"use client";

import { useEffect, useState } from "react";
import SignaturePad from "@/components/SignaturePad";
import FileUpload from "@/components/FileUpload";
import {
  SOURCE_OF_FUNDS,
  ENTITY_TYPES,
  UBO_ROLES,
  TITLES,
  FILE_CATEGORIES_INDIVIDUAL,
  FILE_CATEGORIES_COMPANY
} from "@/lib/kycSchema";

type Props = {
  token: string;
  clientEmail: string;
  clientName: string;
  fees: string;
  paymentTerms: string;
  scopeOfWork: string;
  serviceType: string;
};

const DECLARATION_KEYS = [
  "truthOfDocs", "pep", "beneficialOwnership", "nominee", "sanctions", "sourceOfFunds",
  "accuracyOfInstructions", "noIllegalPurpose", "authorityToInstruct", "ongoingDuty",
  "consentToProcess", "consentToShare", "dataRetention", "confidentiality", "indemnity",
  "finalConfirmation"
] as const;

const DECLARATION_LABELS: Record<string, string> = {
  truthOfDocs: "Truth and validity of documents — all documents and information provided are true, accurate, valid, complete, genuine and not misleading.",
  pep: "PEP declaration — I am not a Politically Exposed Person, family member or close associate of one, unless disclosed.",
  beneficialOwnership: "Beneficial ownership — I act on my own behalf, or all ultimate beneficial owners have been disclosed in writing.",
  nominee: "Nominee and third-party — I am not acting as a nominee, agent, proxy, trustee, or front for any undisclosed third party.",
  sanctions: "Sanctions and criminal conduct — I am not subject to UN, US, EU, UK, UAE or other sanctions, and not involved in money laundering, terrorist financing, fraud, bribery, corruption, or tax evasion.",
  sourceOfFunds: "Source of funds and source of wealth — all funds and assets connected to the matter are derived from lawful, legitimate, and verifiable sources.",
  accuracyOfInstructions: "Accuracy of instructions — all instructions to the firm are lawful, accurate, complete, and not intended to mislead any person, authority, or counterparty.",
  noIllegalPurpose: "No illegal purpose — the engagement is not intended to facilitate, conceal, or assist any illegal, fraudulent, or improper purpose.",
  authorityToInstruct: "Authority to instruct — where signing on behalf of an entity, I have full authority to engage the firm on its behalf.",
  ongoingDuty: "Ongoing duty to update — I will promptly update the firm of any change in identity, address, ownership, PEP status, sanctions status, or material information.",
  consentToProcess: "Consent to process data — I consent to the firm collecting, processing, storing, verifying and retaining personal data for KYC, AML, sanctions, PEP, conflict, compliance, and service purposes.",
  consentToShare: "Consent to share — I consent to the firm sharing information where necessary or legally required with courts, regulators, authorities, banks, third-party screening providers, and professional advisers.",
  dataRetention: "Data retention — I acknowledge the firm may retain onboarding documents and compliance records for the period required by law, regulation, professional rules, or legitimate purposes.",
  confidentiality: "Confidentiality and professional obligations — documents and information will be treated as confidential, subject to applicable law, regulatory requirements, AML obligations, and professional duties.",
  indemnity: "Indemnity — I agree to indemnify and hold harmless the firm from any loss arising from false, inaccurate, incomplete, forged, or misleading information.",
  finalConfirmation: "Final confirmation — I have read, understood, and agreed to this declaration, undertaking, and consent."
};

const blankUbo = () => ({
  fullName: "", role: UBO_ROLES[0], ownershipPct: "", address: "",
  uaeResident: "no" as const, idNumber: "", passportNumber: "", nationality: "",
  dateOfBirth: "", isPep: "no" as const, pepRelation: ""
});

export default function OnboardingForm(props: Props) {
  const [legalStatus, setLegalStatus] = useState<"individual" | "company">("individual");
  const [individual, setIndividual] = useState<any>({
    title: "Mr.", fullName: props.clientName, idNumber: "", idIssueDate: "", idExpiryDate: "",
    passportNumber: "", passportExpiryDate: "", dateOfBirth: "", nationality: "",
    uaeResident: "no", address: "", cityCountry: "", phone: "", email: props.clientEmail,
    isPep: "no", pepRelation: "", sourceOfFunds: SOURCE_OF_FUNDS[0], sourceOfFundsOther: "",
    annualIncomeAed: "", occupation: "", employerName: "", employerRegNumber: "",
    employerNature: "", employerLocation: "", partnerOwnershipPct: ""
  });
  const [company, setCompany] = useState<any>({
    legalName: "", tradeLicenseNumber: "", natureOfBusiness: "", servicesProducts: "",
    highRiskGoods: "no", address: "", cityCountryIncorporation: "", dateOfIncorporation: "",
    licenseExpiryDate: "", annualTurnoverAed: "", entityType: ENTITY_TYPES[0],
    entityTypeOther: "", regulatoryStatus: "Unregulated", regulatorName: "", branches: "",
    activityCountries: "", contactPersonName: "", contactPersonDesignation: "",
    phone: "", email: props.clientEmail
  });
  const [poa, setPoa] = useState({ acting: "no" as "yes" | "no" });
  const [ubos, setUbos] = useState<any[]>([blankUbo()]);
  const [files, setFiles] = useState<Map<string, File>>(new Map());
  const [declarations, setDeclarations] = useState<Record<string, boolean>>(
    Object.fromEntries(DECLARATION_KEYS.map((k) => [k, false]))
  );
  const [signerName, setSignerName] = useState("");
  const [signerDesignation, setSignerDesignation] = useState("");
  const [signature, setSignature] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("kyc");

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActiveSection(visible.target.id);
      },
      { rootMargin: "-30% 0px -50% 0px", threshold: [0, 0.25, 0.5, 1] }
    );
    document.querySelectorAll("[data-section]").forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [legalStatus]);

  const setI = (k: string) => (e: any) => {
    const v = e.target.value;
    setIndividual({ ...individual, [k]: v });
    if (k === "uaeResident" && v !== "yes") {
      setFiles((prev) => { const m = new Map(prev); m.delete("id_card"); return m; });
    }
  };
  const setC = (k: string) => (e: any) => setCompany({ ...company, [k]: e.target.value });
  const setU = (idx: number, k: string, v: any) =>
    setUbos(ubos.map((u, i) => (i === idx ? { ...u, [k]: v } : u)));

  const setPoaAndClear = (next: { acting: "yes" | "no" }) => {
    setPoa(next);
    if (next.acting !== "yes") {
      setFiles((prev) => { const m = new Map(prev); m.delete("poa"); return m; });
    }
  };

  // Base list excludes conditional fields (id_card, poa) — those are rendered explicitly below
  // so toggling UAE Resident / POA reliably hides them.
  const fileList = legalStatus === "individual"
    ? FILE_CATEGORIES_INDIVIDUAL.filter((c) => c.key !== "id_card" && c.key !== "poa")
    : FILE_CATEGORIES_COMPANY;
  const showIdCard = legalStatus === "individual" && individual.uaeResident === "yes";
  const showPoa = legalStatus === "individual" && poa.acting === "yes";
  const allDeclarationsTicked = DECLARATION_KEYS.every((k) => declarations[k]);

  const onFile = (category: string, file: File | null) => {
    const m = new Map(files);
    if (file) m.set(category, file);
    else m.delete(category);
    setFiles(m);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    for (const cat of fileList) {
      if (cat.required && !files.has(cat.key)) {
        setError(`Please upload: ${cat.label}`);
        return;
      }
    }
    if (legalStatus === "individual" && poa.acting === "yes" && !files.has("poa")) {
      setError("Please upload the Power of Attorney document.");
      return;
    }
    if (!allDeclarationsTicked) {
      setError("Please tick every declaration before signing.");
      return;
    }
    if (!signature) {
      setError("Please draw your signature in the box below.");
      return;
    }
    if (!signerName.trim()) {
      setError("Please type the full name of the signatory.");
      return;
    }
    if (legalStatus === "company" && !signerDesignation.trim()) {
      setError("Please enter the designation of the signatory.");
      return;
    }

    setSubmitting(true);

    const formData =
      legalStatus === "individual"
        ? { legalStatus: "individual", individual, poa, declarations, signerName }
        : { legalStatus: "company", company, ubos, declarations, signerName, signerDesignation };

    const fd = new FormData();
    fd.append("formData", JSON.stringify(formData));
    fd.append("signatureDataUrl", signature);
    files.forEach((f, key) => fd.append(`file:${key}`, f));

    try {
      const res = await fetch(`/api/invite/${props.token}/submit`, { method: "POST", body: fd });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Submission failed (${res.status})`);
      }
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e: any) {
      setError(e.message || "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <main className="max-w-2xl mx-auto px-6 py-16">
        <div className="card card-body text-center space-y-4 animate-fade-up">
          <div className="mx-auto w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="rgb(16,185,129)" strokeWidth="2.5"><path d="M20 6L9 17l-5-5" /></svg>
          </div>
          <h1 className="font-serif text-3xl text-ink-900">Thank you</h1>
          <p className="text-ink-700 leading-relaxed">
            Your onboarding submission has been received and signed. We have emailed the
            signed engagement agreement, the welcome letter, and our Terms of Services to{" "}
            <strong>{props.clientEmail}</strong>.
          </p>
          <div className="divider-gold mx-auto" />
          <p className="text-xs text-ink-400">Kadernani &amp; Company Legal Consultants Ltd</p>
        </div>
      </main>
    );
  }

  const stepStatus = (key: string) => {
    if (activeSection === key) return "active";
    const order = ["engagement", "kyc", "documents", "declaration", "sign"];
    if (order.indexOf(key) < order.indexOf(activeSection)) return "done";
    return "pending";
  };

  return (
    <main className="relative z-10 max-w-7xl mx-auto px-6 pt-10 pb-16">
      <div className="lg:grid lg:grid-cols-12 lg:gap-8">
        {/* Sticky engagement summary on the left */}
        <aside className="lg:col-span-4 lg:sticky lg:top-6 lg:self-start mb-8 lg:mb-0">
          <div className="card card-body space-y-5 animate-fade-up">
            <div>
              <p className="text-[11px] uppercase tracking-[0.3em] text-gold-700 font-medium">
                Your engagement
              </p>
              <h2 className="font-serif text-2xl text-ink-900 mt-2">Agreed terms</h2>
              <p className="text-xs text-ink-500 mt-2">
                These are the points agreed during your consultation. They form part of the
                engagement agreement you will sign.
              </p>
            </div>

            <SummaryRow label="Service" value={props.serviceType || "Legal consultancy"} />
            <SummaryRow label="Fees & Terms" value={props.fees} multiline />
            <SummaryRow label="Scope of work" value={props.scopeOfWork} multiline />
          </div>

          <nav className="hidden lg:block mt-6 px-2">
            <p className="text-[11px] uppercase tracking-[0.25em] text-ink-400 font-medium mb-3 px-2">Sections</p>
            {[
              { key: "kyc", label: "Identity & KYC" },
              { key: "documents", label: "Required documents" },
              { key: "declaration", label: "Declaration" },
              { key: "sign", label: "Sign & submit" }
            ].map((s) => (
              <a
                key={s.key}
                href={`#${s.key}`}
                className={`flex items-center gap-3 px-2 py-2 rounded-md text-sm transition ${
                  stepStatus(s.key) === "active"
                    ? "text-ink-900 bg-ink-50 font-medium"
                    : stepStatus(s.key) === "done"
                      ? "text-gold-700 hover:bg-ink-50"
                      : "text-ink-400 hover:text-ink-700 hover:bg-ink-50"
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${
                  stepStatus(s.key) === "active" ? "bg-ink-900"
                  : stepStatus(s.key) === "done" ? "bg-gold"
                  : "bg-ink-200"
                }`} />
                {s.label}
              </a>
            ))}
          </nav>
        </aside>

        <form onSubmit={submit} className="lg:col-span-8 space-y-6">
          {/* Legal status */}
          <section id="kyc" data-section className="card card-body animate-fade-up">
            <h2 className="section-title">Onboarding Type</h2>
            <p className="text-sm text-ink-600 mb-4">
              Please select how you are completing this onboarding. Choose <strong>Individual</strong> if you are signing in your personal capacity, or <strong>Company</strong> if you are signing on behalf of an entity.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { v: "individual", title: "Individual", desc: "Acting in my personal capacity" },
                { v: "company", title: "Company / Partnership / Other", desc: "Signing on behalf of an entity" }
              ].map((opt) => (
                <button
                  type="button"
                  key={opt.v}
                  onClick={() => setLegalStatus(opt.v as any)}
                  className={`text-left rounded-xl border-2 p-4 transition ${
                    legalStatus === opt.v
                      ? "border-ink-700 bg-ink-50 shadow-soft"
                      : "border-ink-100 hover:border-ink-300 bg-white"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`mt-1 w-4 h-4 rounded-full border-2 flex-shrink-0 ${legalStatus === opt.v ? "border-ink-700 bg-ink-700" : "border-ink-300"}`}>
                      {legalStatus === opt.v && <div className="w-1.5 h-1.5 bg-white rounded-full m-auto mt-[3px]" />}
                    </div>
                    <div>
                      <div className="font-medium text-ink-900">{opt.title}</div>
                      <div className="text-xs text-ink-500 mt-0.5">{opt.desc}</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <div className="mt-8">
              {legalStatus === "individual" ? (
                <IndividualSection data={individual} set={setI} poa={poa} setPoa={setPoaAndClear} />
              ) : (
                <CompanySection data={company} set={setC} ubos={ubos} setUbos={setUbos} setU={setU} />
              )}
            </div>
          </section>

          {/* File uploads */}
          <section id="documents" data-section className="card card-body">
            <div className="flex items-baseline justify-between">
              <h2 className="section-title">Required documents</h2>
              <span className="text-xs text-ink-400">
                {Array.from(files.keys()).length} of {fileList.filter((c) => c.required).length + (showPoa ? 1 : 0)} required
              </span>
            </div>
            <p className="text-xs text-ink-500 mb-5 -mt-3 leading-relaxed">
              High-quality scans or photographs. Each file up to 15MB. Stored AES-256 encrypted at rest.
            </p>
            <div className="space-y-4">
              {fileList.map((c) => (
                <FileUpload
                  key={c.key}
                  category={c.key}
                  label={c.label}
                  required={c.required}
                  accept={c.accept}
                  onChange={onFile}
                />
              ))}
              {showIdCard && (
                <FileUpload
                  key="id_card"
                  category="id_card"
                  label="Emirates ID / National ID"
                  accept="application/pdf,image/*"
                  onChange={onFile}
                />
              )}
              {showPoa && (
                <FileUpload
                  key="poa"
                  category="poa"
                  label="Power of Attorney"
                  required
                  accept="application/pdf,image/*"
                  onChange={onFile}
                />
              )}
            </div>
          </section>

          {/* Declarations */}
          <section id="declaration" data-section className="card card-body">
            <div className="flex items-baseline justify-between">
              <h2 className="section-title">Declaration, Undertaking &amp; Consent</h2>
              <a
                href={`/api/invite/${props.token}/declaration`}
                target="_blank"
                rel="noopener"
                className="text-xs font-medium text-gold-700 hover:text-gold-800 underline whitespace-nowrap"
              >
                ⬇ Download full declaration (PDF)
              </a>
            </div>
            <p className="text-xs text-ink-500 mb-4 -mt-2 leading-relaxed max-w-2xl">
              Please read the full declaration carefully below (or download as PDF). All sixteen clauses
              must be approved together to proceed. The full text will be embedded in the signed
              declaration document you receive by email.
            </p>
            <div className="rounded-xl border border-ink-100 bg-white max-h-[420px] overflow-y-auto p-5 space-y-4 text-sm text-ink-700 leading-relaxed">
              <p className="text-ink-800"><strong>I/We hereby declare, confirm, undertake, and consent as follows in connection with my/our engagement with Kadernani &amp; Company Legal Consultants Ltd:</strong></p>
              {DECLARATION_KEYS.map((k, i) => (
                <div key={k} className="border-l-2 border-gold-100 pl-4">
                  <div className="text-[11px] font-semibold text-gold-700 tracking-wider tabular-nums mb-1">
                    Clause {String(i + 1).padStart(2, "0")}
                  </div>
                  <div className="text-sm text-ink-700">{DECLARATION_LABELS[k]}</div>
                </div>
              ))}
            </div>
            <label className="mt-5 flex items-start gap-3 p-4 rounded-xl border-2 border-ink-200 bg-ink-50/40 cursor-pointer hover:border-ink-400 transition">
              <input
                type="checkbox"
                className="mt-0.5 flex-shrink-0 w-5 h-5"
                checked={allDeclarationsTicked}
                onChange={(e) => {
                  const v = e.target.checked;
                  setDeclarations(Object.fromEntries(DECLARATION_KEYS.map((k) => [k, v])));
                }}
              />
              <span className="text-sm text-ink-900 font-medium leading-relaxed">
                I confirm that I have read, understood, and agreed to <strong>all sixteen clauses</strong> of the Declaration, Undertaking and Consent above. I acknowledge that this approval applies to the full declaration in its entirety and that the firm may rely on this for onboarding, compliance, legal, and regulatory purposes.
              </span>
            </label>
          </section>

          {/* Signature */}
          <section id="sign" data-section className="card card-body">
            <h2 className="section-title">Sign &amp; submit</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
              <div>
                <label>Full name of signatory *</label>
                <input value={signerName} onChange={(e) => setSignerName(e.target.value)} required placeholder="As it appears on your passport" />
              </div>
              {legalStatus === "company" && (
                <div>
                  <label>Designation / role *</label>
                  <input value={signerDesignation} onChange={(e) => setSignerDesignation(e.target.value)} required placeholder="e.g. Managing Director" />
                </div>
              )}
            </div>
            <SignaturePad onChange={setSignature} />
            <p className="text-xs text-ink-500 mt-5 leading-relaxed">
              By signing and submitting, you confirm the truth of all information and documents
              above, and accept the engagement agreement, the declarations, and our Terms of
              Services. Your IP address, user-agent, and a SHA-256 hash of your submission will
              be recorded as part of the audit trail.
            </p>
          </section>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700 animate-fade-in flex items-start gap-2">
              <span aria-hidden>⚠</span>
              <span>{error}</span>
            </div>
          )}

          <div className="card card-body flex flex-wrap items-center justify-between gap-4 bg-ink-grad text-white">
            <div>
              <p className="font-serif text-xl">Ready to finalise your onboarding?</p>
              <p className="text-sm text-white/70 mt-1">
                Four PDFs will be generated and emailed to you and our office.
              </p>
            </div>
            <button
              className="btn-gold text-base px-6 py-3"
              disabled={submitting}
            >
              {submitting ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Generating documents…
                </span>
              ) : (
                <>Sign and submit <span aria-hidden>→</span></>
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

function SummaryRow({ label, value, multiline }: { label: string; value: string; multiline?: boolean }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-[0.25em] text-ink-400 font-medium">{label}</p>
      <p className={`mt-1.5 text-sm text-ink-800 ${multiline ? "whitespace-pre-line leading-relaxed" : ""}`}>{value || <span className="text-ink-300">—</span>}</p>
    </div>
  );
}

function IndividualSection({ data, set, poa, setPoa }: any) {
  return (
    <div className="space-y-6">
      <SubSection title="Personal details">
        <Grid>
          <Field label="Title">
            <select value={data.title} onChange={set("title")}>
              {TITLES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Full name *"><input required value={data.fullName} onChange={set("fullName")} placeholder="As on passport" /></Field>
          <Field label="Date of birth *"><input type="date" required value={data.dateOfBirth} onChange={set("dateOfBirth")} /></Field>
          <Field label="Nationality / country *"><input required value={data.nationality} onChange={set("nationality")} placeholder="e.g. United Kingdom" /></Field>
          <Field label="UAE Resident *">
            <select value={data.uaeResident} onChange={set("uaeResident")}>
              <option value="no">No</option><option value="yes">Yes</option>
            </select>
          </Field>
          <Field label="Telephone / mobile *"><input type="tel" required value={data.phone} onChange={set("phone")} placeholder="+971 …" /></Field>
          <Field label="Email *"><input type="email" required value={data.email} onChange={set("email")} /></Field>
        </Grid>
      </SubSection>

      <SubSection title="Identification">
        <Grid>
          <Field label="ID / Emirates ID number"><input value={data.idNumber} onChange={set("idNumber")} /></Field>
          <Field label="ID issue date"><input type="date" value={data.idIssueDate} onChange={set("idIssueDate")} /></Field>
          <Field label="ID expiry date"><input type="date" value={data.idExpiryDate} onChange={set("idExpiryDate")} /></Field>
          <Field label="Passport number *"><input required value={data.passportNumber} onChange={set("passportNumber")} /></Field>
          <Field label="Passport expiry date"><input type="date" value={data.passportExpiryDate} onChange={set("passportExpiryDate")} /></Field>
        </Grid>
      </SubSection>

      <SubSection title="Address">
        <Grid>
          <Field label="Address *" full><textarea required value={data.address} onChange={set("address")} /></Field>
          <Field label="City &amp; country of residence *"><input required value={data.cityCountry} onChange={set("cityCountry")} placeholder="e.g. Dubai, UAE" /></Field>
        </Grid>
      </SubSection>

      <SubSection title="PEP &amp; financial profile">
        <Grid>
          <Field label="Politically Exposed Person? *">
            <select value={data.isPep} onChange={set("isPep")}>
              <option value="no">No</option><option value="yes">Yes</option>
            </select>
          </Field>
          {data.isPep === "yes" && (
            <Field label="If yes, title / relation"><input value={data.pepRelation} onChange={set("pepRelation")} /></Field>
          )}
          <Field label="Source of funds / wealth *">
            <select value={data.sourceOfFunds} onChange={set("sourceOfFunds")}>
              {SOURCE_OF_FUNDS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          {(data.sourceOfFunds === "Other" || data.sourceOfFunds === "Investments") && (
            <Field label="Please specify"><input value={data.sourceOfFundsOther} onChange={set("sourceOfFundsOther")} /></Field>
          )}
          <Field label="Annual gross income (AED) *"><input required value={data.annualIncomeAed} onChange={set("annualIncomeAed")} placeholder="250,000" /></Field>
          <Field label="Occupation / profession *"><input required value={data.occupation} onChange={set("occupation")} /></Field>
        </Grid>
      </SubSection>

      <SubSection title="Employment / business">
        <Grid>
          <Field label="Employer / company name"><input value={data.employerName} onChange={set("employerName")} /></Field>
          <Field label="Employer registration number"><input value={data.employerRegNumber} onChange={set("employerRegNumber")} /></Field>
          <Field label="Nature of business / services"><input value={data.employerNature} onChange={set("employerNature")} /></Field>
          <Field label="Location (city, country)"><input value={data.employerLocation} onChange={set("employerLocation")} /></Field>
          <Field label="If partner — % ownership"><input value={data.partnerOwnershipPct} onChange={set("partnerOwnershipPct")} /></Field>
        </Grid>
      </SubSection>

      <SubSection title="Power of Attorney">
        <Grid>
          <Field label="Are you acting on behalf of another person? *" full>
            <select value={poa.acting} onChange={(e) => setPoa({ acting: e.target.value as any })}>
              <option value="no">No — I act on my own behalf</option>
              <option value="yes">Yes — I will upload a Power of Attorney</option>
            </select>
          </Field>
        </Grid>
      </SubSection>
    </div>
  );
}

function CompanySection({ data, set, ubos, setUbos, setU }: any) {
  return (
    <div className="space-y-6">
      <SubSection title="Entity identity">
        <Grid>
          <Field label="Legal name *"><input required value={data.legalName} onChange={set("legalName")} /></Field>
          <Field label="Trade license / registration number *"><input required value={data.tradeLicenseNumber} onChange={set("tradeLicenseNumber")} /></Field>
          <Field label="Type of entity *">
            <select value={data.entityType} onChange={set("entityType")}>
              {ENTITY_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          {(data.entityType === "Charitable" || data.entityType === "Other") && (
            <Field label="Please specify"><input value={data.entityTypeOther} onChange={set("entityTypeOther")} /></Field>
          )}
          <Field label="Date of incorporation *"><input type="date" required value={data.dateOfIncorporation} onChange={set("dateOfIncorporation")} /></Field>
          <Field label="License expiry date"><input type="date" value={data.licenseExpiryDate} onChange={set("licenseExpiryDate")} /></Field>
        </Grid>
      </SubSection>

      <SubSection title="Business profile">
        <Grid>
          <Field label="Nature of business *"><input required value={data.natureOfBusiness} onChange={set("natureOfBusiness")} /></Field>
          <Field label="Services &amp; products *"><input required value={data.servicesProducts} onChange={set("servicesProducts")} /></Field>
          <Field label="High-risk products / dual-use goods? *">
            <select value={data.highRiskGoods} onChange={set("highRiskGoods")}>
              <option value="no">No</option><option value="yes">Yes</option>
            </select>
          </Field>
          <Field label="Annual turnover (AED, approx.) *"><input required value={data.annualTurnoverAed} onChange={set("annualTurnoverAed")} /></Field>
          <Field label="Regulatory status *">
            <select value={data.regulatoryStatus} onChange={set("regulatoryStatus")}>
              <option>Regulated</option><option>Unregulated</option>
            </select>
          </Field>
          {data.regulatoryStatus === "Regulated" && (
            <Field label="Name of regulator"><input value={data.regulatorName} onChange={set("regulatorName")} /></Field>
          )}
          <Field label="Branches / associated companies"><input value={data.branches} onChange={set("branches")} /></Field>
          <Field label="Business activity countries *"><input required value={data.activityCountries} onChange={set("activityCountries")} /></Field>
        </Grid>
      </SubSection>

      <SubSection title="Address">
        <Grid>
          <Field label="Address *" full><textarea required value={data.address} onChange={set("address")} /></Field>
          <Field label="City &amp; country of incorporation *"><input required value={data.cityCountryIncorporation} onChange={set("cityCountryIncorporation")} /></Field>
        </Grid>
      </SubSection>

      <SubSection title="Contact for the engagement">
        <Grid>
          <Field label="Contact person name *"><input required value={data.contactPersonName} onChange={set("contactPersonName")} /></Field>
          <Field label="Designation *"><input required value={data.contactPersonDesignation} onChange={set("contactPersonDesignation")} /></Field>
          <Field label="Telephone *"><input type="tel" required value={data.phone} onChange={set("phone")} /></Field>
          <Field label="Email *"><input type="email" required value={data.email} onChange={set("email")} /></Field>
        </Grid>
      </SubSection>

      <SubSection title="Ultimate Beneficial Owners (UBOs) and key persons">
        <p className="text-xs text-ink-500 mb-4 leading-relaxed">
          List every shareholder who directly or indirectly owns more than 25% of shares or
          voting rights, plus authorized signatories, managers, and directors.
        </p>
        <div className="space-y-4">
          {ubos.map((u: any, i: number) => (
            <div key={i} className="rounded-xl border border-ink-100 bg-sand p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-full bg-ink-700 text-white text-xs font-medium flex items-center justify-center">
                    {i + 1}
                  </div>
                  <h4 className="font-medium text-ink-900">UBO / signatory {i + 1}</h4>
                </div>
                {ubos.length > 1 && (
                  <button
                    type="button"
                    className="text-xs text-ink-400 hover:text-red-600 transition"
                    onClick={() => setUbos(ubos.filter((_: any, idx: number) => idx !== i))}
                  >
                    Remove
                  </button>
                )}
              </div>
              <Grid tight>
                <Field label="Full name *"><input required value={u.fullName} onChange={(e) => setU(i, "fullName", e.target.value)} /></Field>
                <Field label="Role *">
                  <select value={u.role} onChange={(e) => setU(i, "role", e.target.value)}>
                    {UBO_ROLES.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </Field>
                <Field label="% ownership"><input value={u.ownershipPct} onChange={(e) => setU(i, "ownershipPct", e.target.value)} /></Field>
                <Field label="Nationality *"><input required value={u.nationality} onChange={(e) => setU(i, "nationality", e.target.value)} /></Field>
                <Field label="Address *" full><textarea required value={u.address} onChange={(e) => setU(i, "address", e.target.value)} /></Field>
                <Field label="UAE Resident *">
                  <select value={u.uaeResident} onChange={(e) => setU(i, "uaeResident", e.target.value)}>
                    <option value="no">No</option><option value="yes">Yes</option>
                  </select>
                </Field>
                <Field label="ID number"><input value={u.idNumber} onChange={(e) => setU(i, "idNumber", e.target.value)} /></Field>
                <Field label="Passport number *"><input required value={u.passportNumber} onChange={(e) => setU(i, "passportNumber", e.target.value)} /></Field>
                <Field label="Date of birth"><input type="date" value={u.dateOfBirth} onChange={(e) => setU(i, "dateOfBirth", e.target.value)} /></Field>
                <Field label="PEP? *">
                  <select value={u.isPep} onChange={(e) => setU(i, "isPep", e.target.value)}>
                    <option value="no">No</option><option value="yes">Yes</option>
                  </select>
                </Field>
                {u.isPep === "yes" && (
                  <Field label="If yes, title / relation"><input value={u.pepRelation} onChange={(e) => setU(i, "pepRelation", e.target.value)} /></Field>
                )}
              </Grid>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setUbos([...ubos, blankUbo()])}
            className="btn-ghost w-full justify-center"
          >
            <span aria-hidden>＋</span> Add another UBO / signatory
          </button>
        </div>
      </SubSection>
    </div>
  );
}

function SubSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-[11px] uppercase tracking-[0.3em] text-gold-700 font-medium mb-4 flex items-center gap-3">
        <span>{title}</span>
        <span className="h-px flex-1 bg-ink-100" />
      </h3>
      {children}
    </div>
  );
}

function Grid({ children, tight }: { children: React.ReactNode; tight?: boolean }) {
  return <div className={`grid grid-cols-1 md:grid-cols-2 ${tight ? "gap-4" : "gap-5"}`}>{children}</div>;
}

function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={full ? "md:col-span-2" : ""}>
      <label dangerouslySetInnerHTML={{ __html: label }} />
      {children}
    </div>
  );
}
