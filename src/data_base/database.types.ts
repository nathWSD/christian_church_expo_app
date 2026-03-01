export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          user_id: string
          created_at: string
          username: string
          full_name: string
          role: string
          domains: string[] // It's text[] in SQL
          email: string
        }
        Insert: {
          user_id?: string
          created_at?: string
          username: string
          full_name: string
          role?: string
          domains?: string[]
          email: string
        }
        Update: {
          user_id?: string
          created_at?: string
          username?: string
          full_name?: string
          role?: string
          domains?: string[]
          email?: string
        }
      }
      bibles: {
        Row: {
          bible_id: string
          created_at: string
          language: string
          content_json: Json
          description: string
          bible_name: string
        }
        Insert: {
          bible_id?: string
          created_at?: string
          language: string
          content_json: Json
          description: string
          bible_name: string
        }
        Update: {
          bible_id?: string
          created_at?: string
          language?: string
          content_json?: Json
          description?: string
          bible_name?: string
        }
      }
      courses: {
        Row: {
          course_id: string
          created_at: string
          course_name: string | null
          title: string | null
          file_type: string | null
          file_url: string | null
          admin_user_id: string | null
          content_json: Json | null
        }
        Insert: {
          course_id?: string
          created_at?: string
          course_name?: string | null
          title?: string | null
          file_type?: string | null
          file_url?: string | null
          admin_user_id?: string | null
          content_json?: Json | null
        }
        Update: {
          course_id?: string
          created_at?: string
          course_name?: string | null
          title?: string | null
          file_type?: string | null
          file_url?: string | null
          admin_user_id?: string | null
          content_json?: Json | null
        }
      }
      messages: {
        Row: {
          message_id: string
          created_at: string
          sender_id: string
          sender_name: string
          content: {
            text?: string;
            attachments?: Array<{
              url: string;
              type: 'image' | 'video' | 'audio' | 'pdf' | 'file';
              name: string;
            }>;
          }; 
          domain: string
          targets: string // SQL says 'text', but logic implies JSON array. 
                          // If you store "['admin']" as string, keep string. 
                          // If you store real json, change SQL to jsonb.
          type: string
          role: string
        }
        Insert: {
          message_id?: string
          created_at?: string
          sender_id?: string
          sender_name: string
          content:{
            text?: string;
            attachments?: Array<{
              url: string;
              type: 'image' | 'video' | 'audio' | 'pdf' | 'file';
              name: string;
            }>;
          }; 
          domain: string
          targets: string
          type: string
          role: string
        }
        Update: {
          message_id?: string
          created_at?: string
          sender_id?: string
          sender_name?: string
          content?:{
            text?: string;
            attachments?: Array<{
              url: string;
              type: 'image' | 'video' | 'audio' | 'pdf' | 'file';
              name: string;
            }>;
          }; 
          domain?: string
          targets?: string
          type?: string
          role?: string
        }
      }
    }
  }
}