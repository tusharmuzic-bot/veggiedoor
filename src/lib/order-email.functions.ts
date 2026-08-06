import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * Sends an order confirmation email with the invoice PDF attached.
 * This is a placeholder for the actual email delivery logic using a provider like Resend or SendGrid.
 */
export const sendOrderInvoiceEmail = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    orderId: z.string(),
    email: z.string().email(),
    invoicePdfBase64: z.string(), // The generated PDF as a base64 string
    customerName: z.string(),
    orderNumber: z.string(),
    totalAmount: z.number(),
  }))
  .handler(async ({ data }) => {
    console.log(`[Email] Sending invoice for order ${data.orderNumber} to ${data.email}`);
    
    // In a production environment, you would use a library like 'resend' or '@sendgrid/mail':
    /*
    const resend = new Resend(process.env['RESEND_API_KEY']);
    await resend.emails.send({
      from: 'VeggieDoor <orders@veggiedoor.com>',
      to: data.email,
      subject: `Order Confirmation - ${data.orderNumber}`,
      html: `
        <div style="font-family: sans-serif; color: #333;">
          <h1 style="color: #15803d;">Thank you for your order!</h1>
          <p>Hi ${data.customerName},</p>
          <p>Your order <strong>${data.orderNumber}</strong> has been confirmed and is being prepared.</p>
          <div style="background: #f0fdf4; padding: 20px; border-radius: 12px; margin: 20px 0;">
            <p style="margin: 0; font-weight: bold;">Order Summary</p>
            <p style="margin: 5px 0;">Total: ₹${data.totalAmount}</p>
          </div>
          <p>We've attached your invoice to this email for your records.</p>
          <div style="margin-top: 30px;">
            <a href="https://veggiedoor.com/account/orders/${data.orderId}" 
               style="background: #15803d; color: white; padding: 12px 24px; border-radius: 99px; text-decoration: none; font-weight: bold;">
               Track Order
            </a>
          </div>
          <p style="margin-top: 40px; font-size: 12px; color: #666;">
            If you have any questions, reply to this email or contact support at hello@veggiedoor.com
          </p>
        </div>
      `,
      attachments: [
        {
          filename: `VeggieDoor-Invoice-${data.orderNumber}.pdf`,
          content: data.invoicePdfBase64,
        },
      ],
    });
    */

    return { success: true, message: "Email queued" };
  });
