export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type UserRole = 'admin' | 'manager' | 'member';
export type ProjectStatus = 'planejamento' | 'em_andamento' | 'concluido' | 'pausado';
export type TaskStatus = 'todo' | 'doing' | 'done';
export type InviteRole = 'manager' | 'member';
export type ExpenseCategory = 'materiais' | 'mao_de_obra' | 'equipamentos' | 'servicos' | 'transporte' | 'outros';
export type ExpenseStatus = 'pending' | 'paid' | 'cancelled';
export type Expense = {
  id: string;
  company_id: string;
  project_id: string;
  description: string;
  category: ExpenseCategory;
  amount_cents: number;
  expense_date: string;
  payment_status: ExpenseStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};
export type FinancialSummary = {
  budget_cents: string;
  total_cents: string;
  paid_cents: string;
  pending_cents: string;
  balance_cents: string;
};
export type AuditEntity = 'projects' | 'tasks' | 'expenses' | 'users';
export type AuditOperation = 'INSERT' | 'UPDATE' | 'DELETE';
export type AuditEvent = {
  id: string;
  company_id: string;
  project_id: string | null;
  entity_type: AuditEntity;
  record_id: string;
  record_label: string;
  operation: AuditOperation;
  actor_id: string | null;
  actor_name: string;
  actor_role: UserRole | null;
  before_data: Json | null;
  after_data: Json | null;
  changed_fields: string[];
  occurred_at: string;
  transaction_id: string;
};
export type TeamMember = { id: string; full_name: string; role: UserRole };
export type TeamAccount = TeamMember & { email: string; is_active: boolean };
export type TeamInvitation = {
  id: string;
  company_id: string;
  email: string;
  role: InviteRole;
  token_hash: string;
  invited_by: string | null;
  created_at: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
};

export type EmployeeContractType = 'clt' | 'pj' | 'diarista' | 'terceirizado';
export type EmployeeAsoStatus = 'em_dia' | 'vencido' | 'pendente';
export type EpiStatus = 'entregue' | 'devolvido' | 'danificado_substituido';

