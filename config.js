// RentVault Supabase Configuration

const SUPABASE_URL = "https://drojbhruldvznorlazjq.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_MqQQYrd839V27nVB08lnvg_x17zRo8A";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);
