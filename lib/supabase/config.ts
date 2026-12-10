// The publishable key is designed to be public: the database's Row Level Security rules protect the data.
// NEVER put the secret ("service_role") key anywhere in this project's code.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://xwotbwafpitxaftqhfzx.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_Dw4AJiNTP0ObzhD-yOxs8Q_hm7-_HJI";
