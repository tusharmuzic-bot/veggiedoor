import { createFileRoute } from '@tanstack/react-router'
import { createHmac, timingSafeEqual } from 'crypto'

export const Route = createFileRoute('/api/public/rider-payout-webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawBody = await request.text()
        const signature = request.headers.get('x-razorpay-signature')

        // 1. Get secret from credentials (mocked logic for now, should use shared provider secret)
        const { getProviderValues } = await import('@/lib/payment-credentials.server')
        const values = await getProviderValues('razorpay_payouts')
        const secret = values.webhook_secret || process.env['RAZORPAY_PAYOUT_WEBHOOK_SECRET']

        
        if (secret && signature) {
          const expected = createHmac('sha256', secret).update(rawBody).digest('hex')
          if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
            return new Response('Invalid signature', { status: 401 })
          }
        }

        const payload = JSON.parse(rawBody)
        const event = payload.event
        const payout = payload.payload.payout.entity
        const externalId = payout.id
        
        let status: 'paid' | 'failed' | 'processing' = 'processing'
        if (event === 'payout.processed') status = 'paid'
        if (event === 'payout.failed' || event === 'payout.rejected') status = 'failed'

        if (status !== 'processing') {
          const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
          const { error } = await supabaseAdmin
            .from('rider_withdrawals')
            .update({ 
              status, 
              updated_at: new Date().toISOString(),
              payout_data: { ...payout, webhook_event: event }
            } as never) // Using as never to avoid strict type checking on payload during migration
            .eq('external_payout_id', externalId)

          if (error) console.error('Webhook update failed:', error)
        }

        return new Response('ok')

      }
    }
  }
})
