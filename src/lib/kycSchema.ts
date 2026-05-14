import { z } from "zod";

export const SOURCE_OF_FUNDS = [
  "Business Income/Dividends",
  "Savings",
  "Investments",
  "Salary",
  "Pension",
  "Inheritance",
  "Sale of Assets",
  "Other"
] as const;

export const ENTITY_TYPES = [
  "Sole Establishment",
  "Partnership",
  "Free Zone",
  "LLC",
  "Association/Holding/Group",
  "Charitable",
  "PJSC & PSC",
  "Other"
] as const;

export const UBO_ROLES = [
  "Authorized Signatory",
  "Manager",
  "Shareholder",
  "Director",
  "Partner",
  "Other"
] as const;

export const TITLES = ["Mr.", "Mrs.", "Ms.", "Dr.", "Other"] as const;

const yesNo = z.enum(["yes", "no"]);

export const uboSchema = z.object({
  fullName: z.string().min(1),
  role: z.enum(UBO_ROLES),
  ownershipPct: z.string().optional().default(""),
  address: z.string().min(1),
  uaeResident: yesNo,
  idNumber: z.string().optional().default(""),
  passportNumber: z.string().min(1),
  nationality: z.string().min(1),
  dateOfBirth: z.string().optional().default(""),
  isPep: yesNo,
  pepRelation: z.string().optional().default("")
});
export type Ubo = z.infer<typeof uboSchema>;

export const individualSchema = z.object({
  title: z.enum(TITLES),
  fullName: z.string().min(1),
  idNumber: z.string().optional().default(""),
  idIssueDate: z.string().optional().default(""),
  idExpiryDate: z.string().optional().default(""),
  passportNumber: z.string().min(1),
  passportExpiryDate: z.string().optional().default(""),
  dateOfBirth: z.string().min(1),
  nationality: z.string().min(1),
  uaeResident: yesNo,
  address: z.string().min(1),
  cityCountry: z.string().min(1),
  phone: z.string().min(1),
  email: z.string().email(),
  isPep: yesNo,
  pepRelation: z.string().optional().default(""),
  sourceOfFunds: z.enum(SOURCE_OF_FUNDS),
  sourceOfFundsOther: z.string().optional().default(""),
  annualIncomeAed: z.string().min(1),
  occupation: z.string().min(1),
  employerName: z.string().optional().default(""),
  employerRegNumber: z.string().optional().default(""),
  employerNature: z.string().optional().default(""),
  employerLocation: z.string().optional().default(""),
  partnerOwnershipPct: z.string().optional().default("")
});
export type IndividualData = z.infer<typeof individualSchema>;

export const companySchema = z.object({
  legalName: z.string().min(1),
  tradeLicenseNumber: z.string().min(1),
  natureOfBusiness: z.string().min(1),
  servicesProducts: z.string().min(1),
  highRiskGoods: yesNo,
  address: z.string().min(1),
  cityCountryIncorporation: z.string().min(1),
  dateOfIncorporation: z.string().min(1),
  licenseExpiryDate: z.string().optional().default(""),
  annualTurnoverAed: z.string().min(1),
  entityType: z.enum(ENTITY_TYPES),
  entityTypeOther: z.string().optional().default(""),
  regulatoryStatus: z.enum(["Regulated", "Unregulated"]),
  regulatorName: z.string().optional().default(""),
  branches: z.string().optional().default(""),
  activityCountries: z.string().min(1),
  contactPersonName: z.string().min(1),
  contactPersonDesignation: z.string().min(1),
  phone: z.string().min(1),
  email: z.string().email()
});
export type CompanyData = z.infer<typeof companySchema>;

export const declarationsSchema = z.object({
  truthOfDocs: z.literal(true),
  pep: z.literal(true),
  beneficialOwnership: z.literal(true),
  nominee: z.literal(true),
  sanctions: z.literal(true),
  sourceOfFunds: z.literal(true),
  accuracyOfInstructions: z.literal(true),
  noIllegalPurpose: z.literal(true),
  authorityToInstruct: z.literal(true),
  ongoingDuty: z.literal(true),
  consentToProcess: z.literal(true),
  consentToShare: z.literal(true),
  dataRetention: z.literal(true),
  confidentiality: z.literal(true),
  indemnity: z.literal(true),
  finalConfirmation: z.literal(true)
});
export type Declarations = z.infer<typeof declarationsSchema>;

export const formDataSchema = z.discriminatedUnion("legalStatus", [
  z.object({
    legalStatus: z.literal("individual"),
    individual: individualSchema,
    poa: z.object({
      acting: yesNo,
      poaFileName: z.string().optional().default("")
    }),
    declarations: declarationsSchema,
    signerName: z.string().min(1)
  }),
  z.object({
    legalStatus: z.literal("company"),
    company: companySchema,
    ubos: z.array(uboSchema).min(1),
    declarations: declarationsSchema,
    signerName: z.string().min(1),
    signerDesignation: z.string().min(1)
  })
]);
export type FormData = z.infer<typeof formDataSchema>;

export const FILE_CATEGORIES_INDIVIDUAL = [
  { key: "passport", label: "Passport copy", required: true, accept: "application/pdf,image/*" },
  { key: "bank_ref", label: "Bank reference letter", required: true, accept: "application/pdf,image/*" },
  { key: "utility_bill", label: "Utility bill (proof of address)", required: true, accept: "application/pdf,image/*" },
  { key: "id_card", label: "Emirates ID / National ID", required: false, accept: "application/pdf,image/*" },
  { key: "poa", label: "Power of Attorney (if acting on behalf)", required: false, accept: "application/pdf,image/*" }
] as const;

export const FILE_CATEGORIES_COMPANY = [
  { key: "passport", label: "Passport of authorized signatory", required: true, accept: "application/pdf,image/*" },
  { key: "bank_ref", label: "Bank reference letter", required: true, accept: "application/pdf,image/*" },
  { key: "utility_bill", label: "Utility bill (proof of address of signatory)", required: true, accept: "application/pdf,image/*" },
  { key: "trade_license", label: "Trade license / Certificate of Registration & MoA", required: true, accept: "application/pdf,image/*" },
  { key: "partnership_deed", label: "Partnership Deed (if partnership)", required: false, accept: "application/pdf,image/*" },
  { key: "shareholders_list", label: "List & Passport copies of major shareholders (>25%)", required: true, accept: "application/pdf,image/*" },
  { key: "directors_proof", label: "List & Proof of domicile of directors", required: false, accept: "application/pdf,image/*" }
] as const;
