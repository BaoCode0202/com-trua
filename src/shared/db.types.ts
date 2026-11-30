export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      bank_transaction_suspects: {
        Row: {
          admin_note: string | null;
          created_at: string;
          raw: NonNullable<Json>;
          resolution: string | null;
          resolved_at: string | null;
          resolved_by: string | null;
          sepay_id: number;
          source: string;
          suspected_of: number | null;
        };
        ComputedFields: never;
        Insert: {
          admin_note?: string | null;
          created_at?: string;
          raw: NonNullable<Json>;
          resolution?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          sepay_id: number;
          source: string;
          suspected_of?: number | null;
        };
        Update: {
          admin_note?: string | null;
          created_at?: string;
          raw?: NonNullable<Json>;
          resolution?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          sepay_id?: number;
          source?: string;
          suspected_of?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'bank_transaction_suspects_resolved_by_fkey';
            columns: ['resolved_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bank_transaction_suspects_suspected_of_fkey';
            columns: ['suspected_of'];
            isOneToOne: false;
            referencedRelation: 'bank_transactions';
            referencedColumns: ['sepay_id'];
          },
        ];
      };
      bank_transactions: {
        Row: {
          admin_note: string | null;
          amount: number;
          code: string | null;
          content: string | null;
          created_at: string;
          match_status: string;
          order_id: string | null;
          raw: NonNullable<Json>;
          reference_code: string | null;
          sepay_id: number;
          transaction_date: string | null;
        };
        ComputedFields: never;
        Insert: {
          admin_note?: string | null;
          amount: number;
          code?: string | null;
          content?: string | null;
          created_at?: string;
          match_status: string;
          order_id?: string | null;
          raw: NonNullable<Json>;
          reference_code?: string | null;
          sepay_id: number;
          transaction_date?: string | null;
        };
        Update: {
          admin_note?: string | null;
          amount?: number;
          code?: string | null;
          content?: string | null;
          created_at?: string;
          match_status?: string;
          order_id?: string | null;
          raw?: NonNullable<Json>;
          reference_code?: string | null;
          sepay_id?: number;
          transaction_date?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'bank_transactions_order_id_fkey';
            columns: ['order_id'];
            isOneToOne: false;
            referencedRelation: 'orders';
            referencedColumns: ['id'];
          },
        ];
      };
      daily_menu_items: {
        Row: {
          added_by_swap: boolean;
          dish_id: number;
          id: number;
          is_available: boolean;
          menu_id: number;
          price: number;
          quota: number | null;
          sort: number;
          taken: number;
        };
        ComputedFields: never;
        Insert: {
          added_by_swap?: boolean;
          dish_id: number;
          id?: never;
          is_available?: boolean;
          menu_id: number;
          price: number;
          quota?: number | null;
          sort?: number;
          taken?: number;
        };
        Update: {
          added_by_swap?: boolean;
          dish_id?: number;
          id?: never;
          is_available?: boolean;
          menu_id?: number;
          price?: number;
          quota?: number | null;
          sort?: number;
          taken?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'daily_menu_items_dish_id_fkey';
            columns: ['dish_id'];
            isOneToOne: false;
            referencedRelation: 'dishes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'daily_menu_items_menu_id_fkey';
            columns: ['menu_id'];
            isOneToOne: false;
            referencedRelation: 'daily_menus';
            referencedColumns: ['id'];
          },
        ];
      };
      daily_menus: {
        Row: {
          closed_at: string | null;
          closes_at: string;
          closing_announced_at: string | null;
          created_at: string;
          delivered_at: string | null;
          id: number;
          menu_date: string;
          published_at: string | null;
          reminder_sent_at: string | null;
          status: Database['public']['Enums']['menu_status'];
        };
        ComputedFields: never;
        Insert: {
          closed_at?: string | null;
          closes_at: string;
          closing_announced_at?: string | null;
          created_at?: string;
          delivered_at?: string | null;
          id?: never;
          menu_date: string;
          published_at?: string | null;
          reminder_sent_at?: string | null;
          status?: Database['public']['Enums']['menu_status'];
        };
        Update: {
          closed_at?: string | null;
          closes_at?: string;
          closing_announced_at?: string | null;
          created_at?: string;
          delivered_at?: string | null;
          id?: never;
          menu_date?: string;
          published_at?: string | null;
          reminder_sent_at?: string | null;
          status?: Database['public']['Enums']['menu_status'];
        };
        Relationships: [];
      };
      dishes: {
        Row: {
          created_at: string;
          default_price: number;
          id: number;
          is_archived: boolean;
          name: string;
          tag: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          default_price: number;
          id?: never;
          is_archived?: boolean;
          name: string;
          tag?: string | null;
        };
        Update: {
          created_at?: string;
          default_price?: number;
          id?: never;
          is_archived?: boolean;
          name?: string;
          tag?: string | null;
        };
        Relationships: [];
      };
      order_items: {
        Row: {
          dish_name: string;
          id: number;
          menu_item_id: number;
          order_id: string;
          qty: number;
          swap_note: string | null;
          swapped_at: string | null;
          swapped_by: string | null;
          swapped_from: string | null;
          unit_price: number;
        };
        ComputedFields: never;
        Insert: {
          dish_name: string;
          id?: never;
          menu_item_id: number;
          order_id: string;
          qty: number;
          swap_note?: string | null;
          swapped_at?: string | null;
          swapped_by?: string | null;
          swapped_from?: string | null;
          unit_price: number;
        };
        Update: {
          dish_name?: string;
          id?: never;
          menu_item_id?: number;
          order_id?: string;
          qty?: number;
          swap_note?: string | null;
          swapped_at?: string | null;
          swapped_by?: string | null;
          swapped_from?: string | null;
          unit_price?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'order_items_menu_item_id_fkey';
            columns: ['menu_item_id'];
            isOneToOne: false;
            referencedRelation: 'daily_menu_items';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'order_items_order_id_fkey';
            columns: ['order_id'];
            isOneToOne: false;
            referencedRelation: 'orders';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'order_items_swapped_by_fkey';
            columns: ['swapped_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      orders: {
        Row: {
          cancel_note: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          code: string;
          created_at: string;
          id: string;
          idempotency_key: string;
          items_changed_at: string | null;
          menu_id: number;
          note: string | null;
          paid_amount: number;
          paid_at: string | null;
          payment_expires_at: string;
          service_fee: number;
          status: Database['public']['Enums']['order_status'];
          total: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          cancel_note?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          code: string;
          created_at?: string;
          id?: string;
          idempotency_key: string;
          items_changed_at?: string | null;
          menu_id: number;
          note?: string | null;
          paid_amount?: number;
          paid_at?: string | null;
          payment_expires_at: string;
          service_fee?: number;
          status?: Database['public']['Enums']['order_status'];
          total?: number;
          user_id: string;
        };
        Update: {
          cancel_note?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          code?: string;
          created_at?: string;
          id?: string;
          idempotency_key?: string;
          items_changed_at?: string | null;
          menu_id?: number;
          note?: string | null;
          paid_amount?: number;
          paid_at?: string | null;
          payment_expires_at?: string;
          service_fee?: number;
          status?: Database['public']['Enums']['order_status'];
          total?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'orders_menu_id_fkey';
            columns: ['menu_id'];
            isOneToOne: false;
            referencedRelation: 'daily_menus';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'orders_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          refund_account_name: string | null;
          refund_account_no: string | null;
          refund_bank_code: string | null;
          role: Database['public']['Enums']['user_role'];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          full_name: string;
          id: string;
          refund_account_name?: string | null;
          refund_account_no?: string | null;
          refund_bank_code?: string | null;
          role?: Database['public']['Enums']['user_role'];
        };
        Update: {
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          refund_account_name?: string | null;
          refund_account_no?: string | null;
          refund_bank_code?: string | null;
          role?: Database['public']['Enums']['user_role'];
        };
        Relationships: [];
      };
      refunds: {
        Row: {
          amount: number;
          bank_transaction_id: number | null;
          created_at: string;
          done_at: string | null;
          id: number;
          note: string | null;
          notified_at: string | null;
          order_id: string | null;
          reason: Database['public']['Enums']['refund_reason'];
          status: Database['public']['Enums']['refund_status'];
          to_account_name: string | null;
          to_account_no: string | null;
          to_bank_code: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          bank_transaction_id?: number | null;
          created_at?: string;
          done_at?: string | null;
          id?: never;
          note?: string | null;
          notified_at?: string | null;
          order_id?: string | null;
          reason: Database['public']['Enums']['refund_reason'];
          status?: Database['public']['Enums']['refund_status'];
          to_account_name?: string | null;
          to_account_no?: string | null;
          to_bank_code?: string | null;
          user_id?: string | null;
        };
        Update: {
          amount?: number;
          bank_transaction_id?: number | null;
          created_at?: string;
          done_at?: string | null;
          id?: never;
          note?: string | null;
          notified_at?: string | null;
          order_id?: string | null;
          reason?: Database['public']['Enums']['refund_reason'];
          status?: Database['public']['Enums']['refund_status'];
          to_account_name?: string | null;
          to_account_no?: string | null;
          to_bank_code?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'refunds_bank_transaction_id_fkey';
            columns: ['bank_transaction_id'];
            isOneToOne: false;
            referencedRelation: 'bank_transactions';
            referencedColumns: ['sepay_id'];
          },
          {
            foreignKeyName: 'refunds_order_id_fkey';
            columns: ['order_id'];
            isOneToOne: false;
            referencedRelation: 'orders';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'refunds_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      sepay_foreign_alerts: {
        Row: {
          created_at: string;
          sepay_id: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          sepay_id: number;
        };
        Update: {
          created_at?: string;
          sepay_id?: number;
        };
        Relationships: [];
      };
      settings: {
        Row: {
          bank_account_name: string;
          bank_account_no: string;
          bank_code: string;
          cutoff_time: string;
          delivery_place: string;
          delivery_time: string | null;
          id: boolean;
          is_open: boolean;
          max_orders_per_day: number;
          max_qty_per_order: number;
          payment_window: string;
          service_fee: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          bank_account_name?: string;
          bank_account_no?: string;
          bank_code?: string;
          cutoff_time?: string;
          delivery_place?: string;
          delivery_time?: string | null;
          id?: boolean;
          is_open?: boolean;
          max_orders_per_day?: number;
          max_qty_per_order?: number;
          payment_window?: string;
          service_fee?: number;
          updated_at?: string;
        };
        Update: {
          bank_account_name?: string;
          bank_account_no?: string;
          bank_code?: string;
          cutoff_time?: string;
          delivery_place?: string;
          delivery_time?: string | null;
          id?: boolean;
          is_open?: boolean;
          max_orders_per_day?: number;
          max_qty_per_order?: number;
          payment_window?: string;
          service_fee?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      settings_audit: {
        Row: {
          changed_at: string;
          changed_by: string | null;
          db_user: string;
          id: number;
          new_row: NonNullable<Json>;
          old_row: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          changed_at?: string;
          changed_by?: string | null;
          db_user?: string;
          id?: never;
          new_row: NonNullable<Json>;
          old_row: NonNullable<Json>;
        };
        Update: {
          changed_at?: string;
          changed_by?: string | null;
          db_user?: string;
          id?: never;
          new_row?: NonNullable<Json>;
          old_row?: NonNullable<Json>;
        };
        Relationships: [];
      };
      sheet_backups: {
        Row: {
          kind: string;
          last_date: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          kind: string;
          last_date: string;
          updated_at?: string;
        };
        Update: {
          kind?: string;
          last_date?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      menu_item_summary: {
        Row: {
          dish_name: string;
          menu_id: number;
          menu_item_id: number;
          qty: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: 'order_items_menu_item_id_fkey';
            columns: ['menu_item_id'];
            isOneToOne: false;
            referencedRelation: 'daily_menu_items';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'orders_menu_id_fkey';
            columns: ['menu_id'];
            isOneToOne: false;
            referencedRelation: 'daily_menus';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Functions: {
      accept_suspect_transaction: {
        Args: { p_admin_id: string; p_note: string; p_sepay_id: number };
        Returns: string;
      };
      admin_assign_transaction: {
        Args: { p_order_code: string; p_sepay_id: number };
        Returns: string;
      };
      admin_cancel_order: {
        Args: { p_note: string; p_order_id: string };
        Returns: {
          cancel_note: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          code: string;
          created_at: string;
          id: string;
          idempotency_key: string;
          items_changed_at: string | null;
          menu_id: number;
          note: string | null;
          paid_amount: number;
          paid_at: string | null;
          payment_expires_at: string;
          service_fee: number;
          status: Database['public']['Enums']['order_status'];
          total: number;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'orders';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_swap_order_item: {
        Args: {
          p_admin_id: string;
          p_note?: string;
          p_order_id: string;
          p_order_item_id: number;
          p_qty: number;
          p_to_dish_id?: number;
          p_to_menu_item_id?: number;
        };
        Returns: {
          cancel_note: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          code: string;
          created_at: string;
          id: string;
          idempotency_key: string;
          items_changed_at: string | null;
          menu_id: number;
          note: string | null;
          paid_amount: number;
          paid_at: string | null;
          payment_expires_at: string;
          service_fee: number;
          status: Database['public']['Enums']['order_status'];
          total: number;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'orders';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      apply_bank_transaction: { Args: { p: Json }; Returns: string };
      apply_payment: {
        Args: { p_amount: number; p_order_id: string; p_tx: number };
        Returns: string;
      };
      cancel_order: {
        Args: { p_order_id: string; p_user_id: string };
        Returns: {
          cancel_note: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          code: string;
          created_at: string;
          id: string;
          idempotency_key: string;
          items_changed_at: string | null;
          menu_id: number;
          note: string | null;
          paid_amount: number;
          paid_at: string | null;
          payment_expires_at: string;
          service_fee: number;
          status: Database['public']['Enums']['order_status'];
          total: number;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'orders';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      claim_closing_announcements: {
        Args: Record<PropertyKey, never>;
        Returns: {
          closed_at: string | null;
          closes_at: string;
          closing_announced_at: string | null;
          created_at: string;
          delivered_at: string | null;
          id: number;
          menu_date: string;
          published_at: string | null;
          reminder_sent_at: string | null;
          status: Database['public']['Enums']['menu_status'];
        }[];
        SetofOptions: {
          from: '*';
          to: 'daily_menus';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      claim_closing_reminders: {
        Args: Record<PropertyKey, never>;
        Returns: {
          closed_at: string | null;
          closes_at: string;
          closing_announced_at: string | null;
          created_at: string;
          delivered_at: string | null;
          id: number;
          menu_date: string;
          published_at: string | null;
          reminder_sent_at: string | null;
          status: Database['public']['Enums']['menu_status'];
        }[];
        SetofOptions: {
          from: '*';
          to: 'daily_menus';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      claim_foreign_account_alerts: { Args: { p_ids: number[] }; Returns: number[] };
      claim_new_refunds: {
        Args: { p_limit: number };
        Returns: {
          amount: number;
          customer_name: string;
          id: number;
          is_simulated: boolean;
          order_code: string;
          reason: Database['public']['Enums']['refund_reason'];
        }[];
      };
      close_due_menus: {
        Args: Record<PropertyKey, never>;
        Returns: {
          closed_at: string | null;
          closes_at: string;
          closing_announced_at: string | null;
          created_at: string;
          delivered_at: string | null;
          id: number;
          menu_date: string;
          published_at: string | null;
          reminder_sent_at: string | null;
          status: Database['public']['Enums']['menu_status'];
        }[];
        SetofOptions: {
          from: '*';
          to: 'daily_menus';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      close_menu_early: {
        Args: { p_menu_id: number };
        Returns: {
          closed_at: string | null;
          closes_at: string;
          closing_announced_at: string | null;
          created_at: string;
          delivered_at: string | null;
          id: number;
          menu_date: string;
          published_at: string | null;
          reminder_sent_at: string | null;
          status: Database['public']['Enums']['menu_status'];
        };
        SetofOptions: {
          from: '*';
          to: 'daily_menus';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      create_order: {
        Args: {
          p_idem: string;
          p_items: Json;
          p_menu_id: number;
          p_note: string;
          p_user_id: string;
        };
        Returns: {
          cancel_note: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          code: string;
          created_at: string;
          id: string;
          idempotency_key: string;
          items_changed_at: string | null;
          menu_id: number;
          note: string | null;
          paid_amount: number;
          paid_at: string | null;
          payment_expires_at: string;
          service_fee: number;
          status: Database['public']['Enums']['order_status'];
          total: number;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'orders';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      database_size_bytes: { Args: Record<PropertyKey, never>; Returns: number };
      dismiss_suspect_transaction: {
        Args: { p_admin_id: string; p_note: string; p_sepay_id: number };
        Returns: {
          admin_note: string | null;
          created_at: string;
          raw: NonNullable<Json>;
          resolution: string | null;
          resolved_at: string | null;
          resolved_by: string | null;
          sepay_id: number;
          source: string;
          suspected_of: number | null;
        };
        SetofOptions: {
          from: '*';
          to: 'bank_transaction_suspects';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      do_cancel: {
        Args: { p_by: string; p_note: string; p_order_id: string };
        Returns: {
          cancel_note: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          code: string;
          created_at: string;
          id: string;
          idempotency_key: string;
          items_changed_at: string | null;
          menu_id: number;
          note: string | null;
          paid_amount: number;
          paid_at: string | null;
          payment_expires_at: string;
          service_fee: number;
          status: Database['public']['Enums']['order_status'];
          total: number;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'orders';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      expire_order: { Args: { p_order_id: string }; Returns: undefined };
      expire_overdue_orders: { Args: Record<PropertyKey, never>; Returns: number };
      gen_order_code: { Args: Record<PropertyKey, never>; Returns: string };
      ignore_unmatched_transaction: {
        Args: { p_note: string; p_sepay_id: number };
        Returns: {
          admin_note: string | null;
          amount: number;
          code: string | null;
          content: string | null;
          created_at: string;
          match_status: string;
          order_id: string | null;
          raw: NonNullable<Json>;
          reference_code: string | null;
          sepay_id: number;
          transaction_date: string | null;
        };
        SetofOptions: {
          from: '*';
          to: 'bank_transactions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_company_session: { Args: Record<PropertyKey, never>; Returns: boolean };
      known_sepay_ids: { Args: { p_ids: number[] }; Returns: number[] };
      mark_menu_delivered: {
        Args: { p_menu_id: number };
        Returns: {
          closed_at: string | null;
          closes_at: string;
          closing_announced_at: string | null;
          created_at: string;
          delivered_at: string | null;
          id: number;
          menu_date: string;
          published_at: string | null;
          reminder_sent_at: string | null;
          status: Database['public']['Enums']['menu_status'];
        };
        SetofOptions: {
          from: '*';
          to: 'daily_menus';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      mark_refund_done: {
        Args: { p_refund_id: number };
        Returns: {
          amount: number;
          bank_transaction_id: number | null;
          created_at: string;
          done_at: string | null;
          id: number;
          note: string | null;
          notified_at: string | null;
          order_id: string | null;
          reason: Database['public']['Enums']['refund_reason'];
          status: Database['public']['Enums']['refund_status'];
          to_account_name: string | null;
          to_account_no: string | null;
          to_bank_code: string | null;
          user_id: string | null;
        };
        SetofOptions: {
          from: '*';
          to: 'refunds';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      mark_sheet_backup: { Args: { p_date: string; p_kind: string }; Returns: undefined };
      publish_menu: {
        Args: { p_menu_id: number };
        Returns: {
          closed_at: string | null;
          closes_at: string;
          closing_announced_at: string | null;
          created_at: string;
          delivered_at: string | null;
          id: number;
          menu_date: string;
          published_at: string | null;
          reminder_sent_at: string | null;
          status: Database['public']['Enums']['menu_status'];
        };
        SetofOptions: {
          from: '*';
          to: 'daily_menus';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      queue_refund: {
        Args: {
          p_amount: number;
          p_note?: string;
          p_order_id: string;
          p_reason: Database['public']['Enums']['refund_reason'];
          p_tx?: number;
          p_user_id: string;
        };
        Returns: undefined;
      };
      reconcile_bank_transaction: {
        Args: { p: Json };
        Returns: {
          order_code: string;
          result: string;
        }[];
      };
      record_bank_transaction: { Args: { p: Json }; Returns: string };
      refund_unmatched_transaction: {
        Args: {
          p_account_name: string;
          p_account_no: string;
          p_bank_code: string;
          p_note: string;
          p_sepay_id: number;
        };
        Returns: {
          amount: number;
          bank_transaction_id: number | null;
          created_at: string;
          done_at: string | null;
          id: number;
          note: string | null;
          notified_at: string | null;
          order_id: string | null;
          reason: Database['public']['Enums']['refund_reason'];
          status: Database['public']['Enums']['refund_status'];
          to_account_name: string | null;
          to_account_no: string | null;
          to_bank_code: string | null;
          user_id: string | null;
        };
        SetofOptions: {
          from: '*';
          to: 'refunds';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      refundable_on_cancel: {
        Args: {
          p_keep_fee: boolean;
          p_order: Omit<
            Database['public']['Tables']['orders']['Row'],
            Database['public']['Tables']['orders']['ComputedFields']
          >;
        };
        Returns: number;
      };
      release_cron_claims: { Args: { p_ids: number[]; p_kind: string }; Returns: undefined };
      release_quota: { Args: { p_order_id: string }; Returns: undefined };
      sheet_order_rows: {
        Args: { p_date: string };
        Returns: {
          cancel_note: string;
          cancelled_by: string;
          created_at: string;
          customer_email: string;
          customer_name: string;
          dish_name: string;
          is_simulated: boolean;
          menu_date: string;
          note: string;
          order_code: string;
          order_total: number;
          paid_amount: number;
          paid_at: string;
          qty: number;
          service_fee: number;
          status: string;
          swapped_from: string;
          unit_price: number;
        }[];
      };
      sheet_refund_rows: {
        Args: { p_date: string };
        Returns: {
          account_name: string;
          account_no_last4: string;
          amount: number;
          bank_code: string;
          created_at: string;
          customer_name: string;
          done_at: string;
          note: string;
          order_code: string;
          reason: string;
        }[];
      };
      sheet_transaction_rows: {
        Args: { p_date: string };
        Returns: {
          admin_note: string;
          amount: number;
          content: string;
          is_simulated: boolean;
          match_status: string;
          order_code: string;
          reference_code: string;
          sepay_id: number;
          transaction_at: string;
        }[];
      };
    };
    Enums: {
      menu_status: 'draft' | 'published' | 'closed';
      order_status: 'pending_payment' | 'paid' | 'expired' | 'cancelled';
      refund_reason:
        | 'user_cancel'
        | 'admin_cancel'
        | 'late_payment'
        | 'duplicate_payment'
        | 'overpaid'
        | 'underpaid_expired'
        | 'manual';
      refund_status: 'pending' | 'done';
      user_role: 'user' | 'admin';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      menu_status: ['draft', 'published', 'closed'],
      order_status: ['pending_payment', 'paid', 'expired', 'cancelled'],
      refund_reason: [
        'user_cancel',
        'admin_cancel',
        'late_payment',
        'duplicate_payment',
        'overpaid',
        'underpaid_expired',
        'manual',
      ],
      refund_status: ['pending', 'done'],
      user_role: ['user', 'admin'],
    },
  },
} as const;
