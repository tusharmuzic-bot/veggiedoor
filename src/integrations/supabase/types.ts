export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      account_deletion_requests: {
        Row: {
          completed_at: string | null
          id: string
          reason: string | null
          requested_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          id?: string
          reason?: string | null
          requested_at?: string
          status?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          id?: string
          reason?: string | null
          requested_at?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      addresses: {
        Row: {
          city: string
          created_at: string
          id: string
          instructions: string | null
          is_default: boolean
          label: string
          landmark: string | null
          latitude: number | null
          line1: string
          line2: string | null
          longitude: number | null
          phone: string
          pincode: string
          recipient_name: string
          state: string
          updated_at: string
          user_id: string
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string
          created_at?: string
          id?: string
          instructions?: string | null
          is_default?: boolean
          label?: string
          landmark?: string | null
          latitude?: number | null
          line1: string
          line2?: string | null
          longitude?: number | null
          phone: string
          pincode: string
          recipient_name: string
          state?: string
          updated_at?: string
          user_id: string
          zone_id?: string | null
        }
        Update: {
          city?: string
          created_at?: string
          id?: string
          instructions?: string | null
          is_default?: boolean
          label?: string
          landmark?: string | null
          latitude?: number | null
          line1?: string
          line2?: string | null
          longitude?: number | null
          phone?: string
          pincode?: string
          recipient_name?: string
          state?: string
          updated_at?: string
          user_id?: string
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "addresses_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "delivery_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_activity_log: {
        Row: {
          action: string
          actor_email: string | null
          actor_id: string | null
          created_at: string
          entity: string | null
          entity_id: string | null
          id: string
          metadata: Json | null
          route: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: string
          metadata?: Json | null
          route?: string | null
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: string
          metadata?: Json | null
          route?: string | null
        }
        Relationships: []
      }
      admin_notifications: {
        Row: {
          body: string | null
          created_at: string
          entity: string | null
          entity_id: string | null
          id: string
          kind: string
          metadata: NonNullable<Json>
          read_at: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: string
          kind: string
          metadata?: NonNullable<Json>
          read_at?: string | null
          title: string
        }
        Update: {
          body?: string | null
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          read_at?: string | null
          title?: string
        }
        Relationships: []
      }
      ai_conversations: {
        Row: {
          archived: boolean
          created_at: string
          id: string
          last_message_at: string
          pinned: boolean
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          created_at?: string
          id?: string
          last_message_at?: string
          pinned?: boolean
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          id?: string
          last_message_at?: string
          pinned?: boolean
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          parts: Json | null
          role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          parts?: Json | null
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          parts?: Json | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      announcement_bar: {
        Row: {
          active: boolean
          bg_color: string | null
          countdown_at: string | null
          created_at: string
          cta_label: string | null
          cta_link: string | null
          ends_at: string | null
          fg_color: string | null
          id: string
          message: string
          priority: number
          starts_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          bg_color?: string | null
          countdown_at?: string | null
          created_at?: string
          cta_label?: string | null
          cta_link?: string | null
          ends_at?: string | null
          fg_color?: string | null
          id?: string
          message: string
          priority?: number
          starts_at?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          bg_color?: string | null
          countdown_at?: string | null
          created_at?: string
          cta_label?: string | null
          cta_link?: string | null
          ends_at?: string | null
          fg_color?: string | null
          id?: string
          message?: string
          priority?: number
          starts_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      auth_audit_logs: {
        Row: {
          created_at: string | null
          event_type: string
          id: string
          identifier: string
          ip_address: string
          metadata: Json | null
          success: boolean
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          event_type: string
          id?: string
          identifier: string
          ip_address: string
          metadata?: Json | null
          success?: boolean
          user_agent?: string | null
        }
        Update: {
          created_at?: string | null
          event_type?: string
          id?: string
          identifier?: string
          ip_address?: string
          metadata?: Json | null
          success?: boolean
          user_agent?: string | null
        }
        Relationships: []
      }
      auth_login_attempts: {
        Row: {
          challenge_verified: boolean | null
          created_at: string
          id: string
          identifier: string
          ip_address: string | null
          reason: string | null
          success: boolean
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          challenge_verified?: boolean | null
          created_at?: string
          id?: string
          identifier: string
          ip_address?: string | null
          reason?: string | null
          success?: boolean
          user_agent?: string | null
        }
        Update: {
          challenge_verified?: boolean | null
          created_at?: string
          id?: string
          identifier?: string
          ip_address?: string | null
          reason?: string | null
          success?: boolean
          user_agent?: string | null
        }
        Relationships: []
      }
      blog_posts: {
        Row: {
          author_id: string | null
          body_md: string
          category: string | null
          created_at: string
          excerpt: string | null
          hero_image_url: string | null
          id: string
          is_published: boolean
          og_image_url: string | null
          published_at: string | null
          reading_time_min: number | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          tags: string[] | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body_md?: string
          category?: string | null
          created_at?: string
          excerpt?: string | null
          hero_image_url?: string | null
          id?: string
          is_published?: boolean
          og_image_url?: string | null
          published_at?: string | null
          reading_time_min?: number | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          tags?: string[] | null
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          body_md?: string
          category?: string | null
          created_at?: string
          excerpt?: string | null
          hero_image_url?: string | null
          id?: string
          is_published?: boolean
          og_image_url?: string | null
          published_at?: string | null
          reading_time_min?: number | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          tags?: string[] | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          description: string | null
          emoji: string | null
          gradient: string | null
          hero_image_url: string | null
          id: string
          is_active: boolean
          is_draft: boolean
          name: string
          published_at: string | null
          short_description: string | null
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          emoji?: string | null
          gradient?: string | null
          hero_image_url?: string | null
          id?: string
          is_active?: boolean
          is_draft?: boolean
          name: string
          published_at?: string | null
          short_description?: string | null
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          emoji?: string | null
          gradient?: string | null
          hero_image_url?: string | null
          id?: string
          is_active?: boolean
          is_draft?: boolean
          name?: string
          published_at?: string | null
          short_description?: string | null
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          admin_notes: string | null
          created_at: string
          email: string | null
          id: string
          is_archived: boolean
          is_read: boolean
          kind: string
          message: string | null
          metadata: Json | null
          name: string | null
          phone: string | null
          subject: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_archived?: boolean
          is_read?: boolean
          kind?: string
          message?: string | null
          metadata?: Json | null
          name?: string | null
          phone?: string | null
          subject?: string | null
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_archived?: boolean
          is_read?: boolean
          kind?: string
          message?: string | null
          metadata?: Json | null
          name?: string | null
          phone?: string | null
          subject?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      coupon_redemptions: {
        Row: {
          coupon_id: string
          discount_amount: number
          id: string
          order_id: string | null
          redeemed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coupon_id: string
          discount_amount?: number
          id?: string
          order_id?: string | null
          redeemed_at?: string
          user_id: string
        }
        Update: {
          coupon_id?: string
          discount_amount?: number
          id?: string
          order_id?: string | null
          redeemed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coupon_redemptions_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_redemptions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          category_slugs: string[] | null
          code: string
          created_at: string
          description: string | null
          discount_type: string
          discount_value: number
          expires_at: string | null
          free_delivery: boolean
          id: string
          is_active: boolean
          max_discount: number | null
          max_uses: number | null
          min_purchase: number
          per_user_limit: number | null
          product_slugs: string[] | null
          starts_at: string | null
          updated_at: string
          uses_count: number
        }
        ComputedFields: never
        Insert: {
          category_slugs?: string[] | null
          code: string
          created_at?: string
          description?: string | null
          discount_type: string
          discount_value: number
          expires_at?: string | null
          free_delivery?: boolean
          id?: string
          is_active?: boolean
          max_discount?: number | null
          max_uses?: number | null
          min_purchase?: number
          per_user_limit?: number | null
          product_slugs?: string[] | null
          starts_at?: string | null
          updated_at?: string
          uses_count?: number
        }
        Update: {
          category_slugs?: string[] | null
          code?: string
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          expires_at?: string | null
          free_delivery?: boolean
          id?: string
          is_active?: boolean
          max_discount?: number | null
          max_uses?: number | null
          min_purchase?: number
          per_user_limit?: number | null
          product_slugs?: string[] | null
          starts_at?: string | null
          updated_at?: string
          uses_count?: number
        }
        Relationships: []
      }
      data_export_requests: {
        Row: {
          completed_at: string | null
          download_url: string | null
          id: string
          requested_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          download_url?: string | null
          id?: string
          requested_at?: string
          status?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          download_url?: string | null
          id?: string
          requested_at?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      delivery_slots: {
        Row: {
          capacity: number
          end_time: string
          id: string
          is_active: boolean
          label: string
          sort_order: number
          start_time: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number
          end_time: string
          id?: string
          is_active?: boolean
          label: string
          sort_order?: number
          start_time: string
        }
        Update: {
          capacity?: number
          end_time?: string
          id?: string
          is_active?: boolean
          label?: string
          sort_order?: number
          start_time?: string
        }
        Relationships: []
      }
      delivery_zones: {
        Row: {
          auto_pause_when_full: boolean
          closes_at: string | null
          created_at: string
          customer_notice: string | null
          daily_order_capacity: number | null
          delivery_fee_override: number | null
          delivery_mode: string
          eta_window: string
          express_delivery_fee_override: number | null
          free_delivery_threshold_override: number | null
          id: string
          is_serviceable: boolean
          latitude: number | null
          longitude: number | null
          minimum_order_value: number
          name: string
          opens_at: string | null
          operating_days: number[]
          paused_until: string | null
          pincode: string
          priority: number
          radius_km: number | null
          slug: string
          sort_order: number
          surcharge: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_pause_when_full?: boolean
          closes_at?: string | null
          created_at?: string
          customer_notice?: string | null
          daily_order_capacity?: number | null
          delivery_fee_override?: number | null
          delivery_mode?: string
          eta_window: string
          express_delivery_fee_override?: number | null
          free_delivery_threshold_override?: number | null
          id?: string
          is_serviceable?: boolean
          latitude?: number | null
          longitude?: number | null
          minimum_order_value?: number
          name: string
          opens_at?: string | null
          operating_days?: number[]
          paused_until?: string | null
          pincode: string
          priority?: number
          radius_km?: number | null
          slug: string
          sort_order?: number
          surcharge?: number
          updated_at?: string
        }
        Update: {
          auto_pause_when_full?: boolean
          closes_at?: string | null
          created_at?: string
          customer_notice?: string | null
          daily_order_capacity?: number | null
          delivery_fee_override?: number | null
          delivery_mode?: string
          eta_window?: string
          express_delivery_fee_override?: number | null
          free_delivery_threshold_override?: number | null
          id?: string
          is_serviceable?: boolean
          latitude?: number | null
          longitude?: number | null
          minimum_order_value?: number
          name?: string
          opens_at?: string | null
          operating_days?: number[]
          paused_until?: string | null
          pincode?: string
          priority?: number
          radius_km?: number | null
          slug?: string
          sort_order?: number
          surcharge?: number
          updated_at?: string
        }
        Relationships: []
      }
      dynamic_pricing_rules: {
        Row: {
          flat_fee: number | null
          id: string
          is_active: boolean
          multiplier: number | null
          name: string
          rule_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          flat_fee?: number | null
          id?: string
          is_active?: boolean
          multiplier?: number | null
          name: string
          rule_type: string
          updated_at?: string
        }
        Update: {
          flat_fee?: number | null
          id?: string
          is_active?: boolean
          multiplier?: number | null
          name?: string
          rule_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      error_events: {
        Row: {
          alerted_at: string | null
          context: NonNullable<Json>
          created_at: string
          fingerprint: string
          id: string
          mechanism: string | null
          message: string
          release: string | null
          replay_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          route: string | null
          severity: string
          source: string
          stack: string | null
          status: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          alerted_at?: string | null
          context?: NonNullable<Json>
          created_at?: string
          fingerprint: string
          id?: string
          mechanism?: string | null
          message: string
          release?: string | null
          replay_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          route?: string | null
          severity?: string
          source: string
          stack?: string | null
          status?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          alerted_at?: string | null
          context?: NonNullable<Json>
          created_at?: string
          fingerprint?: string
          id?: string
          mechanism?: string | null
          message?: string
          release?: string | null
          replay_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          route?: string | null
          severity?: string
          source?: string
          stack?: string | null
          status?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      faqs: {
        Row: {
          answer: string
          category: string
          created_at: string
          display_order: number
          id: string
          is_active: boolean
          question: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          category?: string
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          question: string
          updated_at?: string
        }
        Update: {
          answer?: string
          category?: string
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          question?: string
          updated_at?: string
        }
        Relationships: []
      }
      flash_sale_items: {
        Row: {
          id: string
          product_id: string
          sale_id: string
          sale_price: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          product_id: string
          sale_id: string
          sale_price: number
        }
        Update: {
          id?: string
          product_id?: string
          sale_id?: string
          sale_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "flash_sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flash_sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "flash_sales"
            referencedColumns: ["id"]
          },
        ]
      }
      flash_sales: {
        Row: {
          active: boolean
          auto_notify: boolean
          banner_image: string | null
          created_at: string
          description: string | null
          ends_at: string
          id: string
          name: string
          starts_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          auto_notify?: boolean
          banner_image?: string | null
          created_at?: string
          description?: string | null
          ends_at: string
          id?: string
          name: string
          starts_at: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          auto_notify?: boolean
          banner_image?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string
          id?: string
          name?: string
          starts_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      homepage_sections: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          display_order: number
          eyebrow: string | null
          id: string
          is_active: boolean
          is_draft: boolean
          key: string
          published_at: string | null
          subtitle: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          created_at?: string
          display_order?: number
          eyebrow?: string | null
          id?: string
          is_active?: boolean
          is_draft?: boolean
          key: string
          published_at?: string | null
          subtitle?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          display_order?: number
          eyebrow?: string | null
          id?: string
          is_active?: boolean
          is_draft?: boolean
          key?: string
          published_at?: string | null
          subtitle?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      import_runs: {
        Row: {
          actor_id: string | null
          created_at: string
          error_count: number
          failed_rows: NonNullable<Json>
          file_name: string | null
          id: string
          mode: string
          ok_count: number
          results: NonNullable<Json>
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          error_count?: number
          failed_rows?: NonNullable<Json>
          file_name?: string | null
          id?: string
          mode: string
          ok_count?: number
          results?: NonNullable<Json>
          total?: number
          updated_at?: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          error_count?: number
          failed_rows?: NonNullable<Json>
          file_name?: string | null
          id?: string
          mode?: string
          ok_count?: number
          results?: NonNullable<Json>
          total?: number
          updated_at?: string
        }
        Relationships: []
      }
      legal_pages: {
        Row: {
          body: string
          created_at: string
          eyebrow: string | null
          id: string
          is_published: boolean
          seo_description: string | null
          seo_title: string | null
          slug: string
          summary: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          eyebrow?: string | null
          id?: string
          is_published?: boolean
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          summary?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          eyebrow?: string | null
          id?: string
          is_published?: boolean
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          summary?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      media_files: {
        Row: {
          alt_text: string | null
          bucket: string
          created_at: string
          file_name: string
          folder: string
          height: number | null
          id: string
          mime_type: string | null
          path: string
          preset: string | null
          size_bytes: number | null
          tags: string[] | null
          updated_at: string
          uploaded_by: string | null
          url: string
          used_in: NonNullable<Json>
          variants: NonNullable<Json>
          width: number | null
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          bucket: string
          created_at?: string
          file_name: string
          folder?: string
          height?: number | null
          id?: string
          mime_type?: string | null
          path: string
          preset?: string | null
          size_bytes?: number | null
          tags?: string[] | null
          updated_at?: string
          uploaded_by?: string | null
          url: string
          used_in?: NonNullable<Json>
          variants?: NonNullable<Json>
          width?: number | null
        }
        Update: {
          alt_text?: string | null
          bucket?: string
          created_at?: string
          file_name?: string
          folder?: string
          height?: number | null
          id?: string
          mime_type?: string | null
          path?: string
          preset?: string | null
          size_bytes?: number | null
          tags?: string[] | null
          updated_at?: string
          uploaded_by?: string | null
          url?: string
          used_in?: NonNullable<Json>
          variants?: NonNullable<Json>
          width?: number | null
        }
        Relationships: []
      }
      nav_items: {
        Row: {
          created_at: string
          display_order: number
          href: string
          icon: string | null
          id: string
          is_active: boolean
          label: string
          menu_id: string
          open_in_new_tab: boolean
          parent_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          href: string
          icon?: string | null
          id?: string
          is_active?: boolean
          label: string
          menu_id: string
          open_in_new_tab?: boolean
          parent_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          href?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          label?: string
          menu_id?: string
          open_in_new_tab?: boolean
          parent_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nav_items_menu_id_fkey"
            columns: ["menu_id"]
            isOneToOne: false
            referencedRelation: "nav_menus"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nav_items_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "nav_items"
            referencedColumns: ["id"]
          },
        ]
      }
      nav_menus: {
        Row: {
          created_at: string
          id: string
          key: string
          label: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key: string
          label: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          label?: string
          updated_at?: string
        }
        Relationships: []
      }
      newsletter_subscriptions: {
        Row: {
          created_at: string | null
          email: string
          id: string
          ip_address: string | null
          last_attempt_at: string | null
          metadata: Json | null
          status: Database["public"]["Enums"]["newsletter_status"]
          unsubscribed_at: string | null
          verification_token: string | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          id?: string
          ip_address?: string | null
          last_attempt_at?: string | null
          metadata?: Json | null
          status?: Database["public"]["Enums"]["newsletter_status"]
          unsubscribed_at?: string | null
          verification_token?: string | null
          verified_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          id?: string
          ip_address?: string | null
          last_attempt_at?: string | null
          metadata?: Json | null
          status?: Database["public"]["Enums"]["newsletter_status"]
          unsubscribed_at?: string | null
          verification_token?: string | null
          verified_at?: string | null
        }
        Relationships: []
      }
      notification_campaigns: {
        Row: {
          animation: string | null
          bg_color: string | null
          body: string | null
          category: Database["public"]["Enums"]["notif_category"]
          channels: NonNullable<Json>
          created_at: string
          created_by: string | null
          cta_label: string | null
          cta_link: string | null
          display_ms: number
          emoji: string | null
          expires_at: string | null
          fg_color: string | null
          icon: string | null
          id: string
          image_url: string | null
          max_per_user_per_day: number | null
          max_recipients: number | null
          priority: Database["public"]["Enums"]["notif_priority"]
          published_at: string | null
          repeat_rule: string | null
          schedule_at: string | null
          send_rate_per_min: number | null
          sound_key: string | null
          status: Database["public"]["Enums"]["campaign_status"]
          subtitle: string | null
          targeting: NonNullable<Json>
          theme: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          animation?: string | null
          bg_color?: string | null
          body?: string | null
          category?: Database["public"]["Enums"]["notif_category"]
          channels?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_link?: string | null
          display_ms?: number
          emoji?: string | null
          expires_at?: string | null
          fg_color?: string | null
          icon?: string | null
          id?: string
          image_url?: string | null
          max_per_user_per_day?: number | null
          max_recipients?: number | null
          priority?: Database["public"]["Enums"]["notif_priority"]
          published_at?: string | null
          repeat_rule?: string | null
          schedule_at?: string | null
          send_rate_per_min?: number | null
          sound_key?: string | null
          status?: Database["public"]["Enums"]["campaign_status"]
          subtitle?: string | null
          targeting?: NonNullable<Json>
          theme?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          animation?: string | null
          bg_color?: string | null
          body?: string | null
          category?: Database["public"]["Enums"]["notif_category"]
          channels?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_link?: string | null
          display_ms?: number
          emoji?: string | null
          expires_at?: string | null
          fg_color?: string | null
          icon?: string | null
          id?: string
          image_url?: string | null
          max_per_user_per_day?: number | null
          max_recipients?: number | null
          priority?: Database["public"]["Enums"]["notif_priority"]
          published_at?: string | null
          repeat_rule?: string | null
          schedule_at?: string | null
          send_rate_per_min?: number | null
          sound_key?: string | null
          status?: Database["public"]["Enums"]["campaign_status"]
          subtitle?: string | null
          targeting?: NonNullable<Json>
          theme?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      notification_deliveries: {
        Row: {
          archived_at: string | null
          body: string | null
          campaign_id: string | null
          category: Database["public"]["Enums"]["notif_category"]
          channel: string
          clicked_at: string | null
          converted_order_id: string | null
          cta_label: string | null
          cta_link: string | null
          delivered_at: string | null
          dismissed_at: string | null
          icon: string | null
          id: string
          image_url: string | null
          metadata: Json | null
          opened_at: string | null
          priority: Database["public"]["Enums"]["notif_priority"]
          saved: boolean
          sent_at: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          body?: string | null
          campaign_id?: string | null
          category?: Database["public"]["Enums"]["notif_category"]
          channel?: string
          clicked_at?: string | null
          converted_order_id?: string | null
          cta_label?: string | null
          cta_link?: string | null
          delivered_at?: string | null
          dismissed_at?: string | null
          icon?: string | null
          id?: string
          image_url?: string | null
          metadata?: Json | null
          opened_at?: string | null
          priority?: Database["public"]["Enums"]["notif_priority"]
          saved?: boolean
          sent_at?: string
          title: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          body?: string | null
          campaign_id?: string | null
          category?: Database["public"]["Enums"]["notif_category"]
          channel?: string
          clicked_at?: string | null
          converted_order_id?: string | null
          cta_label?: string | null
          cta_link?: string | null
          delivered_at?: string | null
          dismissed_at?: string | null
          icon?: string | null
          id?: string
          image_url?: string | null
          metadata?: Json | null
          opened_at?: string | null
          priority?: Database["public"]["Enums"]["notif_priority"]
          saved?: boolean
          sent_at?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_deliveries_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "notification_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          categories: NonNullable<Json>
          channel_categories: NonNullable<Json>
          email: string | null
          email_enabled: boolean
          enabled: boolean
          in_app_enabled: boolean
          phone: string | null
          push_enabled: boolean
          sms_enabled: boolean
          sound_muted: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categories?: NonNullable<Json>
          channel_categories?: NonNullable<Json>
          email?: string | null
          email_enabled?: boolean
          enabled?: boolean
          in_app_enabled?: boolean
          phone?: string | null
          push_enabled?: boolean
          sms_enabled?: boolean
          sound_muted?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          categories?: NonNullable<Json>
          channel_categories?: NonNullable<Json>
          email?: string | null
          email_enabled?: boolean
          enabled?: boolean
          in_app_enabled?: boolean
          phone?: string | null
          push_enabled?: boolean
          sms_enabled?: boolean
          sound_muted?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_snoozes: {
        Row: {
          category: Database["public"]["Enums"]["notif_category"] | null
          created_at: string
          delivery_id: string | null
          id: string
          until_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: Database["public"]["Enums"]["notif_category"] | null
          created_at?: string
          delivery_id?: string | null
          id?: string
          until_at: string
          user_id: string
        }
        Update: {
          category?: Database["public"]["Enums"]["notif_category"] | null
          created_at?: string
          delivery_id?: string | null
          id?: string
          until_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_snoozes_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "notification_deliveries"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_webhook_deliveries: {
        Row: {
          attempts: number
          created_at: string
          delivered_at: string | null
          event: string
          id: string
          next_retry_at: string | null
          payload: NonNullable<Json>
          response_body: string | null
          response_status: number | null
          webhook_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          event: string
          id?: string
          next_retry_at?: string | null
          payload: NonNullable<Json>
          response_body?: string | null
          response_status?: number | null
          webhook_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          event?: string
          id?: string
          next_retry_at?: string | null
          payload?: NonNullable<Json>
          response_body?: string | null
          response_status?: number | null
          webhook_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_webhook_deliveries_webhook_id_fkey"
            columns: ["webhook_id"]
            isOneToOne: false
            referencedRelation: "notification_webhooks"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_webhooks: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          events: NonNullable<Json>
          id: string
          label: string
          secret: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          events?: NonNullable<Json>
          id?: string
          label: string
          secret: string
          updated_at?: string
          url: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          events?: NonNullable<Json>
          id?: string
          label?: string
          secret?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          is_read: boolean
          kind: string
          link: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          kind?: string
          link?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          kind?: string
          link?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      offers: {
        Row: {
          badge: string | null
          created_at: string
          cta_href: string | null
          cta_label: string | null
          description: string | null
          display_order: number
          ends_at: string | null
          id: string
          image_url: string | null
          is_active: boolean
          starts_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          badge?: string | null
          created_at?: string
          cta_href?: string | null
          cta_label?: string | null
          description?: string | null
          display_order?: number
          ends_at?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          starts_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          badge?: string | null
          created_at?: string
          cta_href?: string | null
          cta_label?: string | null
          description?: string | null
          display_order?: number
          ends_at?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          starts_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_internal_notes: {
        Row: {
          actor_email: string | null
          actor_id: string | null
          created_at: string
          id: string
          kind: string
          note: string | null
          order_id: string
          ref_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          note?: string | null
          order_id: string
          ref_id?: string | null
        }
        Update: {
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          note?: string | null
          order_id?: string
          ref_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_internal_notes_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          line_total: number
          order_id: string
          product_id: string | null
          product_name: string
          product_slug: string
          quantity: number
          unit_price: number
          weight_grams: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          line_total: number
          order_id: string
          product_id?: string | null
          product_name: string
          product_slug: string
          quantity?: number
          unit_price: number
          weight_grams?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          line_total?: number
          order_id?: string
          product_id?: string | null
          product_name?: string
          product_slug?: string
          quantity?: number
          unit_price?: number
          weight_grams?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_events: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          note: string | null
          order_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          order_id: string
          status: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          order_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_status_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address_snapshot: NonNullable<Json>
          cancellation_reason: string | null
          cancelled_at: string | null
          coupon_code: string | null
          created_at: string
          delivered_at: string | null
          delivered_by: string | null
          delivery_fee: number
          delivery_otp: string | null
          delivery_type: string
          delivery_zone_id: string | null
          discount: number
          driver_id: string | null
          driver_name: string | null
          driver_phone: string | null
          driver_vehicle: string | null
          estimated_delivery_at: string | null
          id: string
          invoice_number: string | null
          notes: string | null
          order_number: string
          otp_attempts: number
          otp_expires_at: string | null
          otp_locked_until: string | null
          otp_verified_at: string | null
          payment_method: string | null
          payment_status: string
          platform_fee: number
          proof_photo_url: string | null
          proof_signature_url: string | null
          refund_amount: number | null
          refund_status: string | null
          rider_commission: number | null
          rider_payment_status: string | null
          scheduled_at: string | null
          special_instructions: string | null
          status: string
          subtotal: number
          taxes: number
          total: number
          transaction_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address_snapshot: NonNullable<Json>
          cancellation_reason?: string | null
          cancelled_at?: string | null
          coupon_code?: string | null
          created_at?: string
          delivered_at?: string | null
          delivered_by?: string | null
          delivery_fee?: number
          delivery_otp?: string | null
          delivery_type?: string
          delivery_zone_id?: string | null
          discount?: number
          driver_id?: string | null
          driver_name?: string | null
          driver_phone?: string | null
          driver_vehicle?: string | null
          estimated_delivery_at?: string | null
          id?: string
          invoice_number?: string | null
          notes?: string | null
          order_number?: string
          otp_attempts?: number
          otp_expires_at?: string | null
          otp_locked_until?: string | null
          otp_verified_at?: string | null
          payment_method?: string | null
          payment_status?: string
          platform_fee?: number
          proof_photo_url?: string | null
          proof_signature_url?: string | null
          refund_amount?: number | null
          refund_status?: string | null
          rider_commission?: number | null
          rider_payment_status?: string | null
          scheduled_at?: string | null
          special_instructions?: string | null
          status?: string
          subtotal?: number
          taxes?: number
          total?: number
          transaction_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address_snapshot?: NonNullable<Json>
          cancellation_reason?: string | null
          cancelled_at?: string | null
          coupon_code?: string | null
          created_at?: string
          delivered_at?: string | null
          delivered_by?: string | null
          delivery_fee?: number
          delivery_otp?: string | null
          delivery_type?: string
          delivery_zone_id?: string | null
          discount?: number
          driver_id?: string | null
          driver_name?: string | null
          driver_phone?: string | null
          driver_vehicle?: string | null
          estimated_delivery_at?: string | null
          id?: string
          invoice_number?: string | null
          notes?: string | null
          order_number?: string
          otp_attempts?: number
          otp_expires_at?: string | null
          otp_locked_until?: string | null
          otp_verified_at?: string | null
          payment_method?: string | null
          payment_status?: string
          platform_fee?: number
          proof_photo_url?: string | null
          proof_signature_url?: string | null
          refund_amount?: number | null
          refund_status?: string | null
          rider_commission?: number | null
          rider_payment_status?: string | null
          scheduled_at?: string | null
          special_instructions?: string | null
          status?: string
          subtotal?: number
          taxes?: number
          total?: number
          transaction_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_delivery_zone_id_fkey"
            columns: ["delivery_zone_id"]
            isOneToOne: false
            referencedRelation: "delivery_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      otp_verification_attempts: {
        Row: {
          actor_email: string | null
          actor_id: string | null
          attempt_number: number | null
          created_at: string
          id: string
          order_id: string
          reason: string | null
          success: boolean
        }
        ComputedFields: never
        Insert: {
          actor_email?: string | null
          actor_id?: string | null
          attempt_number?: number | null
          created_at?: string
          id?: string
          order_id: string
          reason?: string | null
          success: boolean
        }
        Update: {
          actor_email?: string | null
          actor_id?: string | null
          attempt_number?: number | null
          created_at?: string
          id?: string
          order_id?: string
          reason?: string | null
          success?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "otp_verification_attempts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      page_seo: {
        Row: {
          canonical_url: string | null
          created_at: string
          description: string | null
          draft_canonical_url: string | null
          draft_description: string | null
          draft_og_description: string | null
          draft_og_image_url: string | null
          draft_og_title: string | null
          draft_robots: string | null
          draft_schema_json: Json | null
          draft_title: string | null
          draft_twitter_card: string | null
          draft_updated_at: string | null
          draft_updated_by: string | null
          has_draft: boolean
          id: string
          og_description: string | null
          og_image_url: string | null
          og_title: string | null
          path: string
          robots: string | null
          schema_json: Json | null
          title: string | null
          twitter_card: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          canonical_url?: string | null
          created_at?: string
          description?: string | null
          draft_canonical_url?: string | null
          draft_description?: string | null
          draft_og_description?: string | null
          draft_og_image_url?: string | null
          draft_og_title?: string | null
          draft_robots?: string | null
          draft_schema_json?: Json | null
          draft_title?: string | null
          draft_twitter_card?: string | null
          draft_updated_at?: string | null
          draft_updated_by?: string | null
          has_draft?: boolean
          id?: string
          og_description?: string | null
          og_image_url?: string | null
          og_title?: string | null
          path: string
          robots?: string | null
          schema_json?: Json | null
          title?: string | null
          twitter_card?: string | null
          updated_at?: string
        }
        Update: {
          canonical_url?: string | null
          created_at?: string
          description?: string | null
          draft_canonical_url?: string | null
          draft_description?: string | null
          draft_og_description?: string | null
          draft_og_image_url?: string | null
          draft_og_title?: string | null
          draft_robots?: string | null
          draft_schema_json?: Json | null
          draft_title?: string | null
          draft_twitter_card?: string | null
          draft_updated_at?: string | null
          draft_updated_by?: string | null
          has_draft?: boolean
          id?: string
          og_description?: string | null
          og_image_url?: string | null
          og_title?: string | null
          path?: string
          robots?: string | null
          schema_json?: Json | null
          title?: string | null
          twitter_card?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      payment_captures: {
        Row: {
          amount_paise: number
          created_at: string
          id: string
          order_id: string
          razorpay_order_id: string | null
          razorpay_payment_id: string
          source: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          created_at?: string
          id?: string
          order_id: string
          razorpay_order_id?: string | null
          razorpay_payment_id: string
          source?: string
          status: string
        }
        Update: {
          amount_paise?: number
          created_at?: string
          id?: string
          order_id?: string
          razorpay_order_id?: string | null
          razorpay_payment_id?: string
          source?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_captures_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          amount: number | null
          created_at: string
          event: string
          id: string
          metadata: NonNullable<Json>
          order_id: string
          order_status: string | null
          payment_status: string | null
          reason: string | null
          source: string
          transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string
          event: string
          id?: string
          metadata?: NonNullable<Json>
          order_id: string
          order_status?: string | null
          payment_status?: string | null
          reason?: string | null
          source?: string
          transaction_id?: string | null
        }
        Update: {
          amount?: number | null
          created_at?: string
          event?: string
          id?: string
          metadata?: NonNullable<Json>
          order_id?: string
          order_status?: string | null
          payment_status?: string | null
          reason?: string | null
          source?: string
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_intents: {
        Row: {
          amount_paise: number
          created_at: string
          currency: string
          id: string
          idempotency_key: string
          order_id: string
          razorpay_order_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          created_at?: string
          currency?: string
          id?: string
          idempotency_key: string
          order_id: string
          razorpay_order_id: string
          updated_at?: string
        }
        Update: {
          amount_paise?: number
          created_at?: string
          currency?: string
          id?: string
          idempotency_key?: string
          order_id?: string
          razorpay_order_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_intents_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_methods: {
        Row: {
          brand: string | null
          created_at: string
          expires_month: number | null
          expires_year: number | null
          holder_name: string | null
          id: string
          is_default: boolean
          kind: string
          last4: string | null
          metadata: NonNullable<Json>
          updated_at: string
          upi_vpa: string | null
          user_id: string
          wallet_provider: string | null
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          created_at?: string
          expires_month?: number | null
          expires_year?: number | null
          holder_name?: string | null
          id?: string
          is_default?: boolean
          kind: string
          last4?: string | null
          metadata?: NonNullable<Json>
          updated_at?: string
          upi_vpa?: string | null
          user_id: string
          wallet_provider?: string | null
        }
        Update: {
          brand?: string | null
          created_at?: string
          expires_month?: number | null
          expires_year?: number | null
          holder_name?: string | null
          id?: string
          is_default?: boolean
          kind?: string
          last4?: string | null
          metadata?: NonNullable<Json>
          updated_at?: string
          upi_vpa?: string | null
          user_id?: string
          wallet_provider?: string | null
        }
        Relationships: []
      }
      payment_metrics: {
        Row: {
          count: number
          created_at: string
          id: string
          last_at: string
          metric: string
          order_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          created_at?: string
          id?: string
          last_at?: string
          metric: string
          order_id?: string | null
          updated_at?: string
        }
        Update: {
          count?: number
          created_at?: string
          id?: string
          last_at?: string
          metric?: string
          order_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_metrics_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_retry_links: {
        Row: {
          amount_paise: number
          created_at: string
          created_by: string | null
          id: string
          order_id: string
          razorpay_link_id: string
          razorpay_payment_id: string | null
          short_url: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          created_at?: string
          created_by?: string | null
          id?: string
          order_id: string
          razorpay_link_id: string
          razorpay_payment_id?: string | null
          short_url?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount_paise?: number
          created_at?: string
          created_by?: string | null
          id?: string
          order_id?: string
          razorpay_link_id?: string
          razorpay_payment_id?: string | null
          short_url?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_retry_links_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      perf_samples: {
        Row: {
          cls: number | null
          created_at: string
          device: string | null
          duration_ms: number | null
          fcp_ms: number | null
          id: number
          image_count: number | null
          image_kb: number | null
          kind: string
          lcp_ms: number | null
          page_kb: number | null
          path: string
          ttfb_ms: number | null
        }
        ComputedFields: never
        Insert: {
          cls?: number | null
          created_at?: string
          device?: string | null
          duration_ms?: number | null
          fcp_ms?: number | null
          id?: never
          image_count?: number | null
          image_kb?: number | null
          kind: string
          lcp_ms?: number | null
          page_kb?: number | null
          path: string
          ttfb_ms?: number | null
        }
        Update: {
          cls?: number | null
          created_at?: string
          device?: string | null
          duration_ms?: number | null
          fcp_ms?: number | null
          id?: never
          image_count?: number | null
          image_kb?: number | null
          kind?: string
          lcp_ms?: number | null
          page_kb?: number | null
          path?: string
          ttfb_ms?: number | null
        }
        Relationships: []
      }
      pricing_mismatch_events: {
        Row: {
          coupon_code: string | null
          created_at: string
          delta: number | null
          id: string
          items: NonNullable<Json>
          kind: string
          previous_total: number
          server_total: number
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          coupon_code?: string | null
          created_at?: string
          delta?: never
          id?: string
          items?: NonNullable<Json>
          kind: string
          previous_total: number
          server_total: number
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          coupon_code?: string | null
          created_at?: string
          delta?: never
          id?: string
          items?: NonNullable<Json>
          kind?: string
          previous_total?: number
          server_total?: number
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      pricing_settings: {
        Row: {
          created_at: string
          delivery_enabled: boolean
          delivery_fee: number
          express_delivery_fee: number
          free_delivery_threshold: number
          id: boolean
          platform_fee_enabled: boolean
          platform_fee_max: number | null
          platform_fee_min: number
          platform_fee_type: string
          platform_fee_value: number
          tax_enabled: boolean
          tax_rate: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_enabled?: boolean
          delivery_fee?: number
          express_delivery_fee?: number
          free_delivery_threshold?: number
          id?: boolean
          platform_fee_enabled?: boolean
          platform_fee_max?: number | null
          platform_fee_min?: number
          platform_fee_type?: string
          platform_fee_value?: number
          tax_enabled?: boolean
          tax_rate?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          delivery_enabled?: boolean
          delivery_fee?: number
          express_delivery_fee?: number
          free_delivery_threshold?: number
          id?: boolean
          platform_fee_enabled?: boolean
          platform_fee_max?: number | null
          platform_fee_min?: number
          platform_fee_type?: string
          platform_fee_value?: number
          tax_enabled?: boolean
          tax_rate?: number
          updated_at?: string
        }
        Relationships: []
      }
      product_reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          product_id: string
          rating: number
          user_id: string | null
          user_name: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          product_id: string
          rating: number
          user_id?: string | null
          user_name: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          product_id?: string
          rating?: number
          user_id?: string | null
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          allow_custom_qty: boolean
          barcode: string | null
          base_weight_grams: number
          benefits: string[] | null
          category_id: string | null
          color_gradient: string | null
          cooking_tips: string | null
          cooking_tips_list: string[] | null
          created_at: string
          default_qty_g: number | null
          description: string | null
          discount_price: number | null
          emoji: string | null
          farm: string | null
          gallery: string[] | null
          harvest_date: string | null
          id: string
          image_url: string | null
          is_active: boolean
          is_bestseller: boolean
          is_draft: boolean
          is_featured: boolean
          is_organic: boolean
          is_seasonal: boolean
          max_order: number | null
          max_qty_g: number | null
          min_order: number
          min_qty_g: number | null
          mrp: number | null
          name: string
          nutrition: Json | null
          origin: string | null
          price_per_gram: number | null
          price_per_kg: number | null
          price_per_unit: number
          price_per_unit_each: number | null
          pricing_mode: string
          published_at: string | null
          rating: number | null
          reviews_count: number | null
          seo_description: string | null
          seo_title: string | null
          shelf_life: string | null
          short_description: string | null
          sku: string | null
          slug: string
          sort_order: number
          step_g: number | null
          stock: number
          storage_tips: string | null
          tagline: string | null
          tags: string[] | null
          unit: string
          unit_label: string | null
          updated_at: string
          weight_variants: Json | null
          weights: number[] | null
        }
        ComputedFields: never
        Insert: {
          allow_custom_qty?: boolean
          barcode?: string | null
          base_weight_grams?: number
          benefits?: string[] | null
          category_id?: string | null
          color_gradient?: string | null
          cooking_tips?: string | null
          cooking_tips_list?: string[] | null
          created_at?: string
          default_qty_g?: number | null
          description?: string | null
          discount_price?: number | null
          emoji?: string | null
          farm?: string | null
          gallery?: string[] | null
          harvest_date?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_bestseller?: boolean
          is_draft?: boolean
          is_featured?: boolean
          is_organic?: boolean
          is_seasonal?: boolean
          max_order?: number | null
          max_qty_g?: number | null
          min_order?: number
          min_qty_g?: number | null
          mrp?: number | null
          name: string
          nutrition?: Json | null
          origin?: string | null
          price_per_gram?: number | null
          price_per_kg?: number | null
          price_per_unit: number
          price_per_unit_each?: number | null
          pricing_mode?: string
          published_at?: string | null
          rating?: number | null
          reviews_count?: number | null
          seo_description?: string | null
          seo_title?: string | null
          shelf_life?: string | null
          short_description?: string | null
          sku?: string | null
          slug: string
          sort_order?: number
          step_g?: number | null
          stock?: number
          storage_tips?: string | null
          tagline?: string | null
          tags?: string[] | null
          unit?: string
          unit_label?: string | null
          updated_at?: string
          weight_variants?: Json | null
          weights?: number[] | null
        }
        Update: {
          allow_custom_qty?: boolean
          barcode?: string | null
          base_weight_grams?: number
          benefits?: string[] | null
          category_id?: string | null
          color_gradient?: string | null
          cooking_tips?: string | null
          cooking_tips_list?: string[] | null
          created_at?: string
          default_qty_g?: number | null
          description?: string | null
          discount_price?: number | null
          emoji?: string | null
          farm?: string | null
          gallery?: string[] | null
          harvest_date?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_bestseller?: boolean
          is_draft?: boolean
          is_featured?: boolean
          is_organic?: boolean
          is_seasonal?: boolean
          max_order?: number | null
          max_qty_g?: number | null
          min_order?: number
          min_qty_g?: number | null
          mrp?: number | null
          name?: string
          nutrition?: Json | null
          origin?: string | null
          price_per_gram?: number | null
          price_per_kg?: number | null
          price_per_unit?: number
          price_per_unit_each?: number | null
          pricing_mode?: string
          published_at?: string | null
          rating?: number | null
          reviews_count?: number | null
          seo_description?: string | null
          seo_title?: string | null
          shelf_life?: string | null
          short_description?: string | null
          sku?: string | null
          slug?: string
          sort_order?: number
          step_g?: number | null
          stock?: number
          storage_tips?: string | null
          tagline?: string | null
          tags?: string[] | null
          unit?: string
          unit_label?: string | null
          updated_at?: string
          weight_variants?: Json | null
          weights?: number[] | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          date_of_birth: string | null
          default_address_id: string | null
          display_name: string | null
          gender: string | null
          id: string
          onboarding_status: Json | null
          phone: string | null
          preferred_language: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          date_of_birth?: string | null
          default_address_id?: string | null
          display_name?: string | null
          gender?: string | null
          id: string
          onboarding_status?: Json | null
          phone?: string | null
          preferred_language?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          date_of_birth?: string | null
          default_address_id?: string | null
          display_name?: string | null
          gender?: string | null
          id?: string
          onboarding_status?: Json | null
          phone?: string | null
          preferred_language?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_default_address_id_fkey"
            columns: ["default_address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
        ]
      }
      propagation_metrics: {
        Row: {
          acked_at: string | null
          actor_id: string | null
          breached: boolean
          created_at: string
          entity: string
          entity_id: string | null
          id: string
          propagation_ms: number | null
          saved_at: string
        }
        ComputedFields: never
        Insert: {
          acked_at?: string | null
          actor_id?: string | null
          breached?: boolean
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: string
          propagation_ms?: number | null
          saved_at?: string
        }
        Update: {
          acked_at?: string | null
          actor_id?: string | null
          breached?: boolean
          created_at?: string
          entity?: string
          entity_id?: string | null
          id?: string
          propagation_ms?: number | null
          saved_at?: string
        }
        Relationships: []
      }
      public_cache_version: {
        Row: {
          scope: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          scope: string
          updated_at?: string
          version?: number
        }
        Update: {
          scope?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      recipes: {
        Row: {
          author_id: string | null
          cook_time_min: number | null
          created_at: string
          difficulty: string | null
          excerpt: string | null
          hero_image_url: string | null
          id: string
          ingredients: NonNullable<Json>
          is_featured: boolean
          is_published: boolean
          nutrition: Json | null
          og_image_url: string | null
          prep_time_min: number | null
          published_at: string | null
          related_product_ids: string[] | null
          seo_description: string | null
          seo_title: string | null
          servings: number | null
          slug: string
          steps: NonNullable<Json>
          tags: string[] | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          cook_time_min?: number | null
          created_at?: string
          difficulty?: string | null
          excerpt?: string | null
          hero_image_url?: string | null
          id?: string
          ingredients?: NonNullable<Json>
          is_featured?: boolean
          is_published?: boolean
          nutrition?: Json | null
          og_image_url?: string | null
          prep_time_min?: number | null
          published_at?: string | null
          related_product_ids?: string[] | null
          seo_description?: string | null
          seo_title?: string | null
          servings?: number | null
          slug: string
          steps?: NonNullable<Json>
          tags?: string[] | null
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          cook_time_min?: number | null
          created_at?: string
          difficulty?: string | null
          excerpt?: string | null
          hero_image_url?: string | null
          id?: string
          ingredients?: NonNullable<Json>
          is_featured?: boolean
          is_published?: boolean
          nutrition?: Json | null
          og_image_url?: string | null
          prep_time_min?: number | null
          published_at?: string | null
          related_product_ids?: string[] | null
          seo_description?: string | null
          seo_title?: string | null
          servings?: number | null
          slug?: string
          steps?: NonNullable<Json>
          tags?: string[] | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      reconciliation_runs: {
        Row: {
          changed: number
          checked: number
          created_at: string
          detail: NonNullable<Json>
          duration_ms: number | null
          failed: number
          id: string
          source: string
        }
        ComputedFields: never
        Insert: {
          changed?: number
          checked?: number
          created_at?: string
          detail?: NonNullable<Json>
          duration_ms?: number | null
          failed?: number
          id?: string
          source?: string
        }
        Update: {
          changed?: number
          checked?: number
          created_at?: string
          detail?: NonNullable<Json>
          duration_ms?: number | null
          failed?: number
          id?: string
          source?: string
        }
        Relationships: []
      }
      redirects: {
        Row: {
          created_at: string
          from_path: string
          id: string
          is_active: boolean
          status_code: number
          to_path: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_path: string
          id?: string
          is_active?: boolean
          status_code?: number
          to_path: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          from_path?: string
          id?: string
          is_active?: boolean
          status_code?: number
          to_path?: string
          updated_at?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          code: string
          created_at: string
          credit_amount: number
          id: string
          invitee_email: string | null
          redeemed_by: string | null
          referrer_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          credit_amount?: number
          id?: string
          invitee_email?: string | null
          redeemed_by?: string | null
          referrer_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          credit_amount?: number
          id?: string
          invitee_email?: string | null
          redeemed_by?: string | null
          referrer_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      refund_requests: {
        Row: {
          amount: number
          created_at: string
          id: string
          order_id: string
          processed_at: string | null
          processed_by: string | null
          reason: string | null
          requested_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          order_id: string
          processed_at?: string | null
          processed_by?: string | null
          reason?: string | null
          requested_by?: string | null
          status?: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          order_id?: string
          processed_at?: string | null
          processed_by?: string | null
          reason?: string | null
          requested_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "refund_requests_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_ledger: {
        Row: {
          created_at: string
          id: string
          metadata: NonNullable<Json>
          order_id: string | null
          points: number
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          order_id?: string | null
          points: number
          reason: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          order_id?: string | null
          points?: number
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reward_ledger_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      rider_applications: {
        Row: {
          created_at: string | null
          email: string
          experience_years: string | null
          id: string
          name: string
          phone: string
          status: string
          updated_at: string | null
          vehicle_type: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          experience_years?: string | null
          id?: string
          name: string
          phone: string
          status?: string
          updated_at?: string | null
          vehicle_type?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          experience_years?: string | null
          id?: string
          name?: string
          phone?: string
          status?: string
          updated_at?: string | null
          vehicle_type?: string | null
        }
        Relationships: []
      }
      rider_availability: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          id: string
          is_online: boolean
          kyc_notes: string | null
          kyc_status: string
          last_location: Json | null
          name: string
          onboarding_completed: boolean | null
          phone: string | null
          photo_url: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          id?: string
          is_online?: boolean
          kyc_notes?: string | null
          kyc_status?: string
          last_location?: Json | null
          name: string
          onboarding_completed?: boolean | null
          phone?: string | null
          photo_url?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          id?: string
          is_online?: boolean
          kyc_notes?: string | null
          kyc_status?: string
          last_location?: Json | null
          name?: string
          onboarding_completed?: boolean | null
          phone?: string | null
          photo_url?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      rider_bank_details: {
        Row: {
          account_holder_name: string
          account_number_encrypted: string
          account_number_masked: string
          account_type: string | null
          bank_name: string
          created_at: string | null
          external_beneficiary_id: string | null
          id: string
          ifsc_code: string
          rider_id: string
          updated_at: string | null
          verification_error: string | null
          verification_status: string | null
        }
        ComputedFields: never
        Insert: {
          account_holder_name: string
          account_number_encrypted: string
          account_number_masked: string
          account_type?: string | null
          bank_name: string
          created_at?: string | null
          external_beneficiary_id?: string | null
          id?: string
          ifsc_code: string
          rider_id: string
          updated_at?: string | null
          verification_error?: string | null
          verification_status?: string | null
        }
        Update: {
          account_holder_name?: string
          account_number_encrypted?: string
          account_number_masked?: string
          account_type?: string | null
          bank_name?: string
          created_at?: string | null
          external_beneficiary_id?: string | null
          id?: string
          ifsc_code?: string
          rider_id?: string
          updated_at?: string | null
          verification_error?: string | null
          verification_status?: string | null
        }
        Relationships: []
      }
      rider_kyc_documents: {
        Row: {
          created_at: string
          doc_number: string | null
          doc_type: string
          file_url: string | null
          id: string
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          rider_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doc_number?: string | null
          doc_type: string
          file_url?: string | null
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          rider_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          doc_number?: string | null
          doc_type?: string
          file_url?: string | null
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          rider_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      rider_logs: {
        Row: {
          action: string
          created_at: string | null
          id: string
          metadata: Json | null
          rider_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          rider_id: string
        }
        Update: {
          action?: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          rider_id?: string
        }
        Relationships: []
      }
      rider_wallets: {
        Row: {
          balance: number
          created_at: string | null
          id: string
          pending_earnings: number | null
          rider_id: string
          total_withdrawn: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          balance?: number
          created_at?: string | null
          id?: string
          pending_earnings?: number | null
          rider_id: string
          total_withdrawn?: number | null
          updated_at?: string | null
        }
        Update: {
          balance?: number
          created_at?: string | null
          id?: string
          pending_earnings?: number | null
          rider_id?: string
          total_withdrawn?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      rider_withdrawals: {
        Row: {
          amount: number
          approved_by: string | null
          created_at: string | null
          external_payout_id: string | null
          id: string
          paid_by: string | null
          payout_data: Json | null
          payout_date: string | null
          rider_id: string
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          approved_by?: string | null
          created_at?: string | null
          external_payout_id?: string | null
          id?: string
          paid_by?: string | null
          payout_data?: Json | null
          payout_date?: string | null
          rider_id: string
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          amount?: number
          approved_by?: string | null
          created_at?: string | null
          external_payout_id?: string | null
          id?: string
          paid_by?: string | null
          payout_data?: Json | null
          payout_date?: string | null
          rider_id?: string
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      security_events: {
        Row: {
          created_at: string
          id: string
          ip_hash: string | null
          kind: string
          metadata: NonNullable<Json>
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          kind: string
          metadata?: NonNullable<Json>
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          kind?: string
          metadata?: NonNullable<Json>
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      security_metrics: {
        Row: {
          created_at: string | null
          id: string
          metadata: Json | null
          metric_name: string
          metric_value: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          metadata?: Json | null
          metric_name: string
          metric_value?: number | null
        }
        Update: {
          created_at?: string | null
          id?: string
          metadata?: Json | null
          metric_name?: string
          metric_value?: number | null
        }
        Relationships: []
      }
      session_replays: {
        Row: {
          created_at: string
          duration_ms: number | null
          event_count: number
          events: NonNullable<Json>
          fingerprint: string | null
          id: string
          release: string | null
          route: string | null
          session_id: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms?: number | null
          event_count?: number
          events?: NonNullable<Json>
          fingerprint?: string | null
          id?: string
          release?: string | null
          route?: string | null
          session_id: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          event_count?: number
          events?: NonNullable<Json>
          fingerprint?: string | null
          id?: string
          release?: string | null
          route?: string | null
          session_id?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      shop_operating_hours: {
        Row: {
          is_open: boolean
          key: string
          updated_at: string
          weekly_schedule: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          is_open?: boolean
          key?: string
          updated_at?: string
          weekly_schedule?: NonNullable<Json>
        }
        Update: {
          is_open?: boolean
          key?: string
          updated_at?: string
          weekly_schedule?: NonNullable<Json>
        }
        Relationships: []
      }
      site_content: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_public: boolean
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          is_public: boolean
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          is_public?: boolean
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          is_public?: boolean
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      site_visits: {
        Row: {
          id: string
          path: string
          referrer: string | null
          session_id: string | null
          user_agent: string | null
          user_id: string | null
          visited_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          path: string
          referrer?: string | null
          session_id?: string | null
          user_agent?: string | null
          user_id?: string | null
          visited_at?: string
        }
        Update: {
          id?: string
          path?: string
          referrer?: string | null
          session_id?: string | null
          user_agent?: string | null
          user_id?: string | null
          visited_at?: string
        }
        Relationships: []
      }
      sound_assets: {
        Row: {
          enabled: boolean
          id: string
          key: string
          label: string
          updated_at: string
          url: string | null
          volume: number
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          id?: string
          key: string
          label: string
          updated_at?: string
          url?: string | null
          volume?: number
        }
        Update: {
          enabled?: boolean
          id?: string
          key?: string
          label?: string
          updated_at?: string
          url?: string | null
          volume?: number
        }
        Relationships: []
      }
      support_ticket_messages: {
        Row: {
          attachments: NonNullable<Json>
          author_id: string | null
          author_role: string
          body: string
          created_at: string
          id: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          attachments?: NonNullable<Json>
          author_id?: string | null
          author_role?: string
          body: string
          created_at?: string
          id?: string
          ticket_id: string
        }
        Update: {
          attachments?: NonNullable<Json>
          author_id?: string | null
          author_role?: string
          body?: string
          created_at?: string
          id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          category: string
          created_at: string
          id: string
          last_message_at: string
          order_id: string | null
          priority: string
          status: string
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          id?: string
          last_message_at?: string
          order_id?: string | null
          priority?: string
          status?: string
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          last_message_at?: string
          order_id?: string | null
          priority?: string
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      testimonials: {
        Row: {
          avatar_url: string | null
          city: string | null
          created_at: string
          display_order: number
          id: string
          is_active: boolean
          name: string
          quote: string
          rating: number
          role: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          city?: string | null
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          quote: string
          rating?: number
          role?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          city?: string | null
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          quote?: string
          rating?: number
          role?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          created_at: string
          currency: string
          default_address_id: string | null
          default_payment_method_id: string | null
          delivery_preferences: NonNullable<Json>
          font_size: string
          language: string
          reduced_motion: boolean
          theme: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          default_address_id?: string | null
          default_payment_method_id?: string | null
          delivery_preferences?: NonNullable<Json>
          font_size?: string
          language?: string
          reduced_motion?: boolean
          theme?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          currency?: string
          default_address_id?: string | null
          default_payment_method_id?: string | null
          delivery_preferences?: NonNullable<Json>
          font_size?: string
          language?: string
          reduced_motion?: boolean
          theme?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          invited_at: string | null
          role: Database["public"]["Enums"]["app_role"]
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          invited_at?: string | null
          role: Database["public"]["Enums"]["app_role"]
          status?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          invited_at?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          status?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_sessions: {
        Row: {
          created_at: string
          device_label: string | null
          id: string
          ip_hash: string | null
          last_seen_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_label?: string | null
          id?: string
          ip_hash?: string | null
          last_seen_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          device_label?: string | null
          id?: string
          ip_hash?: string | null
          last_seen_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      videos: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          display_order: number
          duration_seconds: number | null
          id: string
          is_featured: boolean
          is_published: boolean
          og_image_url: string | null
          provider: string
          published_at: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          tags: string[]
          thumbnail_url: string | null
          title: string
          updated_at: string
          upload_date: string | null
          video_id: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          display_order?: number
          duration_seconds?: number | null
          id?: string
          is_featured?: boolean
          is_published?: boolean
          og_image_url?: string | null
          provider?: string
          published_at?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          tags?: string[]
          thumbnail_url?: string | null
          title: string
          updated_at?: string
          upload_date?: string | null
          video_id: string
          video_url?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          display_order?: number
          duration_seconds?: number | null
          id?: string
          is_featured?: boolean
          is_published?: boolean
          og_image_url?: string | null
          provider?: string
          published_at?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          tags?: string[]
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          upload_date?: string | null
          video_id?: string
          video_url?: string | null
        }
        Relationships: []
      }
      web_vitals: {
        Row: {
          context: NonNullable<Json>
          created_at: string
          id: string
          metric: string
          navigation_type: string | null
          rating: string
          release: string | null
          route: string | null
          session_id: string | null
          user_agent: string | null
          user_id: string | null
          value: number
        }
        ComputedFields: never
        Insert: {
          context?: NonNullable<Json>
          created_at?: string
          id?: string
          metric: string
          navigation_type?: string | null
          rating?: string
          release?: string | null
          route?: string | null
          session_id?: string | null
          user_agent?: string | null
          user_id?: string | null
          value: number
        }
        Update: {
          context?: NonNullable<Json>
          created_at?: string
          id?: string
          metric?: string
          navigation_type?: string | null
          rating?: string
          release?: string | null
          route?: string | null
          session_id?: string | null
          user_agent?: string | null
          user_id?: string | null
          value?: number
        }
        Relationships: []
      }
      webhook_deliveries: {
        Row: {
          attempts: number
          created_at: string
          duplicate_of: string | null
          event_id: string | null
          event_type: string | null
          id: string
          order_id: string | null
          payload: NonNullable<Json>
          payment_id: string | null
          processed_at: string | null
          provider: string
          reason: string | null
          received_at: string
          signature_valid: boolean
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          duplicate_of?: string | null
          event_id?: string | null
          event_type?: string | null
          id?: string
          order_id?: string | null
          payload?: NonNullable<Json>
          payment_id?: string | null
          processed_at?: string | null
          provider?: string
          reason?: string | null
          received_at?: string
          signature_valid?: boolean
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          duplicate_of?: string | null
          event_id?: string | null
          event_type?: string | null
          id?: string
          order_id?: string | null
          payload?: NonNullable<Json>
          payment_id?: string | null
          processed_at?: string | null
          provider?: string
          reason?: string | null
          received_at?: string
          signature_valid?: boolean
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_deliveries_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "webhook_deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhook_deliveries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      wishlist_items: {
        Row: {
          created_at: string
          id: string
          product_slug: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_slug: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          product_slug?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cleanup_expired_roles: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      generate_invoice_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_order_rider_tracking: {
        Args: { _order_id: string }
        Returns: {
          is_online: boolean
          last_location: Json
          name: string
          phone: string
          rider_id: string
          status: string
          updated_at: string
        }[]
      }
      get_public_page_seo: {
        Args: Record<PropertyKey, never>
        Returns: {
          canonical_url: string
          description: string
          og_description: string
          og_image_url: string
          og_title: string
          path: string
          robots: string
          schema_json: Json
          title: string
          twitter_card: string
        }[]
      }
      get_rider_orders: {
        Args: { _delivered?: boolean }
        Returns: {
          address_snapshot: Json
          created_at: string
          driver_id: string
          id: string
          order_number: string
          otp_verified_at: string
          payment_status: string
          rider_commission: number
          rider_payment_status: string
          status: string
          total: number
          updated_at: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_payment_metric: {
        Args: { _delta?: number; _metric: string; _order_id?: string }
        Returns: undefined
      }
      mark_delivery_status: {
        Args: { _id: string; _status: string }
        Returns: undefined
      }
      mark_delivery_unread: { Args: { _id: string }; Returns: undefined }
      mask_account_number: { Args: { account_number: string }; Returns: string }
      publish_campaign: { Args: { _campaign_id: string }; Returns: number }
      recompute_order_totals: {
        Args: { _order_id: string }
        Returns: undefined
      }
      resend_delivery: { Args: { _id: string }; Returns: string }
      update_rider_location: {
        Args: { _lat: number; _lng: number }
        Returns: undefined
      }
      validate_coupon: {
        Args: {
          _code: string
          _eligible_subtotal?: number
          _subtotal: number
          _user_id?: string
        }
        Returns: Json
      }
      verify_delivery_otp: {
        Args: { _order_id: string; _otp: string }
        Returns: Json
      }
    }
    Enums: {
      app_role:
        | "customer"
        | "admin"
        | "super_admin"
        | "inventory_manager"
        | "order_manager"
        | "delivery_manager"
        | "customer_support"
        | "content_editor"
        | "marketing_manager"
        | "rider"
      campaign_status:
        | "draft"
        | "scheduled"
        | "sending"
        | "sent"
        | "paused"
        | "archived"
      newsletter_status: "pending" | "active" | "unsubscribed"
      notif_category:
        | "flash_sale"
        | "discount"
        | "coupon"
        | "new_product"
        | "limited_stock"
        | "back_in_stock"
        | "delivery_update"
        | "order_update"
        | "recipe"
        | "blog"
        | "video"
        | "festival_offer"
        | "seasonal"
        | "referral"
        | "membership"
        | "maintenance"
        | "emergency"
        | "announcement"
        | "custom"
      notif_priority: "low" | "normal" | "high" | "urgent"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "customer",
        "admin",
        "super_admin",
        "inventory_manager",
        "order_manager",
        "delivery_manager",
        "customer_support",
        "content_editor",
        "marketing_manager",
        "rider",
      ],
      campaign_status: [
        "draft",
        "scheduled",
        "sending",
        "sent",
        "paused",
        "archived",
      ],
      newsletter_status: ["pending", "active", "unsubscribed"],
      notif_category: [
        "flash_sale",
        "discount",
        "coupon",
        "new_product",
        "limited_stock",
        "back_in_stock",
        "delivery_update",
        "order_update",
        "recipe",
        "blog",
        "video",
        "festival_offer",
        "seasonal",
        "referral",
        "membership",
        "maintenance",
        "emergency",
        "announcement",
        "custom",
      ],
      notif_priority: ["low", "normal", "high", "urgent"],
    },
  },
} as const
