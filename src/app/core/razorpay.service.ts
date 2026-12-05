import { DOCUMENT, Injectable, inject } from '@angular/core';
import { SITE } from '../data/content';

export interface PayRequest {
  keyId: string;
  amount: number;
  /* INR */ currency: string;
  businessName: string;
  themeColor: string;
  description: string;
  bookingId: string;
  name: string;
  email: string;
  phone: string;
  notes?: Record<string, string>;
  orderId?: string; // set when a backend creates Razorpay orders (recommended for live mode)
}
export interface PayResult {
  paymentId: string;
  orderId?: string;
  signature?: string;
}

interface RazorpayCtor {
  new (o: object): {
    open(): void;
    on(ev: string, cb: (r: { error?: { description?: string } }) => void): void;
  };
}

// Razorpay standard checkout. Only the key id is used here, never the secret.
// Live mode needs the backend to create the order and verify the signature.
@Injectable({ providedIn: 'root' })
export class RazorpayService {
  private readonly doc = inject(DOCUMENT);
  private script?: Promise<RazorpayCtor>;

  isTestKey(key: string) {
    return key.startsWith('rzp_test_');
  }

  private load(): Promise<RazorpayCtor> {
    const w = this.doc.defaultView as (Window & { Razorpay?: RazorpayCtor }) | null;
    if (w?.Razorpay) return Promise.resolve(w.Razorpay);
    return (this.script ??= new Promise((resolve, reject) => {
      const s = this.doc.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.async = true;
      s.onload = () =>
        w?.Razorpay ? resolve(w.Razorpay) : reject(new Error('Razorpay did not load'));
      s.onerror = () => {
        this.script = undefined;
        reject(new Error('Could not reach Razorpay. Please check your connection.'));
      };
      this.doc.head.appendChild(s);
    }));
  }

  async pay(r: PayRequest): Promise<PayResult> {
    const Razorpay = await this.load();
    return new Promise<PayResult>((resolve, reject) => {
      const rzp = new Razorpay({
        key: r.keyId,
        amount: Math.round(r.amount * 100), // paise
        currency: r.currency,
        name: r.businessName,
        description: r.description,
        image: `${SITE.url}/assets/img/icon-512.png`,
        ...(r.orderId ? { order_id: r.orderId } : {}),
        prefill: { name: r.name, email: r.email, contact: r.phone.replace(/[^\d+]/g, '') },
        notes: { booking_id: r.bookingId, ...r.notes },
        theme: { color: r.themeColor },
        handler: (res: {
          razorpay_payment_id: string;
          razorpay_order_id?: string;
          razorpay_signature?: string;
        }) =>
          resolve({
            paymentId: res.razorpay_payment_id,
            orderId: res.razorpay_order_id,
            signature: res.razorpay_signature,
          }),
        modal: { ondismiss: () => reject(new Error('DISMISSED')), confirm_close: true },
      });
      rzp.on('payment.failed', (res) =>
        reject(new Error(res.error?.description || 'Payment failed')),
      );
      rzp.open();
    });
  }
}
