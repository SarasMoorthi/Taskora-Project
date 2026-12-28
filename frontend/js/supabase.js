
import { createClient } from '@supabase/supabase-js';

// Read Supabase settings from the .env file
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Create a connection to Supabase
export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

console.log("Taskora Supabase client initialized!");
