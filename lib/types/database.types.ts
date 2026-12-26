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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      character_assets: {
        Row: {
          body: string
          character_id: number
          created_at: string
          created_by: string | null
          id: number
          kind: string
          nickname: string | null
          nicknamable: boolean
          sort: number
          state: Json
          updated_at: string
        }
        Insert: {
          body?: string
          character_id: number
          created_at?: string
          created_by?: string | null
          id?: never
          kind: string
          nickname?: string | null
          nicknamable?: boolean
          sort?: number
          state?: Json
          updated_at?: string
        }
        Update: {
          body?: string
          character_id?: number
          created_at?: string
          created_by?: string | null
          id?: never
          kind?: string
          nickname?: string | null
          nicknamable?: boolean
          sort?: number
          state?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "character_assets_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      backgrounds: {
        Row: {
          archetypes: string | null
          bonds: string | null
          description: string | null
          extra_languages: number
          flaws: string | null
          id: string
          ideals: string | null
          known_settings: string | null
          name: string
          quirks: string | null
          sort: number
          variants: Json
        }
        Insert: {
          archetypes?: string | null
          bonds?: string | null
          description?: string | null
          extra_languages?: number
          flaws?: string | null
          id: string
          ideals?: string | null
          known_settings?: string | null
          name: string
          quirks?: string | null
          sort?: number
          variants?: Json
        }
        Update: {
          archetypes?: string | null
          bonds?: string | null
          description?: string | null
          extra_languages?: number
          flaws?: string | null
          id?: string
          ideals?: string | null
          known_settings?: string | null
          name?: string
          quirks?: string | null
          sort?: number
          variants?: Json
        }
        Relationships: []
      }
      bestiary_categories: {
        Row: {
          description: string | null
          id: string
          image_url: string | null
          name: string
          parent_id: string | null
          sort: number
        }
        Insert: {
          description?: string | null
          id: string
          image_url?: string | null
          name: string
          parent_id?: string | null
          sort?: number
        }
        Update: {
          description?: string | null
          id?: string
          image_url?: string | null
          name?: string
          parent_id?: string | null
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "bestiary_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "bestiary_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_players: {
        Row: {
          campaign_id: number
          character_id: number | null
          id: number
          merit_points: number
          settings: Json
          player: string
        }
        Insert: {
          campaign_id: number
          character_id?: number | null
          id?: number
          merit_points?: number
          settings?: Json
          player: string
        }
        Update: {
          campaign_id?: number
          character_id?: number | null
          id?: number
          merit_points?: number
          settings?: Json
          player?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_players_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_players_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_players_player_fkey"
            columns: ["player"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_updates: {
        Row: {
          author: string
          body: string
          campaign_id: number
          created_at: string
          id: number
        }
        Insert: {
          author?: string
          body: string
          campaign_id: number
          created_at?: string
          id?: number
        }
        Update: {
          author?: string
          body?: string
          campaign_id?: number
          created_at?: string
          id?: number
        }
        Relationships: [
          {
            foreignKeyName: "campaign_updates_author_fkey"
            columns: ["author"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_updates_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_rolls: {
        Row: {
          campaign_id: number
          character_id: number | null
          created_at: string
          hidden: boolean
          id: number
          label: string | null
          result: Json
          roller: string
          who: string
        }
        Insert: {
          campaign_id: number
          character_id?: number | null
          created_at?: string
          hidden?: boolean
          id?: never
          label?: string | null
          result: Json
          roller?: string
          who: string
        }
        Update: {
          campaign_id?: number
          character_id?: number | null
          created_at?: string
          hidden?: boolean
          id?: never
          label?: string | null
          result?: Json
          roller?: string
          who?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_rolls_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_rolls_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          description: string | null
          dm: string | null
          id: number
          image_url: string | null
          map_hidden: boolean
          map_id: number | null
          map_moves: string
          name: string | null
        }
        Insert: {
          description?: string | null
          dm?: string | null
          id?: number
          image_url?: string | null
          map_hidden?: boolean
          map_id?: number | null
          map_moves?: string
          name?: string | null
        }
        Update: {
          description?: string | null
          dm?: string | null
          id?: number
          image_url?: string | null
          map_hidden?: boolean
          map_id?: number | null
          map_moves?: string
          name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_dm_fkey"
            columns: ["dm"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      character_classes: {
        Row: {
          character_id: number
          class_id: string
          level: number
        }
        Insert: {
          character_id: number
          class_id: string
          level: number
        }
        Update: {
          character_id?: number
          class_id?: string
          level?: number
        }
        Relationships: [
          {
            foreignKeyName: "character_classes_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_classes_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      character_items: {
        Row: {
          broken: boolean
          bundle_id: string | null
          carried: boolean
          character_id: number
          created_at: string
          from_background: boolean
          id: number
          item_id: string | null
          name: string | null
          note: string | null
          quantity: number
        }
        Insert: {
          broken?: boolean
          bundle_id?: string | null
          carried?: boolean
          character_id: number
          created_at?: string
          from_background?: boolean
          id?: never
          item_id?: string | null
          name?: string | null
          note?: string | null
          quantity?: number
        }
        Update: {
          broken?: boolean
          bundle_id?: string | null
          carried?: boolean
          character_id?: number
          created_at?: string
          from_background?: boolean
          id?: never
          item_id?: string | null
          name?: string | null
          note?: string | null
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "character_items_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      character_languages: {
        Row: {
          character_id: number
          language_id: string
        }
        Insert: {
          character_id: number
          language_id: string
        }
        Update: {
          character_id?: number
          language_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "character_languages_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_languages_language_id_fkey"
            columns: ["language_id"]
            isOneToOne: false
            referencedRelation: "languages"
            referencedColumns: ["id"]
          },
        ]
      }
      character_perks: {
        Row: {
          acquired_at: string
          character_id: number
          class_id: string | null
          id: number
          perk_id: string
        }
        Insert: {
          acquired_at?: string
          character_id: number
          class_id?: string | null
          id?: number
          perk_id: string
        }
        Update: {
          acquired_at?: string
          character_id?: number
          class_id?: string | null
          id?: number
          perk_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "character_perks_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_perks_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_perks_perk_id_fkey"
            columns: ["perk_id"]
            isOneToOne: false
            referencedRelation: "perks"
            referencedColumns: ["id"]
          },
        ]
      }
      character_traits: {
        Row: {
          character_id: number
          trait_id: number
        }
        Insert: {
          character_id: number
          trait_id: number
        }
        Update: {
          character_id?: number
          trait_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "character_traits_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_traits_trait_id_fkey"
            columns: ["trait_id"]
            isOneToOne: false
            referencedRelation: "traits"
            referencedColumns: ["id"]
          },
        ]
      }
      character_level_grants: {
        Row: {
          campaign_id: number | null
          character_id: number
          created_at: string
          granted_by: string | null
          id: number
          reason: string | null
        }
        Insert: {
          campaign_id?: number | null
          character_id: number
          created_at?: string
          granted_by?: string | null
          id?: never
          reason?: string | null
        }
        Update: {
          campaign_id?: number | null
          character_id?: number
          created_at?: string
          granted_by?: string | null
          id?: never
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "character_level_grants_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_level_grants_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_level_grants_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      character_play_state: {
        Row: {
          campaign_id: number
          character_id: number
          danger_level: number
          dying: Json
          exhausted: Json
          scars: Json
          updated_at: string
        }
        Insert: {
          campaign_id: number
          character_id: number
          danger_level?: number
          dying?: Json
          exhausted?: Json
          scars?: Json
          updated_at?: string
        }
        Update: {
          campaign_id?: number
          character_id?: number
          danger_level?: number
          dying?: Json
          exhausted?: Json
          scars?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "character_play_state_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_play_state_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      characters: {
        Row: {
          arms_picks: Json
          background_id: string | null
          backstory: string | null
          body: number
          charisma: number
          clothes: string | null
          coins_copper: number | null
          deleted_at: string | null
          emblem_url: string | null
          equipment_picks: Json
          former_owner: string | null
          fortunes: Json
          id: number
          image_url: string | null
          level: number
          material: number | null
          name: string
          owner: string | null
          personality: string | null
          race_id: string | null
          soul: number
          start_level: number
        }
        Insert: {
          arms_picks?: Json
          background_id?: string | null
          backstory?: string | null
          body?: number
          charisma?: number
          clothes?: string | null
          coins_copper?: number | null
          deleted_at?: string | null
          emblem_url?: string | null
          equipment_picks?: Json
          former_owner?: string | null
          fortunes?: Json
          id?: number
          image_url?: string | null
          level?: number
          material?: number | null
          name: string
          owner: string | null
          personality?: string | null
          race_id?: string | null
          soul?: number
          start_level?: number
        }
        Update: {
          arms_picks?: Json
          background_id?: string | null
          backstory?: string | null
          body?: number
          charisma?: number
          clothes?: string | null
          coins_copper?: number | null
          deleted_at?: string | null
          emblem_url?: string | null
          equipment_picks?: Json
          former_owner?: string | null
          fortunes?: Json
          id?: number
          image_url?: string | null
          level?: number
          material?: number | null
          name?: string
          owner?: string | null
          personality?: string | null
          race_id?: string | null
          soul?: number
          start_level?: number
        }
        Relationships: [
          {
            foreignKeyName: "characters_background_id_fkey"
            columns: ["background_id"]
            isOneToOne: false
            referencedRelation: "backgrounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "characters_owner_fkey"
            columns: ["owner"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "characters_race_id_fkey"
            columns: ["race_id"]
            isOneToOne: false
            referencedRelation: "races"
            referencedColumns: ["id"]
          },
        ]
      }
      class_parents: {
        Row: {
          class_id: string
          parent_id: string
        }
        Insert: {
          class_id: string
          parent_id: string
        }
        Update: {
          class_id?: string
          parent_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_parents_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_parents_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_perks: {
        Row: {
          class_id: string
          is_core: boolean
          perk_id: string
          sort: number
        }
        Insert: {
          class_id: string
          is_core?: boolean
          perk_id: string
          sort?: number
        }
        Update: {
          class_id?: string
          is_core?: boolean
          perk_id?: string
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "class_perks_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_perks_perk_id_fkey"
            columns: ["perk_id"]
            isOneToOne: false
            referencedRelation: "perks"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          color: string | null
          description: string | null
          id: string
          image_url: string | null
          magic: Database["public"]["Enums"]["class_magic"]
          name: string
          rank: Database["public"]["Enums"]["class_rank"]
          sort: number
        }
        Insert: {
          color?: string | null
          description?: string | null
          id: string
          image_url?: string | null
          magic?: Database["public"]["Enums"]["class_magic"]
          name: string
          rank: Database["public"]["Enums"]["class_rank"]
          sort?: number
        }
        Update: {
          color?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          magic?: Database["public"]["Enums"]["class_magic"]
          name?: string
          rank?: Database["public"]["Enums"]["class_rank"]
          sort?: number
        }
        Relationships: []
      }
      credits: {
        Row: {
          accessed: string | null
          authors: string | null
          cover_url: string | null
          id: number
          images: string[]
          license: string | null
          license_url: string | null
          medium: string | null
          place: string | null
          publisher: string | null
          section: string
          sort: number
          title: string
          url: string | null
          used_for: string | null
          year: string | null
        }
        Insert: {
          accessed?: string | null
          authors?: string | null
          cover_url?: string | null
          id?: number
          images?: string[]
          license?: string | null
          license_url?: string | null
          medium?: string | null
          place?: string | null
          publisher?: string | null
          section: string
          sort?: number
          title: string
          url?: string | null
          used_for?: string | null
          year?: string | null
        }
        Update: {
          accessed?: string | null
          authors?: string | null
          cover_url?: string | null
          id?: number
          images?: string[]
          license?: string | null
          license_url?: string | null
          medium?: string | null
          place?: string | null
          publisher?: string | null
          section?: string
          sort?: number
          title?: string
          url?: string | null
          used_for?: string | null
          year?: string | null
        }
        Relationships: []
      }
      creatures: {
        Row: {
          category_id: string
          description: string | null
          id: string
          image_url: string | null
          name: string
          sort: number
          stat_block: string | null
          wiki_entry_id: number | null
        }
        Insert: {
          category_id: string
          description?: string | null
          id: string
          image_url?: string | null
          name: string
          sort?: number
          stat_block?: string | null
          wiki_entry_id?: number | null
        }
        Update: {
          category_id?: string
          description?: string | null
          id?: string
          image_url?: string | null
          name?: string
          sort?: number
          stat_block?: string | null
          wiki_entry_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "creatures_wiki_entry_id_fkey"
            columns: ["wiki_entry_id"]
            isOneToOne: true
            referencedRelation: "wiki_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creatures_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "bestiary_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          burden: number | null
          category: string | null
          contents: Json
          damage: string | null
          damage_type: string | null
          description: string | null
          harness: boolean
          free_manoeuvre: Database["public"]["Enums"]["manoeuvre"] | null
          id: string
          image_url: string | null
          kind: Database["public"]["Enums"]["item_kind"]
          min_fortune: Database["public"]["Enums"]["fortune"]
          name: string
          price_copper: number
          properties: string | null
          protection: number | null
          slots: Database["public"]["Enums"]["armour_slot"][] | null
          sort: number
        }
        Insert: {
          burden?: number | null
          category?: string | null
          contents?: Json
          damage?: string | null
          damage_type?: string | null
          description?: string | null
          harness?: boolean
          free_manoeuvre?: Database["public"]["Enums"]["manoeuvre"] | null
          id: string
          image_url?: string | null
          kind?: Database["public"]["Enums"]["item_kind"]
          min_fortune?: Database["public"]["Enums"]["fortune"]
          name: string
          price_copper?: number
          properties?: string | null
          protection?: number | null
          slots?: Database["public"]["Enums"]["armour_slot"][] | null
          sort?: number
        }
        Update: {
          burden?: number | null
          category?: string | null
          contents?: Json
          damage?: string | null
          damage_type?: string | null
          description?: string | null
          harness?: boolean
          free_manoeuvre?: Database["public"]["Enums"]["manoeuvre"] | null
          id?: string
          image_url?: string | null
          kind?: Database["public"]["Enums"]["item_kind"]
          min_fortune?: Database["public"]["Enums"]["fortune"]
          name?: string
          price_copper?: number
          properties?: string | null
          protection?: number | null
          slots?: Database["public"]["Enums"]["armour_slot"][] | null
          sort?: number
        }
        Relationships: []
      }
      journal_marks: {
        Row: {
          campaign_id: number
          character_id: number
          marks: Json
          page_key: string
          updated_at: string
        }
        Insert: {
          campaign_id: number
          character_id: number
          marks?: Json
          page_key: string
          updated_at?: string
        }
        Update: {
          campaign_id?: number
          character_id?: number
          marks?: Json
          page_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_marks_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_marks_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_note_categories: {
        Row: {
          campaign_id: number
          character_id: number
          created_at: string
          id: number
          name: string
        }
        Insert: {
          campaign_id: number
          character_id: number
          created_at?: string
          id?: never
          name: string
        }
        Update: {
          campaign_id?: number
          character_id?: number
          created_at?: string
          id?: never
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_note_categories_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_note_categories_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_notes: {
        Row: {
          body: string
          campaign_id: number
          category_id: number | null
          character_id: number
          created_at: string
          id: number
          title: string
          updated_at: string
        }
        Insert: {
          body?: string
          campaign_id: number
          category_id?: number | null
          character_id: number
          created_at?: string
          id?: never
          title?: string
          updated_at?: string
        }
        Update: {
          body?: string
          campaign_id?: number
          category_id?: number | null
          character_id?: number
          created_at?: string
          id?: never
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_notes_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "journal_note_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_notes_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_notes_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      language_relations: {
        Row: {
          language_id: string
          related_id: string
        }
        Insert: {
          language_id: string
          related_id: string
        }
        Update: {
          language_id?: string
          related_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "language_relations_language_id_fkey"
            columns: ["language_id"]
            isOneToOne: false
            referencedRelation: "languages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "language_relations_related_id_fkey"
            columns: ["related_id"]
            isOneToOne: false
            referencedRelation: "languages"
            referencedColumns: ["id"]
          },
        ]
      }
      languages: {
        Row: {
          description: string | null
          id: string
          learnable: boolean
          name: string
          sample: string | null
          sort: number
        }
        Insert: {
          description?: string | null
          id: string
          learnable?: boolean
          name: string
          sample?: string | null
          sort?: number
        }
        Update: {
          description?: string | null
          id?: string
          learnable?: boolean
          name?: string
          sample?: string | null
          sort?: number
        }
        Relationships: []
      }
      map_fog: {
        Row: {
          light: Json
          campaign_id: number
          enabled: boolean
          map_id: number
          ops: Json
          updated_at: string
          vision: boolean
          vision_radius: number
        }
        Insert: {
          light?: Json
          campaign_id: number
          enabled?: boolean
          map_id: number
          ops?: Json
          updated_at?: string
          vision?: boolean
          vision_radius?: number
        }
        Update: {
          light?: Json
          campaign_id?: number
          enabled?: boolean
          map_id?: number
          ops?: Json
          updated_at?: string
          vision?: boolean
          vision_radius?: number
        }
        Relationships: []
      }
      map_folders: {
        Row: {
          created_at: string
          id: number
          name: string
          owner: string
        }
        Insert: {
          created_at?: string
          id?: never
          name: string
          owner?: string
        }
        Update: {
          created_at?: string
          id?: never
          name?: string
          owner?: string
        }
        Relationships: []
      }
      map_tokens: {
        Row: {
          light: string | null
          campaign_id: number
          character_id: number | null
          color: string
          created_at: string
          hidden: boolean
          id: number
          image_url: string | null
          kind: string
          map_id: number
          name: string
          sight: boolean
          size: number
          speed: number
          x: number
          y: number
        }
        Insert: {
          light?: string | null
          campaign_id: number
          character_id?: number | null
          color?: string
          created_at?: string
          hidden?: boolean
          id?: never
          image_url?: string | null
          kind?: string
          map_id: number
          name: string
          sight?: boolean
          size?: number
          speed?: number
          x: number
          y: number
        }
        Update: {
          light?: string | null
          campaign_id?: number
          character_id?: number | null
          color?: string
          created_at?: string
          hidden?: boolean
          id?: never
          image_url?: string | null
          kind?: string
          map_id?: number
          name?: string
          sight?: boolean
          size?: number
          speed?: number
          x?: number
          y?: number
        }
        Relationships: []
      }
      map_templates: {
        Row: {
          angle: number
          campaign_id: number
          color: string
          created_at: string
          id: number
          label: string | null
          map_id: number
          owner: string
          secret: boolean
          shape: string
          size: number
          width: number
          x: number
          y: number
        }
        Insert: {
          angle?: number
          campaign_id: number
          color?: string
          created_at?: string
          id?: never
          label?: string | null
          map_id: number
          owner?: string
          secret?: boolean
          shape: string
          size: number
          width?: number
          x: number
          y: number
        }
        Update: {
          angle?: number
          campaign_id?: number
          color?: string
          created_at?: string
          id?: never
          label?: string | null
          map_id?: number
          owner?: string
          secret?: boolean
          shape?: string
          size?: number
          width?: number
          x?: number
          y?: number
        }
        Relationships: []
      }
      maps: {
        Row: {
          created_at: string
          folder_id: number | null
          grid_shown: boolean
          grid_size: number
          grid_x: number
          grid_y: number
          height: number
          id: number
          image_path: string
          name: string
          owner: string
          updated_at: string
          walls: Json
          width: number
        }
        Insert: {
          created_at?: string
          folder_id?: number | null
          grid_shown?: boolean
          grid_size?: number
          grid_x?: number
          grid_y?: number
          height: number
          id?: never
          image_path: string
          name: string
          owner?: string
          updated_at?: string
          walls?: Json
          width: number
        }
        Update: {
          created_at?: string
          folder_id?: number | null
          grid_shown?: boolean
          grid_size?: number
          grid_x?: number
          grid_y?: number
          height?: number
          id?: never
          image_path?: string
          name?: string
          owner?: string
          updated_at?: string
          walls?: Json
          width?: number
        }
        Relationships: []
      }
      perk_requirement_classes: {
        Row: {
          class_id: string
          requirement_id: number
        }
        Insert: {
          class_id: string
          requirement_id: number
        }
        Update: {
          class_id?: string
          requirement_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "perk_requirement_classes_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perk_requirement_classes_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "perk_requirements"
            referencedColumns: ["id"]
          },
        ]
      }
      perk_requirements: {
        Row: {
          id: number
          kind: Database["public"]["Enums"]["requirement_kind"]
          level: number | null
          perk_id: string
          required_perk_id: string | null
        }
        Insert: {
          id?: number
          kind: Database["public"]["Enums"]["requirement_kind"]
          level?: number | null
          perk_id: string
          required_perk_id?: string | null
        }
        Update: {
          id?: number
          kind?: Database["public"]["Enums"]["requirement_kind"]
          level?: number | null
          perk_id?: string
          required_perk_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "perk_requirements_perk_id_fkey"
            columns: ["perk_id"]
            isOneToOne: false
            referencedRelation: "perks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perk_requirements_required_perk_id_fkey"
            columns: ["required_perk_id"]
            isOneToOne: false
            referencedRelation: "perks"
            referencedColumns: ["id"]
          },
        ]
      }
      perks: {
        Row: {
          archetype: string | null
          area: string | null
          components:
            | Database["public"]["Enums"]["spell_component_type"][]
            | null
          cost_amount: number | null
          cost_resource: Database["public"]["Enums"]["cost_resource"] | null
          cost_unit: string | null
          damage: string | null
          damage_types: Database["public"]["Enums"]["damage_type"][] | null
          dual_with: string | null
          description: string | null
          duration: Database["public"]["Enums"]["spell_duration"] | null
          flavour: string | null
          id: string
          image_url: string | null
          notes: Json
          extra_costs: Json
          casting_time: string | null
          kind: Database["public"]["Enums"]["perk_kind"]
          material_note: string | null
          name: string
          race_id: string | null
          range: string | null
          school: Database["public"]["Enums"]["magic_school"] | null
        }
        Insert: {
          archetype?: string | null
          area?: string | null
          components?:
            | Database["public"]["Enums"]["spell_component_type"][]
            | null
          cost_amount?: number | null
          cost_resource?: Database["public"]["Enums"]["cost_resource"] | null
          cost_unit?: string | null
          damage?: string | null
          damage_types?: Database["public"]["Enums"]["damage_type"][] | null
          dual_with?: string | null
          description?: string | null
          duration?: Database["public"]["Enums"]["spell_duration"] | null
          flavour?: string | null
          id: string
          image_url?: string | null
          notes?: Json
          extra_costs?: Json
          casting_time?: string | null
          kind?: Database["public"]["Enums"]["perk_kind"]
          material_note?: string | null
          name: string
          race_id?: string | null
          range?: string | null
          school?: Database["public"]["Enums"]["magic_school"] | null
        }
        Update: {
          archetype?: string | null
          area?: string | null
          components?:
            | Database["public"]["Enums"]["spell_component_type"][]
            | null
          cost_amount?: number | null
          cost_resource?: Database["public"]["Enums"]["cost_resource"] | null
          cost_unit?: string | null
          damage?: string | null
          damage_types?: Database["public"]["Enums"]["damage_type"][] | null
          dual_with?: string | null
          description?: string | null
          duration?: Database["public"]["Enums"]["spell_duration"] | null
          flavour?: string | null
          id?: string
          image_url?: string | null
          notes?: Json
          extra_costs?: Json
          casting_time?: string | null
          kind?: Database["public"]["Enums"]["perk_kind"]
          material_note?: string | null
          name?: string
          race_id?: string | null
          range?: string | null
          school?: Database["public"]["Enums"]["magic_school"] | null
        }
        Relationships: [
          {
            foreignKeyName: "perks_race_id_fkey"
            columns: ["race_id"]
            isOneToOne: false
            referencedRelation: "races"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          alpha_notice_seen_at: string | null
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          role: Database["public"]["Enums"]["user_role"] | null
        }
        Insert: {
          alpha_notice_seen_at?: string | null
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          role?: Database["public"]["Enums"]["user_role"] | null
        }
        Update: {
          alpha_notice_seen_at?: string | null
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          role?: Database["public"]["Enums"]["user_role"] | null
        }
        Relationships: []
      }
      races: {
        Row: {
          blurb: string | null
          description: string | null
          id: string
          image_url: string | null
          language_id: string | null
          name: string
          plural: string | null
          sort: number
          speed: number
        }
        Insert: {
          blurb?: string | null
          description?: string | null
          id: string
          image_url?: string | null
          language_id?: string | null
          name: string
          plural?: string | null
          sort?: number
          speed?: number
        }
        Update: {
          blurb?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          language_id?: string | null
          name?: string
          plural?: string | null
          sort?: number
          speed?: number
        }
        Relationships: [
          {
            foreignKeyName: "races_language_id_fkey"
            columns: ["language_id"]
            isOneToOne: false
            referencedRelation: "languages"
            referencedColumns: ["id"]
          },
        ]
      }
      rulebook_chapters: {
        Row: {
          created_at: string
          id: string
          position: number
          title: string
        }
        Insert: {
          created_at?: string
          id?: string
          position?: number
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          position?: number
          title?: string
        }
        Relationships: []
      }
      rulebook_pages: {
        Row: {
          chapter_id: string
          content: string
          id: string
          intro: string | null
          position: number
          slug: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          chapter_id: string
          content?: string
          id?: string
          intro?: string | null
          position?: number
          slug: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          chapter_id?: string
          content?: string
          id?: string
          intro?: string | null
          position?: number
          slug?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rulebook_pages_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "rulebook_chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rulebook_pages_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      skills: {
        Row: {
          class_id: string
          description: string | null
          id: number
          is_unique: boolean
          name: string
          resource: Database["public"]["Enums"]["resource_pool"]
          sort: number
        }
        Insert: {
          class_id: string
          description?: string | null
          id?: number
          is_unique?: boolean
          name: string
          resource: Database["public"]["Enums"]["resource_pool"]
          sort?: number
        }
        Update: {
          class_id?: string
          description?: string | null
          id?: number
          is_unique?: boolean
          name?: string
          resource?: Database["public"]["Enums"]["resource_pool"]
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "skills_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      table_layouts: {
        Row: {
          campaign_id: number
          layout: Json
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: number
          layout: Json
          updated_at?: string
          user_id?: string
        }
        Update: {
          campaign_id?: number
          layout?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "table_layouts_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      traits: {
        Row: {
          approved_by: string | null
          created_at: string
          created_by: string | null
          description: string | null
          downside: string
          flavour: string | null
          id: number
          image_url: string | null
          is_custom: boolean
          name: string
          upside: string
        }
        Insert: {
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          downside: string
          flavour?: string | null
          id?: number
          image_url?: string | null
          is_custom?: boolean
          name: string
          upside: string
        }
        Update: {
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          downside?: string
          flavour?: string | null
          id?: number
          image_url?: string | null
          is_custom?: boolean
          name?: string
          upside?: string
        }
        Relationships: [
          {
            foreignKeyName: "traits_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "traits_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      adventures: {
        Row: {
          created_at: string
          dm: string
          holds_bestiary: boolean
          icon_url: string | null
          id: number
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dm?: string
          holds_bestiary?: boolean
          icon_url?: string | null
          id?: never
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          dm?: string
          holds_bestiary?: boolean
          icon_url?: string | null
          id?: never
          name?: string
          updated_at?: string
        }
        Relationships: []
      }

      wiki_entries: {
        Row: {
          adventure_id: number
          body: string
          category: Database["public"]["Enums"]["wiki_category"]
          created_at: string
          id: number
          image_url: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adventure_id: number
          body?: string
          category: Database["public"]["Enums"]["wiki_category"]
          created_at?: string
          id?: never
          image_url?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          adventure_id?: number
          body?: string
          category?: Database["public"]["Enums"]["wiki_category"]
          created_at?: string
          id?: never
          image_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wiki_entries_adventure_id_fkey"
            columns: ["adventure_id"]
            isOneToOne: false
            referencedRelation: "adventures"
            referencedColumns: ["id"]
          },
        ]
      }

      wiki_knowledge: {
        Row: {
          character_id: number
          created_at: string
          entry_id: number
        }
        ComputedFields: never
        Insert: {
          character_id: number
          created_at?: string
          entry_id: number
        }
        Update: {
          character_id?: number
          created_at?: string
          entry_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "wiki_knowledge_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wiki_knowledge_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "wiki_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      wiki_party_notes: {
        Row: {
          body: string
          campaign_id: number
          entry_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          campaign_id: number
          entry_id: number
          updated_at?: string
        }
        Update: {
          body?: string
          campaign_id?: number
          entry_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wiki_party_notes_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wiki_party_notes_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "wiki_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      wiki_reveals: {
        Row: {
          campaign_id: number
          created_at: string
          entry_id: number
          secret_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: number
          created_at?: string
          entry_id: number
          secret_id: string
        }
        Update: {
          campaign_id?: number
          created_at?: string
          entry_id?: number
          secret_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wiki_reveals_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wiki_reveals_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "wiki_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wiki_reveals_entry_id_secret_id_fkey"
            columns: ["entry_id", "secret_id"]
            isOneToOne: false
            referencedRelation: "wiki_secrets"
            referencedColumns: ["entry_id", "id"]
          },
        ]
      }
      wiki_secrets: {
        Row: {
          body: string
          entry_id: number
          id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          entry_id: number
          id: string
        }
        Update: {
          body?: string
          entry_id?: number
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wiki_secrets_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "wiki_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      wiki_stat_blocks: {
        Row: {
          body: string
          entry_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          entry_id: number
          updated_at?: string
        }
        Update: {
          body?: string
          entry_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wiki_stat_blocks_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "wiki_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      wiki_stat_states: {
        Row: {
          campaign_id: number
          entry_id: number
          state: Json
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: number
          entry_id: number
          state?: Json
          updated_at?: string
        }
        Update: {
          campaign_id?: number
          entry_id?: number
          state?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wiki_stat_states_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wiki_stat_states_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "wiki_entries"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      set_asset_nickname: { Args: { p_asset_id: number; p_nickname: string }; Returns: undefined }
      set_asset_state: { Args: { p_asset_id: number; p_state: Json }; Returns: undefined }
      dms_character: { Args: { cid: number }; Returns: boolean }
      can_read_wiki_entry: { Args: { eid: number }; Returns: boolean }
      runs_adventure: { Args: { aid: number }; Returns: boolean }
      runs_entry: { Args: { eid: number }; Returns: boolean }
      runs_entry_at: { Args: { eid: number; cid: number }; Returns: boolean }
      sees_character_knowledge: { Args: { cid: number }; Returns: boolean }
      is_admin: { Args: never; Returns: boolean }
      can_see_map: { Args: { p_campaign_id: number }; Returns: boolean }
      is_campaign_member: { Args: { cid: number }; Returns: boolean }
      my_role: {
        Args: never
        Returns: Database["public"]["Enums"]["user_role"]
      }
      can_dress_character: { Args: { p_character_id: number }; Returns: boolean }
      set_character_picture: {
        Args: { p_character_id: number; p_kind: string; p_url: string | null }
        Returns: undefined
      }
      move_map_token: {
        Args: { p_token_id: number; p_x: number; p_y: number }
        Returns: undefined
      }
      list_users: {
        Args: never
        Returns: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          email: string
          id: string
          role: Database["public"]["Enums"]["user_role"]
        }[]
      }
      owns_seat: {
        Args: { p_campaign_id: number; p_character_id: number }
        Returns: boolean
      }
      set_signup_password: {
        Args: { p_password: string }
        Returns: undefined
      }
      signup_password_set_at: { Args: never; Returns: string | null }
      set_user_role: {
        Args: {
          p_role: Database["public"]["Enums"]["user_role"]
          p_user: string
        }
        Returns: undefined
      }
      grant_level: {
        Args: { p_campaign_id: number; p_character_id: number; p_reason?: string }
        Returns: undefined
      }
      revoke_level: {
        Args: { p_grant_id: number }
        Returns: undefined
      }
      delete_character: { Args: { p_character_id: number }; Returns: undefined }
      restore_character: { Args: { p_character_id: number }; Returns: undefined }
      transfer_character: {
        Args: { p_character_id: number; p_new_owner: string }
        Returns: undefined
      }
      set_campaign_character: {
        Args: { p_campaign_id: number; p_character_id: number | null }
        Returns: undefined
      }
      can_play: {
        Args: { p_campaign_id: number; p_character_id: number }
        Returns: boolean
      }
      set_character_purse: {
        Args: { p_character_id: number; p_coins_copper?: number; p_material?: number }
        Returns: undefined
      }
      set_player_settings: {
        Args: { p_campaign_id: number; p_settings: Json }
        Returns: Json
      }
      set_merit_points: {
        Args: { p_campaign_player_id: number; p_points: number }
        Returns: undefined
      }
      save_character_build: {
        Args: {
          p_background_id?: string
          p_backstory?: string
          p_body: number
          p_character_id?: number
          p_charisma: number
          p_classes: Json
          p_arms_picks?: Json
          p_equipment_picks: Json
          p_fortunes?: Json
          p_items: Json
          p_languages: Json
          p_level: number
          p_name: string
          p_perks: Json
          p_race_id?: string
          p_soul: number
          p_start_level: number
          p_traits: Json
        }
        Returns: number
      }
    }
    Enums: {
      wiki_category:
        | "location"
        | "country"
        | "person"
        | "bestiary"
        | "item"
        | "custom"
        | "event"
        | "book"
      class_magic: "dormant" | "awakened" | "latent"
      class_rank: "basic" | "advanced" | "mighty"
      cost_resource:
        | "body"
        | "soul"
        | "charisma"
        | "material"
        | "coin"
        | "body_scar"
        | "soul_scar"
        | "charisma_scar"
      damage_type:
        | "fire"
        | "ice"
        | "lightning"
        | "poison"
        | "psychic"
        | "necrotic"
        | "radiant"
        | "force"
        | "thunder"
        | "acid"
        | "piercing"
        | "slashing"
        | "bludgeoning"
      armour_slot: "under" | "body" | "head" | "arms" | "legs"
      fortune: "poor" | "commoner" | "fortunate"
      item_kind: "weapon" | "armour" | "shield" | "clothing" | "tool" | "gear"
      manoeuvre:
        | "precise"
        | "mighty"
        | "cunning"
        | "quick"
        | "defense"
        | "widespread"
      perk_kind: "perk" | "spell" | "racial" | "aspect"
      requirement_kind:
        | "class_level"
        | "class_levels_all"
        | "class_levels_sum"
        | "has_perk"
        | "has_aspect"
      magic_school:
        | "divination"
        | "scrying"
        | "abjuration"
        | "conjuration"
        | "enchantment"
        | "evocation"
        | "illusion"
        | "necromancy"
        | "transmutation"
        | "pyromancy"
        | "aeromancy"
        | "hydromancy"
        | "geomancy"
        | "plant"
        | "animal"
      resource_pool: "body" | "soul" | "charisma"
      spell_component_type: "verbal" | "somatic" | "material"
      spell_duration:
        | "instantaneous"
        | "short"
        | "long"
        | "concentration"
        | "combat"
        | "will"
      user_role: "player" | "dm" | "admin"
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
      wiki_category: ["location", "country", "person", "bestiary", "item", "custom", "event", "book"],
      class_magic: ["dormant", "awakened", "latent"],
      class_rank: ["basic", "advanced", "mighty"],
      cost_resource: ["body", "soul", "charisma", "material", "coin", "body_scar", "soul_scar", "charisma_scar"],
      damage_type: [
        "fire",
        "ice",
        "lightning",
        "poison",
        "psychic",
        "necrotic",
        "radiant",
        "force",
        "thunder",
        "acid",
        "piercing",
        "slashing",
        "bludgeoning",
      ],
      armour_slot: ["under", "body", "head", "arms", "legs"],
      fortune: ["poor", "commoner", "fortunate"],
      item_kind: ["weapon", "armour", "shield", "clothing", "tool", "gear"],
      manoeuvre: [
        "precise",
        "mighty",
        "cunning",
        "quick",
        "defense",
        "widespread",
      ],
      perk_kind: ["perk", "spell", "racial", "aspect"],
      requirement_kind: [
        "class_level",
        "class_levels_all",
        "class_levels_sum",
        "has_perk",
        "has_aspect",
      ],
      magic_school: [
        "divination",
        "scrying",
        "abjuration",
        "conjuration",
        "enchantment",
        "evocation",
        "illusion",
        "necromancy",
        "transmutation",
        "pyromancy",
        "aeromancy",
        "hydromancy",
        "geomancy",
        "plant",
        "animal",
      ],
      resource_pool: ["body", "soul", "charisma"],
      spell_component_type: ["verbal", "somatic", "material"],
      spell_duration: [
        "instantaneous",
        "short",
        "long",
        "concentration",
        "combat",
        "will",
      ],
      user_role: ["player", "dm", "admin"],
    },
  },
} as const
