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
      academic_calendars: {
        Row: {
          academic_year: string
          created_at: string
          file_name: string
          file_path: string
          id: string
          term_id: string | null
          term_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          academic_year: string
          created_at?: string
          file_name: string
          file_path: string
          id?: string
          term_id?: string | null
          term_name: string
          user_id: string
        }
        Update: {
          academic_year?: string
          created_at?: string
          file_name?: string
          file_path?: string
          id?: string
          term_id?: string | null
          term_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_calendars_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "academic_terms"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_terms: {
        Row: {
          academic_year: string
          created_at: string
          id: string
          is_active: boolean
          term_name: string
          user_id: string
        }
        ComputedFields: never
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
        ComputedFields: never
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
      calendar_weeks: {
        Row: {
          calendar_id: string
          end_date: string
          id: string
          label: string | null
          start_date: string
          user_id: string
          week_number: number
          week_type: string
        }
        ComputedFields: never
        Insert: {
          calendar_id: string
          end_date: string
          id?: string
          label?: string | null
          start_date: string
          user_id: string
          week_number: number
          week_type: string
        }
        Update: {
          calendar_id?: string
          end_date?: string
          id?: string
          label?: string | null
          start_date?: string
          user_id?: string
          week_number?: number
          week_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_weeks_calendar_id_user_id_fkey"
            columns: ["calendar_id", "user_id"]
            isOneToOne: false
            referencedRelation: "academic_calendars"
            referencedColumns: ["id", "user_id"]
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
        ComputedFields: never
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
          grade_level: string | null
          id: string
          is_archived: boolean
          marks_locked: boolean
          name: string
          stream: string | null
          term_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grade_level?: string | null
          id?: string
          is_archived?: boolean
          marks_locked?: boolean
          name: string
          stream?: string | null
          term_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          grade_level?: string | null
          id?: string
          is_archived?: boolean
          marks_locked?: boolean
          name?: string
          stream?: string | null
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
        ComputedFields: never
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
      lesson_ai_usage: {
        Row: {
          actions: number
          day: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actions: number
          day: string
          user_id: string
        }
        Update: {
          actions?: number
          day?: string
          user_id?: string
        }
        Relationships: []
      }
      lesson_plans: {
        Row: {
          calendar_id: string
          content: NonNullable<Json>
          created_at: string
          grades: string[]
          id: string
          subject: string
          updated_at: string
          user_id: string
          week_end: string
          week_number: number
          week_start: string
        }
        ComputedFields: never
        Insert: {
          calendar_id: string
          content: NonNullable<Json>
          created_at?: string
          grades: string[]
          id?: string
          subject: string
          updated_at?: string
          user_id: string
          week_end: string
          week_number: number
          week_start: string
        }
        Update: {
          calendar_id?: string
          content?: NonNullable<Json>
          created_at?: string
          grades?: string[]
          id?: string
          subject?: string
          updated_at?: string
          user_id?: string
          week_end?: string
          week_number?: number
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_plans_calendar_id_user_id_fkey"
            columns: ["calendar_id", "user_id"]
            isOneToOne: false
            referencedRelation: "academic_calendars"
            referencedColumns: ["id", "user_id"]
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
      scheme_of_work_uploads: {
        Row: {
          created_at: string
          file_name: string
          file_path: string
          grade_levels: string[]
          id: string
          subject: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_path: string
          grade_levels: string[]
          id?: string
          subject: string
          user_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_path?: string
          grade_levels?: string[]
          id?: string
          subject?: string
          user_id?: string
        }
        Relationships: []
      }
      scheme_of_work_weeks: {
        Row: {
          content_standard: string
          core_competencies: string
          grade_level: string
          id: string
          key_words: Json | null
          performance_indicators: NonNullable<Json>
          resources: Json | null
          strand: string
          sub_strand: string
          subject: string
          topic_number: string | null
          upload_id: string
          user_id: string
          week_number: number
        }
        ComputedFields: never
        Insert: {
          content_standard: string
          core_competencies: string
          grade_level: string
          id?: string
          key_words?: Json | null
          performance_indicators: NonNullable<Json>
          resources?: Json | null
          strand: string
          sub_strand: string
          subject: string
          topic_number?: string | null
          upload_id: string
          user_id: string
          week_number: number
        }
        Update: {
          content_standard?: string
          core_competencies?: string
          grade_level?: string
          id?: string
          key_words?: Json | null
          performance_indicators?: NonNullable<Json>
          resources?: Json | null
          strand?: string
          sub_strand?: string
          subject?: string
          topic_number?: string | null
          upload_id?: string
          user_id?: string
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "scheme_of_work_weeks_upload_id_user_id_fkey"
            columns: ["upload_id", "user_id"]
            isOneToOne: false
            referencedRelation: "scheme_of_work_uploads"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      score_entries: {
        Row: {
          book: string | null
          category: Database["public"]["Enums"]["score_category"]
          created_at: string
          given_on: string | null
          id: string
          score: number
          student_id: string
          subject_id: string | null
          test_number: number | null
          total_possible: number
          workbook_page: string | null
        }
        ComputedFields: never
        Insert: {
          book?: string | null
          category: Database["public"]["Enums"]["score_category"]
          created_at?: string
          given_on?: string | null
          id?: string
          score: number
          student_id: string
          subject_id?: string | null
          test_number?: number | null
          total_possible: number
          workbook_page?: string | null
        }
        Update: {
          book?: string | null
          category?: Database["public"]["Enums"]["score_category"]
          created_at?: string
          given_on?: string | null
          id?: string
          score?: number
          student_id?: string
          subject_id?: string | null
          test_number?: number | null
          total_possible?: number
          workbook_page?: string | null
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
        ComputedFields: never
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
          default_lesson_duration: number
          default_references: string | null
          display_mode: string
          exam_percentage: number
          homework_weight: number
          id: string
          minimum_passing_score: number | null
          school_name: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ca_percentage?: number
          classtest_weight?: number
          classwork_weight?: number
          default_lesson_duration?: number
          default_references?: string | null
          display_mode?: string
          exam_percentage?: number
          homework_weight?: number
          id?: string
          minimum_passing_score?: number | null
          school_name?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ca_percentage?: number
          classtest_weight?: number
          classwork_weight?: number
          default_lesson_duration?: number
          default_references?: string | null
          display_mode?: string
          exam_percentage?: number
          homework_weight?: number
          id?: string
          minimum_passing_score?: number | null
          school_name?: string | null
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
          move_activity: NonNullable<Json>
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          move_activity?: NonNullable<Json>
          name: string
          updated_at?: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          move_activity?: NonNullable<Json>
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
      activity_student_counts: {
        Args: {
          _class_teacher: boolean
          _include_archived: boolean
          _subject: string
          _term: string
        }
        Returns: {
          class_id: string
          class_name: string
          ct: number
          ct_last: string
          cw: number
          cw_last: string
          hw: number
          hw_last: string
          student_id: string
          student_name: string
          subject_id: string
          subject_name: string
        }[]
      }
      class_activity_overview: {
        Args: {
          _class_teacher?: boolean
          _include_archived?: boolean
          _subject?: string
          _term: string
        }
        Returns: {
          class_id: string
          class_name: string
          class_test_given: number
          class_test_last: string
          classwork_given: number
          classwork_last: string
          has_subject_entries: boolean
          homework_given: number
          homework_last: string
          student_count: number
          students_behind: number
          subject_id: string
          subject_name: string
        }[]
      }
      class_analytics: {
        Args: {
          _include_archived?: boolean
          _subject?: string
          _term_id: string
        }
        Returns: Json
      }
      consume_lesson_ai_action: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      label_class_test_scores: { Args: { _labels: Json }; Returns: undefined }
      move_student: {
        Args: {
          _student_id: string
          _subject_mapping: Json
          _target_class_id: string
        }
        Returns: Json
      }
      recent_student_moves: { Args: Record<PropertyKey, never>; Returns: Json }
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
      save_lesson_source: {
        Args: {
          _details: Json
          _kind: string
          _name: string
          _path: string
          _replace?: boolean
          _rows: Json
        }
        Returns: string[]
      }
      student_move_details: { Args: { _student_id: string }; Returns: Json }
      students_behind: {
        Args: {
          _category?: string
          _class?: string
          _class_teacher?: boolean
          _filter_group?: boolean
          _group_subject?: string
          _include_archived?: boolean
          _limit?: number
          _offset?: number
          _search?: string
          _sort?: string
          _subject?: string
          _term: string
        }
        Returns: {
          class_id: string
          class_name: string
          class_test_count: number
          class_test_given: number
          class_test_short: number
          classwork_count: number
          classwork_given: number
          classwork_short: number
          homework_count: number
          homework_given: number
          homework_short: number
          student_id: string
          student_name: string
          subject_id: string
          subject_name: string
          total_missing: number
          total_rows: number
        }[]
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