export type FieldEmployee = {
  id: string;
  company_id: string;
  full_name: string;
  document_cpf: string | null;
  role_title: string;
  contract_type: EmployeeContractType;
  phone: string | null;
  daily_cost_cents: number;
  current_project_id: string | null;
  aso_status: EmployeeAsoStatus;
  aso_due_date: string | null;
  nr35_due_date: string | null;
  nr10_due_date: string | null;
  nr18_due_date: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type EmployeeEpi = {
  id: string;
  company_id: string;
  employee_id: string;
  project_id: string | null;
  epi_name: string;
  ca_number: string | null;
  delivered_at: string;
  status: EpiStatus;
  signature_received: boolean;
  notes: string | null;
  delivered_by: string | null;
  created_at: string;
  updated_at: string;
};

export type FieldEmployeeWithDetails = FieldEmployee & {
  project_name?: string | null;
  epis?: EmployeeEpi[];
  epis_count?: number;
};

export type SafetySummary = {
  total_employees: number;
  active_employees: number;
  total_epis_delivered: number;
  aso_alerts_count: number;
  nr_alerts_count: number;
};

export type WeatherCondition = 'ensolarado' | 'nublado' | 'chuvoso' | 'impraticavel';
export type SiteCondition = 'praticavel' | 'impraticavel_parcial' | 'impraticavel_total';

export type DailyWorkReport = {
  id: string;
  company_id: string;
  project_id: string;
  report_date: string;
  weather_morning: WeatherCondition;
  weather_afternoon: WeatherCondition;
  site_condition: SiteCondition;
  workforce_count: number;
  activities_performed: string;
  equipment_used: string | null;
  occurrences_notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type DailyWorkReportWithDetails = DailyWorkReport & {
  project_name?: string | null;
  author_name?: string | null;
};

export interface Database {
  public: {
    Tables: {
      audit_logs: {
        Row: AuditEvent;
        Insert: Omit<AuditEvent, 'id' | 'occurred_at' | 'transaction_id'> & {
          id?: string;
          occurred_at?: string;
          transaction_id?: string;
        };
        Update: Partial<AuditEvent>;
        Relationships: [];
      };
      expenses: {
        Row: Expense;
        Insert: Pick<
          Expense,
          'company_id' | 'project_id' | 'description' | 'category' | 'amount_cents' | 'expense_date'
        > & {
          id?: string;
          payment_status?: ExpenseStatus;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Expense>;
        Relationships: [
          {
            foreignKeyName: 'expenses_project_company_fkey';
            columns: ['project_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'projects';
            referencedColumns: ['id', 'company_id'];
          },
        ];
      };
      team_invitations: {
        Row: TeamInvitation;
        Insert: Omit<TeamInvitation, 'id' | 'created_at' | 'expires_at' | 'accepted_at' | 'revoked_at'> & {
          id?: string;
          created_at?: string;
          expires_at?: string;
          accepted_at?: string | null;
          revoked_at?: string | null;
        };
        Update: Partial<TeamInvitation>;
        Relationships: [];
      };
      companies: {
        Row: {
          id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      users: {
        Row: {
          id: string;
          company_id: string;
          role: UserRole;
          is_active: boolean;
          full_name: string | null;
          email: string;
          created_at: string;
        };
        Insert: {
          id: string;
          company_id: string;
          role?: UserRole;
          is_active?: boolean;
          full_name?: string | null;
          email: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string;
          role?: UserRole;
          is_active?: boolean;
          full_name?: string | null;
          email?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'users_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      projects: {
        Row: {
          id: string;
          company_id: string;
          name: string;
          budget: number;
          status: ProjectStatus;
          progress: number;
          created_at: string;
          updated_at?: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          name: string;
          budget?: number;
          status?: ProjectStatus;
          progress?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string;
          name?: string;
          budget?: number;
          status?: ProjectStatus;
          progress?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'projects_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      tasks: {
        Row: {
          id: string;
          project_id: string;
          company_id: string;
          title: string;
          status: TaskStatus;
          assignee_id: string | null;
          due_date: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          company_id: string;
          title: string;
          status?: TaskStatus;
          assignee_id?: string | null;
          due_date?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          company_id?: string;
          title?: string;
          status?: TaskStatus;
          assignee_id?: string | null;
          due_date?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'tasks_assignee_company_fkey';
            columns: ['assignee_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id', 'company_id'];
          },
          {
            foreignKeyName: 'tasks_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tasks_project_company_fkey';
            columns: ['project_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'projects';
            referencedColumns: ['id', 'company_id'];
          },
        ];
      };
      field_employees: {
        Row: FieldEmployee;
        Insert: Omit<FieldEmployee, 'id' | 'created_at' | 'updated_at'> & {
          id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<FieldEmployee, 'id' | 'company_id'>>;
        Relationships: [
          {
            foreignKeyName: 'field_employees_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'field_employees_current_project_id_fkey';
            columns: ['current_project_id'];
            isOneToOne: false;
            referencedRelation: 'projects';
            referencedColumns: ['id'];
          },
        ];
      };
      employee_epis: {
        Row: EmployeeEpi;
        Insert: Omit<EmployeeEpi, 'id' | 'created_at' | 'updated_at' | 'delivered_by'> & {
          id?: string;
          delivered_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<EmployeeEpi, 'id' | 'company_id' | 'employee_id'>>;
        Relationships: [
          {
            foreignKeyName: 'employee_epis_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'employee_epis_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'field_employees';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'employee_epis_project_id_fkey';
            columns: ['project_id'];
            isOneToOne: false;
            referencedRelation: 'projects';
            referencedColumns: ['id'];
          },
        ];
      };
      daily_work_reports: {
        Row: DailyWorkReport;
        Insert: Omit<DailyWorkReport, 'id' | 'created_at' | 'updated_at' | 'created_by'> & {
          id?: string;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<DailyWorkReport, 'id' | 'company_id' | 'project_id'>>;
        Relationships: [
          {
            foreignKeyName: 'daily_work_reports_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'daily_work_reports_project_company_fkey';
            columns: ['project_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'projects';
            referencedColumns: ['id', 'company_id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      update_team_access: {
        Args: {
          target_user_id: string;
          new_role: UserRole;
          new_active: boolean;
          expected_role: UserRole;
          expected_active: boolean;
        };
        Returns: undefined;
      };
      list_team_accounts: { Args: Record<PropertyKey, never>; Returns: TeamAccount[] };
      get_audit_events: {
        Args: {
          start_day?: string | null;
          end_day?: string | null;
          entity_filter?: string | null;
          actor_filter?: string | null;
          system_only?: boolean;
          record_filter?: string | null;
          project_filter?: string | null;
          operation_filter?: string | null;
        };
        Returns: AuditEvent[];
      };
      list_audit_actors: {
        Args: Record<PropertyKey, never>;
        Returns: { actor_id: string | null; actor_name: string }[];
      };
      get_financial_summary: { Args: { project_filter?: string | null }; Returns: FinancialSummary[] };
      list_team_members: { Args: Record<PropertyKey, never>; Returns: TeamMember[] };
      create_team_invitation: { Args: { invite_email: string; invite_role: InviteRole }; Returns: string };
      revoke_team_invitation: { Args: { invitation_id: string }; Returns: undefined };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}

// Convenient Derived Entity Types
export type Company = Database['public']['Tables']['companies']['Row'];
export type CompanyInsert = Database['public']['Tables']['companies']['Insert'];
export type CompanyUpdate = Database['public']['Tables']['companies']['Update'];

export type UserProfile = Database['public']['Tables']['users']['Row'];
export type UserProfileInsert = Database['public']['Tables']['users']['Insert'];
export type UserProfileUpdate = Database['public']['Tables']['users']['Update'];

export type Project = Database['public']['Tables']['projects']['Row'];
export type ProjectInsert = Database['public']['Tables']['projects']['Insert'];
export type ProjectUpdate = Database['public']['Tables']['projects']['Update'];

export type Task = Database['public']['Tables']['tasks']['Row'];
export type TaskInsert = Database['public']['Tables']['tasks']['Insert'];
export type TaskUpdate = Database['public']['Tables']['tasks']['Update'];

export type FieldEmployeeInsert = Database['public']['Tables']['field_employees']['Insert'];
export type FieldEmployeeUpdate = Database['public']['Tables']['field_employees']['Update'];

export type EmployeeEpiInsert = Database['public']['Tables']['employee_epis']['Insert'];
export type EmployeeEpiUpdate = Database['public']['Tables']['employee_epis']['Update'];

export type DailyWorkReportRow = Database['public']['Tables']['daily_work_reports']['Row'];
export type DailyWorkReportInsert = Database['public']['Tables']['daily_work_reports']['Insert'];
export type DailyWorkReportUpdate = Database['public']['Tables']['daily_work_reports']['Update'];
