import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/public/health')({
  server: {
    handlers: {
      GET: async () => {
        return new Response(JSON.stringify({ 
          status: 'healthy',
          timestamp: new Date().toISOString(),
          uptime: process.uptime(),
          env: process.env.NODE_ENV || 'development'
        }), {
          headers: { 'Content-Type': 'application/json' }
        })
      }
    }
  }
})
