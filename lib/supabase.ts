import { createClient } from '@supabase/supabase-js';
import 'react-native-url-polyfill/auto';

const supabaseUrl = 'https://blynxkqgzdqpbbcujycd.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJseW54a3FnemRxcGJiY3VqeWNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwNzQxNDMsImV4cCI6MjA5MzY1MDE0M30.bV2Ku-sL1GQbfopAZXdM0aOzCbzNO5NDyPfnU2fkZ7w';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);