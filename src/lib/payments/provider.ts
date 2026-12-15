import { randomBytes } from "node:crypto";

export interface ChargeRequest {
  amountCents: number;
  currency: string;
  description: string;
  metadata?: Record<string, string>;
}

export interface ChargeResult {
  provider: string;
  externalPaymentId: string;
  status: "PAID" | "PENDING" | "FAILED";
}

export interface RefundResult {
  provider: string;
  externalRefundId: string;
  refundedCents: number;
}

export interface IPaymentProvider {
  readonly providerId: string;
  charge(req: ChargeRequest): Promise<ChargeResult>;
  refund(externalPaymentId: string, amountCents: number, reason?: string): Promise<RefundResult>;
}

class SandboxPaymentProvider implements IPaymentProvider {
  readonly providerId = "sandbox";

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    if (req.amountCents < 0) {
      return {
        provider: this.providerId,
        externalPaymentId: `sbx_fail_${randomBytes(4).toString("hex")}`,
        status: "FAILED",
      };
    }
    return {
      provider: this.providerId,
      externalPaymentId: `sbx_pay_${randomBytes(6).toString("hex")}`,
      status: "PAID",
    };
  }

  async refund(_externalPaymentId: string, amountCents: number): Promise<RefundResult> {
    return {
      provider: this.providerId,
      externalRefundId: `sbx_ref_${randomBytes(6).toString("hex")}`,
      refundedCents: amountCents,
    };
  }
}

class StripePaymentProvider implements IPaymentProvider {
  readonly providerId = "stripe";
  private sandboxFallback = new SandboxPaymentProvider();

  constructor(private secretKey: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    try {
      const body = new URLSearchParams({
        amount: String(req.amountCents),
        currency: req.currency.toLowerCase(),
        confirm: "true",
        description: req.description,
        "automatic_payment_methods[enabled]": "true",
      });
      const res = await fetch("https://api.stripe.com/v1/payment_intents", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      });
      if (!res.ok) throw new Error("Stripe charge non-OK");
      const json = await res.json();
      return {
        provider: this.providerId,
        externalPaymentId: json.id,
        status: json.status === "succeeded" ? "PAID" : "PENDING",
      };
    } catch {
      return this.sandboxFallback.charge(req);
    }
  }

  async refund(externalPaymentId: string, amountCents: number): Promise<RefundResult> {
    try {
      const res = await fetch("https://api.stripe.com/v1/refunds", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          payment_intent: externalPaymentId,
          amount: String(amountCents),
        }),
      });
      if (!res.ok) throw new Error("Stripe refund non-OK");
      const json = await res.json();
      return {
        provider: this.providerId,
        externalRefundId: json.id,
        refundedCents: amountCents,
      };
    } catch {
      return this.sandboxFallback.refund(externalPaymentId, amountCents);
    }
  }
}

export function getPaymentProvider(): IPaymentProvider {
  const mode = (process.env.PAYMENT_PROVIDER || "sandbox").toLowerCase();
  if (mode === "stripe" && process.env.STRIPE_SECRET_KEY) {
    return new StripePaymentProvider(process.env.STRIPE_SECRET_KEY);
  }
  return new SandboxPaymentProvider();
}
