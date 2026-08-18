import { createFileRoute } from '@tanstack/react-router'
import { createHmac, timingSafeEqual } from 'crypto'

export const Route = createFileRoute('/api/public/rider-payout-webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawBody = await request.text()
        const signature = request.headers.get('x-razorpay-signature')

        // 1. Get secret from credentials (mocked logic for now, should use shared provider secret)
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
        const { data: config } = await supabaseAdmin
          .from('payment_credentials')
          .select('decrypted_value')
          .eq('provider', 'razorpay_payouts')
          .eq('key', 'webhook_secret')
          .single()

        const secret = config?.decrypted_value || process.env['RAZORPAY_PAYOUT_WEBHOOK_SECRET']
        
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
          const { error } = await supabaseAdmin
            .from('rider_withdrawals')
            .update({ 
              status, 
              updated_at: new Date().toISOString(),
              payout_data: { ...payout, webhook_event: event }
            })
            .eq('external_payout_id', externalId)

          if (error) console.error('Webhook update failed:', error)
        }

        return new Response('ok')
      }
    }
  }
})
