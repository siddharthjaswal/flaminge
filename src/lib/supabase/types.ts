export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: { Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json }; Returns: Json };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      body_photos: {
        Row: {
          consented_at: string;
          id: string;
          image_path: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          consented_at?: string;
          id?: string;
          image_path: string;
          user_id?: string;
        };
        Update: {
          consented_at?: string;
          id?: string;
          image_path?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      garments: {
        Row: {
          category: Database["public"]["Enums"]["garment_category"];
          created_at: string;
          id: string;
          image_path: string;
          name: string;
          source_url: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category: Database["public"]["Enums"]["garment_category"];
          created_at?: string;
          id?: string;
          image_path: string;
          name: string;
          source_url?: string | null;
          user_id?: string;
        };
        Update: {
          category?: Database["public"]["Enums"]["garment_category"];
          created_at?: string;
          id?: string;
          image_path?: string;
          name?: string;
          source_url?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      render_garments: {
        Row: {
          garment_id: string;
          render_id: string;
        };
        ComputedFields: never;
        Insert: {
          garment_id: string;
          render_id: string;
        };
        Update: {
          garment_id?: string;
          render_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "render_garments_garment_id_fkey";
            columns: ["garment_id"];
            isOneToOne: false;
            referencedRelation: "garments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "render_garments_render_id_fkey";
            columns: ["render_id"];
            isOneToOne: false;
            referencedRelation: "renders";
            referencedColumns: ["id"];
          },
        ];
      };
      renders: {
        Row: {
          attempts: number;
          cache_key: string;
          created_at: string;
          error: string | null;
          id: string;
          image_path: string | null;
          provider: string;
          started_at: string;
          status: Database["public"]["Enums"]["render_status"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          cache_key: string;
          created_at?: string;
          error?: string | null;
          id?: string;
          image_path?: string | null;
          provider: string;
          started_at?: string;
          status?: Database["public"]["Enums"]["render_status"];
          user_id: string;
        };
        Update: {
          attempts?: number;
          cache_key?: string;
          created_at?: string;
          error?: string | null;
          id?: string;
          image_path?: string | null;
          provider?: string;
          started_at?: string;
          status?: Database["public"]["Enums"]["render_status"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      garment_category: "top" | "bottom" | "one_piece" | "outerwear" | "shoes";
      render_status: "queued" | "running" | "done" | "failed";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      garment_category: ["top", "bottom", "one_piece", "outerwear", "shoes"],
      render_status: ["queued", "running", "done", "failed"],
    },
  },
} as const;
