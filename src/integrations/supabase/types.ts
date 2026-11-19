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
      academic_terms: {
        Row: {
          academic_year: string
          created_at: string
          id: string
          is_active: boolean
          term_name: string
          user_id: string
        }
        Insert: {
          academic_year: string
          created_at?: string
          id?: string
          is_active?: boolean
          term_name: string
          user_id: string
        }
        Update: {
          academic_year?: string
          created_at?: string
          id?: string
          is_active?: boolean
          term_name?: string
          user_id?: string
        }
        Relationships: []
      }
      calculated_results: {
        Row: {
          best_classtest_entry_id: string | null
          best_classwork_entry_id: string | null
          best_homework_entry_id: string | null
          ca_converted: number
          ca_total: number
          calculated_at: string
          classtest_converted: number
          classwork_converted: number
          exam_converted: number | null
          final_grade: number | null
          homework_converted: number
          id: string
          is_outdated: boolean
          student_id: string
          subject_id: string | null
        }
        Insert: {
          best_classtest_entry_id?: string | null
          best_classwork_entry_id?: string | null
          best_homework_entry_id?: string | null
          ca_converted?: number
          ca_total?: number
          calculated_at?: string
          classtest_converted?: number
          classwork_converted?: number
          exam_converted?: number | null
          final_grade?: number | null
          homework_converted?: number
          id?: string
          is_outdated?: boolean
          student_id: string
          subject_id?: string | null
        }
        Update: {
          best_classtest_entry_id?: string | null
          best_classwork_entry_id?: string | null
          best_homework_entry_id?: string | null
          ca_converted?: number
          ca_total?: number
          calculated_at?: string
          classtest_converted?: number
          classwork_converted?: number
          exam_converted?: number | null
          final_grade?: number | null
          homework_converted?: number
          id?: string
          is_outdated?: boolean
          student_id?: string
          subject_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calculated_results_best_classtest_entry_id_fkey"
            columns: ["best_classtest_entry_id"]
            isOneToOne: false
            referencedRelation: "score_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calculated_results_best_classwork_entry_id_fkey"
            columns: ["best_classwork_entry_id"]
            isOneToOne: false
            referencedRelation: "score_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calculated_results_best_homework_entry_id_fkey"
            columns: ["best_homework_entry_id"]
            isOneToOne: false
            referencedRelation: "score_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calculated_results_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calculated_results_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "class_subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      class_subjects: {
        Row: {
          class_id: string
          created_at: string
          id: string
          subject_name: string
          updated_at: string
        }
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          subject_name: string
          updated_at?: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          subject_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_subjects_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          created_at: string
          id: string
          is_archived: boolean
          name: string
          term_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_archived?: boolean
          name: string
          term_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_archived?: boolean
          name?: string
          term_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "classes_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "academic_terms"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_scores: {
        Row: {
          created_at: string
          id: string
          score: number
          student_id: string
          subject_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          score: number
          student_id: string
          subject_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          score?: number
          student_id?: string
          subject_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_scores_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_scores_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "class_subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      midterm_scores: {
        Row: {
          created_at: string
          id: string
          section_a: number
          section_b: number
          student_id: string
          subject_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          section_a?: number
          section_b?: number
          student_id: string
          subject_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          section_a?: number
          section_b?: number
          student_id?: string
          subject_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "midterm_scores_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "midterm_scores_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "class_subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_completed: {
        Row: {
          completed_at: string
          id: string
          user_id: string
        }
        Insert: {
          completed_at?: string
          id?: string
          user_id: string
        }
        Update: {
          completed_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          subject_name: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          full_name: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          subject_name?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          subject_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      score_entries: {
        Row: {
          category: Database["public"]["Enums"]["score_category"]
          created_at: string
          id: string
          score: number
          student_id: string
          subject_id: string | null
          test_number: number | null
          total_possible: number
        }
        Insert: {
          category: Database["public"]["Enums"]["score_category"]
          created_at?: string
          id?: string
          score: number
          student_id: string
          subject_id?: string | null
          test_number?: number | null
          total_possible: number
        }
        Update: {
          category?: Database["public"]["Enums"]["score_category"]
          created_at?: string
          id?: string
          score?: number
          student_id?: string
          subject_id?: string | null
          test_number?: number | null
          total_possible?: number
        }
        Relationships: [
          {
            foreignKeyName: "score_entries_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_entries_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "class_subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      score_history: {
        Row: {
          category: Database["public"]["Enums"]["score_category"]
          entry_id: string
          id: string
          replaced_at: string
          replaced_by: string
          score: number
          student_id: string
          subject_id: string | null
          test_number: number | null
          total_possible: number
        }
        Insert: {
          category: Database["public"]["Enums"]["score_category"]
          entry_id: string
          id?: string
          replaced_at?: string
          replaced_by?: string
          score: number
          student_id: string
          subject_id?: string | null
          test_number?: number | null
          total_possible: number
        }
        Update: {
          category?: Database["public"]["Enums"]["score_category"]
          entry_id?: string
          id?: string
          replaced_at?: string
          replaced_by?: string
          score?: number
          student_id?: string
          subject_id?: string | null
          test_number?: number | null
          total_possible?: number
        }
        Relationships: []
      }
      settings: {
        Row: {
          ca_percentage: number
          classtest_weight: number
          classwork_weight: number
          display_mode: string
          exam_percentage: number
          homework_weight: number
          id: string
          minimum_passing_score: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          ca_percentage?: number
          classtest_weight?: number
          classwork_weight?: number
          display_mode?: string
          exam_percentage?: number
          homework_weight?: number
          id?: string
          minimum_passing_score?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ca_percentage?: number
          classtest_weight?: number
          classwork_weight?: number
          display_mode?: string
          exam_percentage?: number
          homework_weight?: number
          id?: string
          minimum_passing_score?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      students: {
        Row: {
          class_id: string
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      class_analytics: {
        Args: {
          _include_archived?: boolean
          _subject?: string
          _term_id: string
        }
        Returns: Json
      }
      label_class_test_scores: { Args: { _labels: Json }; Returns: undefined }
      reset_classwork_homework: {
        Args: { _categories: string[]; _class_id: string; _subject_id: string }
        Returns: number
      }
      save_class_test_scores: {
        Args: {
          _mode?: string
          _rows: Json
          _subject_id: string
          _test_number: number
        }
        Returns: Json
      }
    }
    Enums: {
      app_role: "class_teacher" | "subject_teacher"
      score_category: "classwork" | "class_test" | "homework"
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
      app_role: ["class_teacher", "subject_teacher"],
      score_category: ["classwork", "class_test", "homework"],
    },
  },
} as const
