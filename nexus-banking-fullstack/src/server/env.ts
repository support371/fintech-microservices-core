type Severity = "required" | "recommended";

interface EnvVar {
  name: string;
  severity: Severity;
  description: string;
  publicVar?: boolean;
}

const ENV_SCHEMA: EnvVar[] = [
  {
    name: "NEXT_PUBLIC_SUPABASE_URL",
    severity: "required",
    description: "Supabase project URL",
    publicVar: true,
  },
  {
    name: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    severity: "required",
    description: "Supabase anonymous/public API key",
    publicVar: true,
  },
  {
    name: "SUPABASE_SERVICE_ROLE_KEY",
    severity: "required",
    description: "Supabase service role key for server-side operations",
  },
  {
    name: "BANKING_WEBHOOK_SECRET",
    severity: "required",
    description: "HMAC secret for banking webhook signature verification",
  },
  {
    name: "KYC_WEBHOOK_SECRET",
    severity: "required",
    description: "HMAC secret for KYC webhook signature verification",
  },
  {
    name: "CARD_WEBHOOK_SECRET",
    severity: "required",
    description: "HMAC secret for card webhook signature verification",
  },
  {
    name: "CRON_SECRET",
    severity: "required",
    description: "Shared secret for authenticated cron job endpoints",
  },
  {
    name: "EMAIL_PROVIDER_KEY",
    severity: "required",
    description: "API key for the email/notification provider",
  },
  {
    name: "CARD_PROVIDER_KEY",
    severity: "required",
    description: "API key for the card issuing provider",
  },
  {
    name: "EXCHANGE_PROVIDER_KEY",
    severity: "required",
    description: "API key for the fiat/BTC exchange provider",
  },
  {
    name: "KYC_PROVIDER_KEY",
    severity: "required",
    description: "API key for the KYC/identity verification provider",
  },
  {
    name: "BANKING_PROVIDER_KEY_US",
    severity: "required",
    description: "API key for the US banking/ledger provider",
  },
  {
    name: "NEXT_PUBLIC_APP_NAME",
    severity: "recommended",
    description: "Display name shown in the UI",
    publicVar: true,
  },
];

export interface EnvValidationResult {
  mode: "live" | "mock";
  missing: { name: string; severity: Severity; description: string }[];
  valid: boolean;
}

export function validateEnv(): EnvValidationResult {
  const isMockMode = process.env.NEXT_PUBLIC_MOCK_MODE === "true";
  const mode = isMockMode ? "mock" : "live";
  const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";

  const missing = ENV_SCHEMA.filter(
    (v) => v.severity === "required" && !process.env[v.name]
  ).map(({ name, severity, description }) => ({ name, severity, description }));

  const isProduction = process.env.NODE_ENV === "production" && !isBuildPhase;
  const valid = isMockMode || missing.length === 0;

  if (missing.length > 0 && !isBuildPhase) {
    const label = isProduction && !isMockMode ? "ERROR" : "WARN";
    const lines = missing.map((m) => `  - ${m.name}: ${m.description}`);
    console.warn(
      `[env:${label}] Missing ${missing.length} required env var(s):\n${lines.join("\n")}`
    );

    if (isProduction && !isMockMode) {
      console.error(
        "[env:FATAL] Production mode requires all env vars. " +
          "Set NEXT_PUBLIC_MOCK_MODE=true for local development."
      );
    }
  }

  const envMode = isBuildPhase ? "build" : isProduction ? "production" : "development";
  if (!isBuildPhase) {
    console.info(`[env] mode=${mode} env=${envMode} vars_ok=${missing.length === 0}`);
  }

  return { mode, missing, valid };
}
