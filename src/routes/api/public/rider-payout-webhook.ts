import { createFileRoute } from '@tanstack/react-router'
import { createHmac, timingSafeEqual } from 'crypto'

export const Route = createFileRoute('/api/public/rider-payout-webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawBody = await request.text()
        const signature = request.headers.get('x-razorpay-signature')

        // 1. Get secret from credentials
        const { getProviderValues } = await import('@/lib/payment-credentials.server')
        const values = await getProviderValues('razorpay_payouts')
        const secret = (values?.webhook_secret as string) || (process.env['RAZORPAY_PAYOUT_WEBHOOK_SECRET'] as string)

        // Never process payout updates unless webhook authentication is configured.
        if (!secret) {
          console.error('[rider-payout-webhook] signing secret is not configured')
          return new Response('Webhook is not configured', { status: 503 })
        }
        if (!signature || !/^[a-f\d]{64}$/i.test(signature)) {
          return new Response('Invalid signature', { status: 401 })
        }
        const expected = createHmac('sha256', secret).update(rawBody).digest('hex')
        const actualBytes = Buffer.from(signature, 'hex')
        const expectedBytes = Buffer.from(expected, 'hex')
        if (actualBytes.length !== expectedBytes.length || !timingSafeEqual(actualBytes, expectedBytes)) {
          return new Response('Invalid signature', { status: 401 })
        }

        let payload: { event?: unknown; payload?: { payout?: { entity?: { id?: unknown } } } }
        try {
          payload = JSON.parse(rawBody)
        } catch {
          return new Response('Invalid JSON', { status: 400 })
        }
        const event = payload.event
        const payout = payload.payload?.payout?.entity

        if (!payout || typeof payout.id !== 'string' || !payout.id.trim()) {
          return new Response('Invalid payout entity', { status: 400 })
        }

        const externalId = payout.id.trim()
        let status: 'paid' | 'failed' | 'processing' = 'processing'
        if (event === 'payout.processed') status = 'paid'
        if (event === 'payout.failed' || event === 'payout.rejected') status = 'failed'

        if (status === 'paid' || status === 'failed') {
          const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
          const { error } = await supabaseAdmin
            .from('rider_withdrawals')
            .update({
              status,
              updated_at: new Date().toISOString(),
              payout_data: { ...payout, webhook_event: event } as any
            } as any)
            .eq('external_payout_id', externalId)
            // A late failure event must not downgrade an already-paid withdrawal.
            .neq('status', 'paid')

          if (error) console.error('Webhook update failed:', error)
        }

        return new Response('ok')
      }
    }
  }
})
