/**
 * Manually mirrored schema for migrations:
 * - `20261221000001_profiles_agents.sql`
 * - `20261221000002_listings_photos.sql`
 * - `20261221000003_inquiries_leads_wallet.sql`
 * - `20261221000004_phase2_saved_stats_wallet.sql`
 * - `20261221000005_phase3_alerts_valuation.sql`
 * so TypeScript compiles strictly before a live Supabase project is linked.
 * Run `npm run supabase:types` to overwrite this file once migrations are pushed
 * (architecture.md I18). Do not hand-edit after generation.
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type MarketCity = "Mumbai" | "Delhi NCR" | "Bengaluru" | "Goa";
type PropertyType =
  | "Penthouse"
  | "Villa"
  | "Apartment"
  | "Estate"
  | "Bungalow"
  | "Heritage Home";
type ListingStatus =
  | "draft"
  | "pending_review"
  | "published"
  | "rejected"
  | "archived";
type LeadKind = "inquiry" | "vendor";
type LeadBillingStatus = "charged" | "unpaid" | "unverified" | "duplicate";
type LeadStatus = "new" | "contacted" | "archived";
type WalletEntryType = "top_up" | "lead_charge" | "adjustment";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          role: "buyer" | "agent" | "owner" | "admin";
          display_name: string | null;
          email: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          role?: "buyer" | "agent" | "owner" | "admin";
          display_name?: string | null;
          email?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          role?: "buyer" | "agent" | "owner" | "admin";
          display_name?: string | null;
          email?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      agencies: {
        Row: {
          id: string;
          name: string;
          city: MarketCity;
          rera_number: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          city: MarketCity;
          rera_number?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          city?: MarketCity;
          rera_number?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      agent_profiles: {
        Row: {
          id: string;
          user_id: string;
          agency_id: string;
          status: "pending" | "approved" | "rejected";
          review_note: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          agency_id: string;
          status?: "pending" | "approved" | "rejected";
          review_note?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          agency_id?: string;
          status?: "pending" | "approved" | "rejected";
          review_note?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "agent_profiles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "agent_profiles_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "agent_profiles_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      listings: {
        Row: {
          id: string;
          agent_id: string;
          title: string;
          description: string;
          city: MarketCity;
          locality: string;
          property_type: PropertyType;
          price_rupees: number | string | null;
          price_hidden: boolean;
          area_sqft: number;
          bedrooms: number;
          bathrooms: number;
          latitude: number | null;
          longitude: number | null;
          features: string[];
          status: ListingStatus;
          review_note: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          agent_id: string;
          title: string;
          description?: string;
          city: MarketCity;
          locality: string;
          property_type: PropertyType;
          price_rupees?: number | string | null;
          price_hidden?: boolean;
          area_sqft: number;
          bedrooms?: number;
          bathrooms?: number;
          latitude?: number | null;
          longitude?: number | null;
          features?: string[];
          status?: ListingStatus;
          review_note?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          agent_id?: string;
          title?: string;
          description?: string;
          city?: MarketCity;
          locality?: string;
          property_type?: PropertyType;
          price_rupees?: number | string | null;
          price_hidden?: boolean;
          area_sqft?: number;
          bedrooms?: number;
          bathrooms?: number;
          latitude?: number | null;
          longitude?: number | null;
          features?: string[];
          status?: ListingStatus;
          review_note?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "listings_agent_id_fkey";
            columns: ["agent_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listings_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      listing_photos: {
        Row: {
          id: string;
          listing_id: string;
          agent_id: string;
          storage_path: string;
          thumb_path: string;
          position: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          listing_id: string;
          agent_id: string;
          storage_path: string;
          thumb_path: string;
          position?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          listing_id?: string;
          agent_id?: string;
          storage_path?: string;
          thumb_path?: string;
          position?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "listing_photos_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listing_photos_agent_id_fkey";
            columns: ["agent_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      inquiries: {
        Row: {
          id: string;
          listing_id: string;
          buyer_id: string;
          message: string;
          buyer_email_verified: boolean;
          is_duplicate: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          listing_id: string;
          buyer_id: string;
          message: string;
          buyer_email_verified: boolean;
          is_duplicate?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          listing_id?: string;
          buyer_id?: string;
          message?: string;
          buyer_email_verified?: boolean;
          is_duplicate?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inquiries_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inquiries_buyer_id_fkey";
            columns: ["buyer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      owner_requests: {
        Row: {
          id: string;
          owner_id: string;
          city: MarketCity;
          locality: string;
          property_type: PropertyType;
          estimated_price_rupees: number | string | null;
          area_sqft: number;
          bedrooms: number;
          bathrooms: number;
          description: string;
          owner_email_verified: boolean;
          matched_agents_count: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          city: MarketCity;
          locality: string;
          property_type: PropertyType;
          estimated_price_rupees?: number | string | null;
          area_sqft: number;
          bedrooms: number;
          bathrooms: number;
          description: string;
          owner_email_verified: boolean;
          matched_agents_count?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          city?: MarketCity;
          locality?: string;
          property_type?: PropertyType;
          estimated_price_rupees?: number | string | null;
          area_sqft?: number;
          bedrooms?: number;
          bathrooms?: number;
          description?: string;
          owner_email_verified?: boolean;
          matched_agents_count?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "owner_requests_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      leads: {
        Row: {
          id: string;
          kind: LeadKind;
          inquiry_id: string | null;
          owner_request_id: string | null;
          agent_id: string;
          listing_id: string | null;
          sender_id: string;
          sender_display_name: string | null;
          city: MarketCity | null;
          locality: string | null;
          listing_title: string | null;
          message: string;
          is_email_verified: boolean;
          is_duplicate: boolean;
          is_billable: boolean;
          billing_status: LeadBillingStatus;
          credits_charged: number;
          status: LeadStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          kind: LeadKind;
          inquiry_id?: string | null;
          owner_request_id?: string | null;
          agent_id: string;
          listing_id?: string | null;
          sender_id: string;
          sender_display_name?: string | null;
          city?: MarketCity | null;
          locality?: string | null;
          listing_title?: string | null;
          message: string;
          is_email_verified: boolean;
          is_duplicate?: boolean;
          is_billable: boolean;
          billing_status: LeadBillingStatus;
          credits_charged?: number;
          status?: LeadStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          kind?: LeadKind;
          inquiry_id?: string | null;
          owner_request_id?: string | null;
          agent_id?: string;
          listing_id?: string | null;
          sender_id?: string;
          sender_display_name?: string | null;
          city?: MarketCity | null;
          locality?: string | null;
          listing_title?: string | null;
          message?: string;
          is_email_verified?: boolean;
          is_duplicate?: boolean;
          is_billable?: boolean;
          billing_status?: LeadBillingStatus;
          credits_charged?: number;
          status?: LeadStatus;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "leads_inquiry_id_fkey";
            columns: ["inquiry_id"];
            isOneToOne: false;
            referencedRelation: "inquiries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_owner_request_id_fkey";
            columns: ["owner_request_id"];
            isOneToOne: false;
            referencedRelation: "owner_requests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_agent_id_fkey";
            columns: ["agent_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      wallet_entries: {
        Row: {
          id: string;
          agent_id: string;
          lead_id: string | null;
          entry_type: WalletEntryType;
          amount: number;
          note: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          agent_id: string;
          lead_id?: string | null;
          entry_type: WalletEntryType;
          amount: number;
          note: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          agent_id?: string;
          lead_id?: string | null;
          entry_type?: WalletEntryType;
          amount?: number;
          note?: string;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "wallet_entries_agent_id_fkey";
            columns: ["agent_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "wallet_entries_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "wallet_entries_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      saved_listings: {
        Row: {
          user_id: string;
          listing_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          listing_id: string;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          listing_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "saved_listings_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "saved_listings_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
        ];
      };
      listing_counters: {
        Row: {
          listing_id: string;
          views_count: number;
          saves_count: number;
          updated_at: string;
        };
        Insert: {
          listing_id: string;
          views_count?: number;
          saves_count?: number;
          updated_at?: string;
        };
        Update: {
          listing_id?: string;
          views_count?: number;
          saves_count?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "listing_counters_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: true;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
        ];
      };
      saved_searches: {
        Row: {
          id: string;
          user_id: string;
          label: string;
          city: MarketCity | null;
          property_type: PropertyType | null;
          min_price_rupees: number | string | null;
          max_price_rupees: number | string | null;
          min_bedrooms: number | null;
          is_active: boolean;
          last_checked_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          label: string;
          city?: MarketCity | null;
          property_type?: PropertyType | null;
          min_price_rupees?: number | string | null;
          max_price_rupees?: number | string | null;
          min_bedrooms?: number | null;
          is_active?: boolean;
          last_checked_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          label?: string;
          city?: MarketCity | null;
          property_type?: PropertyType | null;
          min_price_rupees?: number | string | null;
          max_price_rupees?: number | string | null;
          min_bedrooms?: number | null;
          is_active?: boolean;
          last_checked_at?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "saved_searches_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          saved_search_id: string | null;
          listing_id: string | null;
          title: string;
          body: string;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          saved_search_id?: string | null;
          listing_id?: string | null;
          title: string;
          body: string;
          is_read?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          saved_search_id?: string | null;
          listing_id?: string | null;
          title?: string;
          body?: string;
          is_read?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_saved_search_id_fkey";
            columns: ["saved_search_id"];
            isOneToOne: false;
            referencedRelation: "saved_searches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      listings_public: {
        Row: {
          id: string;
          agent_id: string;
          agency_name: string;
          agent_display_name: string | null;
          agency_rera_number: string | null;
          title: string;
          description: string;
          city: MarketCity;
          locality: string;
          property_type: PropertyType;
          price_rupees: number | string | null;
          price_hidden: boolean;
          area_sqft: number;
          bedrooms: number;
          bathrooms: number;
          latitude: number | null;
          longitude: number | null;
          features: string[];
          created_at: string;
          updated_at: string;
          cover_photo_path: string | null;
          cover_thumb_path: string | null;
          photo_count: number;
        };
        Relationships: [];
      };
      listing_photos_public: {
        Row: {
          id: string;
          listing_id: string;
          storage_path: string;
          thumb_path: string;
          position: number;
          created_at: string;
        };
        Relationships: [];
      };
    };
    Functions: {
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_approved_agent: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_email_verified: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      submit_agent_application: {
        Args: {
          p_agency_name: string;
          p_city: string;
          p_rera_number?: string | null;
        };
        Returns: Json;
      };
      approve_agent: {
        Args: {
          p_agent_profile_id: string;
          p_note?: string | null;
        };
        Returns: undefined;
      };
      reject_agent: {
        Args: {
          p_agent_profile_id: string;
          p_note?: string | null;
        };
        Returns: undefined;
      };
      review_listing: {
        Args: {
          p_listing_id: string;
          p_decision: string;
          p_note?: string | null;
        };
        Returns: undefined;
      };
      get_admin_overview_totals: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      submit_inquiry: {
        Args: {
          p_listing_id: string;
          p_message: string;
        };
        Returns: Json;
      };
      submit_owner_request: {
        Args: {
          p_city: string;
          p_locality: string;
          p_property_type: string;
          p_area_sqft: number;
          p_bedrooms: number;
          p_bathrooms: number;
          p_description: string;
          p_estimated_price_rupees?: number | string | null;
        };
        Returns: Json;
      };
      update_lead_status: {
        Args: {
          p_lead_id: string;
          p_status: string;
        };
        Returns: undefined;
      };
      list_my_inquiries_with_listing: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          listing_id: string;
          listing_title: string;
          listing_city: MarketCity | null;
          listing_locality: string | null;
          listing_agency_name: string | null;
          listing_cover_thumb_path: string | null;
          message: string;
          buyer_email_verified: boolean;
          is_duplicate: boolean;
          created_at: string;
        }[];
      };
      record_listing_view: {
        Args: {
          p_listing_id: string;
        };
        Returns: undefined;
      };
      get_agent_listing_stats: {
        Args: Record<PropertyKey, never>;
        Returns: {
          listing_id: string;
          title: string;
          city: MarketCity;
          locality: string;
          status: ListingStatus;
          views_count: number;
          saves_count: number;
          leads_count: number;
          billable_leads_count: number;
          unpaid_leads_count: number;
        }[];
      };
      request_demo_wallet_top_up: {
        Args: {
          p_amount?: number;
        };
        Returns: Json;
      };
      get_my_wallet_summary: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      check_saved_search_alerts: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      mark_all_notifications_read: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      get_listing_valuation_estimate: {
        Args: {
          p_listing_id: string;
        };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
