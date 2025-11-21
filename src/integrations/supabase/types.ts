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
    PostgrestVersion: "12.2.12 (cd3cf9e)"
  }
  public: {
    Tables: {
      addons: {
        Row: {
          canteen_id: string
          created_at: string
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          price: number
          updated_at: string
        }
        Insert: {
          canteen_id: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          price: number
          updated_at?: string
        }
        Update: {
          canteen_id?: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          price?: number
          updated_at?: string
        }
        Relationships: []
      }
      allergens: {
        Row: {
          color: string | null
          created_at: string
          description: string | null
          icon: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      bookings: {
        Row: {
          additional_members: Json | null
          booking_date: string
          canteen_id: string
          created_at: string
          duration_minutes: number
          id: string
          party_size: number
          special_requests: string | null
          status: string
          table_id: string
          time_slot: string
          updated_at: string
          user_id: string
        }
        Insert: {
          additional_members?: Json | null
          booking_date: string
          canteen_id: string
          created_at?: string
          duration_minutes?: number
          id?: string
          party_size: number
          special_requests?: string | null
          status?: string
          table_id: string
          time_slot: string
          updated_at?: string
          user_id: string
        }
        Update: {
          additional_members?: Json | null
          booking_date?: string
          canteen_id?: string
          created_at?: string
          duration_minutes?: number
          id?: string
          party_size?: number
          special_requests?: string | null
          status?: string
          table_id?: string
          time_slot?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_canteen_id_fkey"
            columns: ["canteen_id"]
            isOneToOne: false
            referencedRelation: "canteens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "canteen_tables"
            referencedColumns: ["id"]
          },
        ]
      }
      canteen_settings: {
        Row: {
          canteen_id: string
          dynamic_vote_threshold: number | null
          min_votes_to_prepare: number | null
          order_service_fee: number
          order_site_fee: number
          updated_at: string
          vote_threshold: number
          voting_message: string | null
        }
        Insert: {
          canteen_id: string
          dynamic_vote_threshold?: number | null
          min_votes_to_prepare?: number | null
          order_service_fee?: number
          order_site_fee?: number
          updated_at?: string
          vote_threshold?: number
          voting_message?: string | null
        }
        Update: {
          canteen_id?: string
          dynamic_vote_threshold?: number | null
          min_votes_to_prepare?: number | null
          order_service_fee?: number
          order_site_fee?: number
          updated_at?: string
          vote_threshold?: number
          voting_message?: string | null
        }
        Relationships: []
      }
      canteen_tables: {
        Row: {
          canteen_id: string
          capacity: number
          created_at: string
          id: string
          is_available: boolean | null
          location_detail: string | null
          table_number: string
        }
        Insert: {
          canteen_id: string
          capacity: number
          created_at?: string
          id?: string
          is_available?: boolean | null
          location_detail?: string | null
          table_number: string
        }
        Update: {
          canteen_id?: string
          capacity?: number
          created_at?: string
          id?: string
          is_available?: boolean | null
          location_detail?: string | null
          table_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "canteen_tables_canteen_id_fkey"
            columns: ["canteen_id"]
            isOneToOne: false
            referencedRelation: "canteens"
            referencedColumns: ["id"]
          },
        ]
      }
      canteens: {
        Row: {
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_active: boolean | null
          location: string
          name: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          location: string
          name: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          location?: string
          name?: string
        }
        Relationships: []
      }
      cart_addons: {
        Row: {
          addon_id: string
          cart_id: string
          created_at: string
          id: string
          quantity: number
          updated_at: string
        }
        Insert: {
          addon_id: string
          cart_id: string
          created_at?: string
          id?: string
          quantity?: number
          updated_at?: string
        }
        Update: {
          addon_id?: string
          cart_id?: string
          created_at?: string
          id?: string
          quantity?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_addons_cart_id_fkey"
            columns: ["cart_id"]
            isOneToOne: false
            referencedRelation: "carts"
            referencedColumns: ["id"]
          },
        ]
      }
      cart_items: {
        Row: {
          cart_id: string
          created_at: string
          id: string
          menu_item_id: string
          quantity: number
          updated_at: string
        }
        Insert: {
          cart_id: string
          created_at?: string
          id?: string
          menu_item_id: string
          quantity?: number
          updated_at?: string
        }
        Update: {
          cart_id?: string
          created_at?: string
          id?: string
          menu_item_id?: string
          quantity?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_cart_id_fkey"
            columns: ["cart_id"]
            isOneToOne: false
            referencedRelation: "carts"
            referencedColumns: ["id"]
          },
        ]
      }
      carts: {
        Row: {
          canteen_id: string
          coupon_code: string | null
          created_at: string
          discount_amount: number
          id: string
          special_requests: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          canteen_id: string
          coupon_code?: string | null
          created_at?: string
          discount_amount?: number
          id?: string
          special_requests?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          canteen_id?: string
          coupon_code?: string | null
          created_at?: string
          discount_amount?: number
          id?: string
          special_requests?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      coupons: {
        Row: {
          amount: number
          canteen_id: string | null
          code: string
          created_at: string
          discount_type: Database["public"]["Enums"]["discount_type"]
          id: string
          is_active: boolean
          min_order_value: number
          valid_from: string | null
          valid_to: string | null
        }
        Insert: {
          amount: number
          canteen_id?: string | null
          code: string
          created_at?: string
          discount_type?: Database["public"]["Enums"]["discount_type"]
          id?: string
          is_active?: boolean
          min_order_value?: number
          valid_from?: string | null
          valid_to?: string | null
        }
        Update: {
          amount?: number
          canteen_id?: string | null
          code?: string
          created_at?: string
          discount_type?: Database["public"]["Enums"]["discount_type"]
          id?: string
          is_active?: boolean
          min_order_value?: number
          valid_from?: string | null
          valid_to?: string | null
        }
        Relationships: []
      }
      feedbacks: {
        Row: {
          created_at: string
          id: string
          message: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          user_id?: string
        }
        Relationships: []
      }
      food_categories: {
        Row: {
          color: string | null
          created_at: string
          description: string | null
          icon: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      menu_items: {
        Row: {
          allergen_ids: string[] | null
          allergen_info: string | null
          canteen_id: string
          category_id: string | null
          category_ids: string[] | null
          created_at: string
          id: string
          image_url: string | null
          ingredients: string[]
          is_available: boolean
          is_veg: boolean
          name: string
          price: number
          updated_at: string
        }
        Insert: {
          allergen_ids?: string[] | null
          allergen_info?: string | null
          canteen_id: string
          category_id?: string | null
          category_ids?: string[] | null
          created_at?: string
          id?: string
          image_url?: string | null
          ingredients?: string[]
          is_available?: boolean
          is_veg?: boolean
          name: string
          price: number
          updated_at?: string
        }
        Update: {
          allergen_ids?: string[] | null
          allergen_info?: string | null
          canteen_id?: string
          category_id?: string | null
          category_ids?: string[] | null
          created_at?: string
          id?: string
          image_url?: string | null
          ingredients?: string[]
          is_available?: boolean
          is_veg?: boolean
          name?: string
          price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "food_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      order_addons: {
        Row: {
          addon_id: string
          id: string
          order_id: string
          quantity: number
          total_price: number
          unit_price: number
        }
        Insert: {
          addon_id: string
          id?: string
          order_id: string
          quantity?: number
          total_price: number
          unit_price: number
        }
        Update: {
          addon_id?: string
          id?: string
          order_id?: string
          quantity?: number
          total_price?: number
          unit_price?: number
        }
        Relationships: []
      }
      order_items: {
        Row: {
          id: string
          menu_item_id: string
          order_id: string
          quantity: number
          total_price: number
          unit_price: number
        }
        Insert: {
          id?: string
          menu_item_id: string
          order_id: string
          quantity: number
          total_price: number
          unit_price: number
        }
        Update: {
          id?: string
          menu_item_id?: string
          order_id?: string
          quantity?: number
          total_price?: number
          unit_price?: number
        }
        Relationships: []
      }
      order_tokens: {
        Row: {
          canteen_id: string
          next_token: number
          token_date: string
        }
        Insert: {
          canteen_id: string
          next_token?: number
          token_date: string
        }
        Update: {
          canteen_id?: string
          next_token?: number
          token_date?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          addon_subtotal: number
          cancel_until: string
          canteen_id: string
          created_at: string
          discount_amount: number
          id: string
          items_subtotal: number
          payment_method: string | null
          payment_reference: string | null
          prepare_started_at: string | null
          prepare_time_minutes: number | null
          ready_at: string | null
          service_fee: number
          site_fee: number
          special_requests: string | null
          status: string
          token_number: number | null
          total_amount: number
          updated_at: string
          user_id: string
        }
        Insert: {
          addon_subtotal?: number
          cancel_until?: string
          canteen_id: string
          created_at?: string
          discount_amount?: number
          id?: string
          items_subtotal?: number
          payment_method?: string | null
          payment_reference?: string | null
          prepare_started_at?: string | null
          prepare_time_minutes?: number | null
          ready_at?: string | null
          service_fee?: number
          site_fee?: number
          special_requests?: string | null
          status?: string
          token_number?: number | null
          total_amount: number
          updated_at?: string
          user_id: string
        }
        Update: {
          addon_subtotal?: number
          cancel_until?: string
          canteen_id?: string
          created_at?: string
          discount_amount?: number
          id?: string
          items_subtotal?: number
          payment_method?: string | null
          payment_reference?: string | null
          prepare_started_at?: string | null
          prepare_time_minutes?: number | null
          ready_at?: string | null
          service_fee?: number
          site_fee?: number
          special_requests?: string | null
          status?: string
          token_number?: number | null
          total_amount?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_dues: {
        Row: {
          canteen_id: string
          id: string
          last_updated: string
          total_due: number
          total_paid: number
          user_id: string
        }
        Insert: {
          canteen_id: string
          id?: string
          last_updated?: string
          total_due?: number
          total_paid?: number
          user_id: string
        }
        Update: {
          canteen_id?: string
          id?: string
          last_updated?: string
          total_due?: number
          total_paid?: number
          user_id?: string
        }
        Relationships: []
      }
      penalty_transactions: {
        Row: {
          amount: number
          canteen_id: string
          created_at: string
          description: string | null
          id: string
          penalty_id: string | null
          transaction_type: string
          user_id: string
        }
        Insert: {
          amount: number
          canteen_id: string
          created_at?: string
          description?: string | null
          id?: string
          penalty_id?: string | null
          transaction_type: string
          user_id: string
        }
        Update: {
          amount?: number
          canteen_id?: string
          created_at?: string
          description?: string | null
          id?: string
          penalty_id?: string | null
          transaction_type?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          canteen_id: string | null
          college_email: string
          created_at: string
          full_name: string
          id: string
          updated_at: string
          user_id: string
          user_type: string
          usn: string
        }
        Insert: {
          avatar_url?: string | null
          canteen_id?: string | null
          college_email: string
          created_at?: string
          full_name: string
          id?: string
          updated_at?: string
          user_id: string
          user_type: string
          usn?: string
        }
        Update: {
          avatar_url?: string | null
          canteen_id?: string | null
          college_email?: string
          created_at?: string
          full_name?: string
          id?: string
          updated_at?: string
          user_id?: string
          user_type?: string
          usn?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_canteen_id_fkey"
            columns: ["canteen_id"]
            isOneToOne: false
            referencedRelation: "canteens"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_profiles: {
        Row: {
          canteen_id: string
          created_at: string
          email: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          canteen_id: string
          created_at?: string
          email: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          canteen_id?: string
          created_at?: string
          email?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      vote_penalties: {
        Row: {
          canteen_id: string
          created_at: string
          id: string
          item_price: number
          penalty_amount: number
          status: string
          updated_at: string
          user_id: string
          vote_day: string
          voting_item_id: string
        }
        Insert: {
          canteen_id: string
          created_at?: string
          id?: string
          item_price?: number
          penalty_amount?: number
          status?: string
          updated_at?: string
          user_id: string
          vote_day?: string
          voting_item_id: string
        }
        Update: {
          canteen_id?: string
          created_at?: string
          id?: string
          item_price?: number
          penalty_amount?: number
          status?: string
          updated_at?: string
          user_id?: string
          vote_day?: string
          voting_item_id?: string
        }
        Relationships: []
      }
      vote_tracking: {
        Row: {
          canteen_id: string
          created_at: string
          id: string
          is_locked: boolean
          locked_at: string | null
          user_id: string
          user_name: string
          usn: string
          vote_day: string
          voting_item_id: string
        }
        Insert: {
          canteen_id: string
          created_at?: string
          id?: string
          is_locked?: boolean
          locked_at?: string | null
          user_id: string
          user_name: string
          usn: string
          vote_day?: string
          voting_item_id: string
        }
        Update: {
          canteen_id?: string
          created_at?: string
          id?: string
          is_locked?: boolean
          locked_at?: string | null
          user_id?: string
          user_name?: string
          usn?: string
          vote_day?: string
          voting_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vote_tracking_canteen_id_fkey"
            columns: ["canteen_id"]
            isOneToOne: false
            referencedRelation: "canteens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vote_tracking_voting_item_id_fkey"
            columns: ["voting_item_id"]
            isOneToOne: false
            referencedRelation: "voting_items"
            referencedColumns: ["id"]
          },
        ]
      }
      voter_attendance: {
        Row: {
          canteen_id: string
          created_at: string
          id: string
          marked_at: string | null
          marked_by: string | null
          status: string
          user_id: string
          vote_day: string
          voting_item_id: string
        }
        Insert: {
          canteen_id: string
          created_at?: string
          id?: string
          marked_at?: string | null
          marked_by?: string | null
          status?: string
          user_id: string
          vote_day?: string
          voting_item_id: string
        }
        Update: {
          canteen_id?: string
          created_at?: string
          id?: string
          marked_at?: string | null
          marked_by?: string | null
          status?: string
          user_id?: string
          vote_day?: string
          voting_item_id?: string
        }
        Relationships: []
      }
      votes: {
        Row: {
          canteen_id: string
          created_at: string
          id: string
          user_id: string
          vote_day: string
          voting_item_id: string
        }
        Insert: {
          canteen_id: string
          created_at?: string
          id?: string
          user_id: string
          vote_day?: string
          voting_item_id: string
        }
        Update: {
          canteen_id?: string
          created_at?: string
          id?: string
          user_id?: string
          vote_day?: string
          voting_item_id?: string
        }
        Relationships: []
      }
      voting_items: {
        Row: {
          canteen_id: string
          created_at: string
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          price: number | null
          updated_at: string
        }
        Insert: {
          canteen_id: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          price?: number | null
          updated_at?: string
        }
        Update: {
          canteen_id?: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          price?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      voting_sessions: {
        Row: {
          auto_conclude: boolean | null
          canteen_id: string
          concluded_at: string | null
          created_at: string
          id: string
          result_message: string | null
          session_date: string
          status: string
          updated_at: string
          vote_threshold: number
        }
        Insert: {
          auto_conclude?: boolean | null
          canteen_id: string
          concluded_at?: string | null
          created_at?: string
          id?: string
          result_message?: string | null
          session_date?: string
          status?: string
          updated_at?: string
          vote_threshold?: number
        }
        Update: {
          auto_conclude?: boolean | null
          canteen_id?: string
          concluded_at?: string | null
          created_at?: string
          id?: string
          result_message?: string | null
          session_date?: string
          status?: string
          updated_at?: string
          vote_threshold?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_auto_conclude_voting: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      check_staff_limit: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      check_threshold_notifications: {
        Args: { p_canteen_id: string }
        Returns: Json
      }
      check_usn_booking_conflict: {
        Args:
          | {
              check_canteen_id: string
              check_date: string
              check_time: string
              check_usn: string
            }
          | { check_date: string; check_time: string; check_usn: string }
        Returns: boolean
      }
      cleanup_old_bookings: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      conclude_daily_voting: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      create_booking_atomic: {
        Args: {
          p_additional_members?: string
          p_booking_date: string
          p_canteen_id: string
          p_exclude_self?: boolean
          p_party_size: number
          p_table_id: string
          p_time_slot: string
          p_user_id: string
        }
        Returns: Json
      }
      create_order_from_cart: {
        Args: { p_canteen_id: string }
        Returns: Json
      }
      generate_penalty_for_unserved: {
        Args: { p_attendance_id: string; p_item_price: number }
        Returns: Json
      }
      get_canteen_slot_totals: {
        Args: { p_booking_date: string; p_canteen_id: string }
        Returns: {
          capacity: number
          table_id: string
          time_slot: string
          total_booked: number
        }[]
      }
      get_cart_details: {
        Args: { p_canteen_id: string }
        Returns: Json
      }
      get_eligible_voting_items: {
        Args: { p_canteen_id: string; p_session_date?: string }
        Returns: {
          item_name: string
          price: number
          threshold_met: boolean
          vote_count: number
          voting_item_id: string
        }[]
      }
      get_menu_items_with_details: {
        Args: { p_canteen_id: string }
        Returns: {
          allergen_details: Json
          allergen_ids: string[]
          allergen_info: string
          category_color: string
          category_icon: string
          category_id: string
          category_ids: string[]
          category_name: string
          id: string
          image_url: string
          ingredients: string[]
          is_available: boolean
          is_veg: boolean
          name: string
          price: number
        }[]
      }
      get_table_slot_totals: {
        Args: { p_booking_date: string; p_table_id: string }
        Returns: {
          time_slot: string
          total_booked: number
        }[]
      }
      get_user_payment_dues: {
        Args: { p_user_id?: string }
        Returns: Json
      }
      get_vote_counts: {
        Args: { p_canteen_id: string; p_vote_day: string }
        Returns: {
          item_name: string
          vote_count: number
          voting_item_id: string
        }[]
      }
      get_voting_results: {
        Args: { p_canteen_id: string; p_session_date: string }
        Returns: {
          item_name: string
          vote_count: number
          vote_threshold: number
          will_be_prepared: boolean
        }[]
      }
      is_staff_for_canteen: {
        Args: { _canteen_id: string; _user_id: string }
        Returns: boolean
      }
      is_staff_for_canteen_v2: {
        Args: { _canteen_id: string; _user_id: string }
        Returns: boolean
      }
      mark_order_ready: {
        Args: { p_order_id: string }
        Returns: Json
      }
      mark_voter_served: {
        Args: { p_attendance_id: string }
        Returns: Json
      }
      migrate_voters_to_attendance: {
        Args: { p_canteen_id: string; p_session_date?: string }
        Returns: Json
      }
      reset_daily_voting_session: {
        Args: { p_canteen_id: string }
        Returns: Json
      }
      set_cart_coupon: {
        Args: {
          p_addons_total: number
          p_canteen_id: string
          p_coupon_code: string
          p_items_total: number
          p_service_fee: number
          p_site_fee: number
        }
        Returns: Json
      }
      staff_exists: {
        Args: { p_canteen_id: string; p_email: string }
        Returns: boolean
      }
      staff_exists_in_staff_profiles: {
        Args: { p_canteen_id: string; p_email: string }
        Returns: boolean
      }
      staff_onboard: {
        Args: { p_canteen_id: string; p_code: string }
        Returns: Json
      }
      staff_register: {
        Args: { p_canteen_id: string }
        Returns: Json
      }
      start_order_preparation: {
        Args: { p_order_id: string; p_prepare_minutes: number }
        Returns: Json
      }
      update_booking_statuses: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      update_staff_code: {
        Args: { p_canteen_id: string; p_new_code: string }
        Returns: Json
      }
      update_vote_threshold: {
        Args: { p_canteen_id: string; p_new_threshold: number }
        Returns: Json
      }
      upsert_cart_addon: {
        Args: { p_addon_id: string; p_canteen_id: string; p_quantity: number }
        Returns: Json
      }
      upsert_cart_item: {
        Args: {
          p_canteen_id: string
          p_menu_item_id: string
          p_quantity: number
        }
        Returns: Json
      }
      verify_staff_code: {
        Args: { p_canteen_id: string; p_code: string }
        Returns: Json
      }
    }
    Enums: {
      discount_type: "fixed" | "percent"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      discount_type: ["fixed", "percent"],
    },
  },
} as const
