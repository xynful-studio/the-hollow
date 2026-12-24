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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      affinity_levels: {
        Row: {
          card_id: string
          id: string
          level: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          id?: string
          level: number
          user_id: string
        }
        Update: {
          card_id?: string
          id?: string
          level?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "affinity_levels_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "hollow_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_claims: {
        Row: {
          claimed_on: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_on: string
          id?: string
          user_id: string
        }
        Update: {
          claimed_on?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      descents: {
        Row: {
          card_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          card_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "descents_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "hollow_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      game_results: {
        Row: {
          created_at: string
          duration_seconds: number | null
          flagged: boolean
          glimmer_awarded: number
          id: string
          oil_seconds: number
          user_id: string
          won: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          flagged?: boolean
          glimmer_awarded?: number
          id?: string
          oil_seconds?: number
          user_id: string
          won?: boolean | null
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          flagged?: boolean
          glimmer_awarded?: number
          id?: string
          oil_seconds?: number
          user_id?: string
          won?: boolean | null
        }
        Relationships: []
      }
      hollow_cards: {
        Row: {
          active: boolean
          art_url: string | null
          boon_key: string
          glimmer_price: number | null
          id: string
          kind: string
          name: string
          rarity: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          art_url?: string | null
          boon_key: string
          glimmer_price?: number | null
          id?: string
          kind: string
          name: string
          rarity: string
        }
        Update: {
          active?: boolean
          art_url?: string | null
          boon_key?: string
          glimmer_price?: number | null
          id?: string
          kind?: string
          name?: string
          rarity?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar: string
          created_at: string
          display_name: string
          glimmer: number
          id: string
          last_energy_at: string
          pulls_since_rare: number
        }
        ComputedFields: never
        Insert: {
          avatar: string
          created_at?: string
          display_name: string
          glimmer?: number
          id: string
          last_energy_at?: string
          pulls_since_rare?: number
        }
        Update: {
          avatar?: string
          created_at?: string
          display_name?: string
          glimmer?: number
          id?: string
          last_energy_at?: string
          pulls_since_rare?: number
        }
        Relationships: []
      }
      user_cards: {
        Row: {
          card_id: string
          copies: number
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          copies?: number
          id?: string
          user_id: string
        }
        Update: {
          card_id?: string
          copies?: number
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_cards_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "hollow_cards"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      boon_level: {
        Args: { p_boon_key: string; p_user_id: string }
        Returns: number
      }
      buy_item: {
        Args: { p_boon_key: string; p_user_id: string }
        Returns: {
          card_id: string
          copies: number
          glimmer: number
          name: string
        }[]
      }
      claim_daily: {
        Args: { p_user_id: string }
        Returns: {
          claimed: boolean
          glimmer: number
        }[]
      }
      current_lanterns: { Args: { p_last_energy_at: string }; Returns: number }
      finish_game: {
        Args: { p_game_id: string; p_user_id: string; p_won: boolean }
        Returns: {
          flagged: boolean
          glimmer: number
          glimmer_awarded: number
        }[]
      }
      level_affinity: {
        Args: { p_card_id: string; p_user_id: string }
        Returns: number
      }
      open_descent: {
        Args: { p_user_id: string }
        Returns: {
          card_id: string
          glimmer: number
          pulls_since_rare: number
        }[]
      }
      seconds_to_next_lantern: {
        Args: { p_last_energy_at: string }
        Returns: number
      }
      start_game: { Args: { p_user_id: string }; Returns: string }
      use_item: {
        Args: { p_card_id: string; p_game_id: string; p_user_id: string }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
