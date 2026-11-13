-- ============================================================================
-- STANDALONE SEED SCRIPT: ADD TEACHER
-- ============================================================================
-- Run this in your Supabase SQL Editor.
-- This script:
--   1. Ensures 'profiles' table allows role = 'teacher' & class_level = NULL
--   2. Ensures 'profiles' has email and reg_no columns
--   3. Inserts/updates the teacher in auth.users and public.profiles
--   4. Updates can_sign_in(p_email, p_reg_no) so login succeeds
-- Safe to run multiple times (idempotent).
-- ============================================================================

-- Step 1: Ensure profiles table schema allows 'teacher' role & null class_level
DO $$
BEGIN
    -- Allow 'teacher' in role check constraint
    ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check 
        CHECK (role IN ('student', 'teacher', 'admin'));

    -- Allow NULL for class_level (only enforce 10 or 12 when not null)
    ALTER TABLE public.profiles ALTER COLUMN class_level DROP NOT NULL;
    ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_class_level_check;
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_class_level_check 
        CHECK (class_level IS NULL OR class_level IN (10, 12));

    -- Ensure reg_no column exists on profiles
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'reg_no'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN reg_no TEXT;
    END IF;

    -- Ensure email column exists on profiles (for direct lookups)
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'email'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN email TEXT;
    END IF;
END $$;


-- Step 2: Insert or update the Teacher account in auth.users and public.profiles
DO $$
DECLARE
    -- ========================================================================
    -- CONFIGURE TEACHER CREDENTIALS HERE:
    -- ========================================================================
    v_email     TEXT := 'claudebane06@gmail.com';
    v_full_name TEXT := 'Ananya Sharma';
    v_reg_no    TEXT := 'TCH001';
    v_user_id   UUID;
BEGIN
    -- Standardize email to lower case and trimmed
    v_email  := LOWER(TRIM(v_email));
    v_reg_no := TRIM(v_reg_no);

    -- Check if user already exists in auth.users
    SELECT id INTO v_user_id FROM auth.users WHERE LOWER(TRIM(email)) = v_email;

    -- If not present in auth.users, create the auth user
    IF v_user_id IS NULL THEN
        v_user_id := gen_random_uuid();
        INSERT INTO auth.users (
            id,
            instance_id,
            aud,
            role,
            email,
            encrypted_password,
            email_confirmed_at,
            raw_app_meta_data,
            raw_user_meta_data,
            created_at,
            updated_at
        ) VALUES (
            v_user_id,
            '00000000-0000-0000-0000-000000000000',
            'authenticated',
            'authenticated',
            v_email,
            crypt('TeacherPass@123', gen_salt('bf')),
            NOW(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            jsonb_build_object('full_name', v_full_name, 'role', 'teacher', 'reg_no', v_reg_no),
            NOW(),
            NOW()
        );
    ELSE
        -- Update existing auth user confirmed timestamp
        UPDATE auth.users
        SET email_confirmed_at = COALESCE(email_confirmed_at, NOW()),
            raw_user_meta_data = jsonb_build_object('full_name', v_full_name, 'role', 'teacher', 'reg_no', v_reg_no),
            updated_at = NOW()
        WHERE id = v_user_id;
    END IF;

    -- Upsert the teacher profile in public.profiles:
    -- role = 'teacher', class_level = NULL
    INSERT INTO public.profiles (
        id,
        full_name,
        email,
        role,
        class_level,
        reg_no,
        created_at,
        updated_at
    ) VALUES (
        v_user_id,
        v_full_name,
        v_email,
        'teacher',
        NULL,           -- Class for Teacher is strictly set to NULL
        v_reg_no,
        NOW(),
        NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
        full_name   = EXCLUDED.full_name,
        email       = EXCLUDED.email,
        role        = 'teacher',
        class_level = NULL,  -- Ensure class is set to NULL if previously set
        reg_no      = EXCLUDED.reg_no,
        updated_at  = NOW();

    RAISE NOTICE '-------------------------------------------------------';
    RAISE NOTICE 'Teacher successfully seeded!';
    RAISE NOTICE 'Email:       %', v_email;
    RAISE NOTICE 'Reg Number:  %', v_reg_no;
    RAISE NOTICE 'Role:        teacher';
    RAISE NOTICE 'Class Level: NULL';
    RAISE NOTICE 'User ID:     %', v_user_id;
    RAISE NOTICE '-------------------------------------------------------';
END $$;


-- Step 3: Define / update can_sign_in to verify both students and teachers
-- Handles trimming and case-insensitivity on both email and registration number
CREATE OR REPLACE FUNCTION public.can_sign_in(p_email TEXT, p_reg_no TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM public.profiles p
        LEFT JOIN auth.users u ON u.id = p.id
        WHERE LOWER(TRIM(COALESCE(p.email, u.email, ''))) = LOWER(TRIM(p_email))
          AND (
              p.reg_no IS NULL 
              OR LOWER(TRIM(p.reg_no)) = LOWER(TRIM(p_reg_no))
          )
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execution to anon and authenticated roles for sign-in
GRANT EXECUTE ON FUNCTION public.can_sign_in(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.can_sign_in(TEXT, TEXT) TO authenticated;

-- Step 4: Verification query to confirm the teacher's credentials
SELECT 
    p.id,
    COALESCE(p.email, u.email) AS email,
    p.full_name,
    p.role,
    p.class_level,
    p.reg_no,
    public.can_sign_in(COALESCE(p.email, u.email), p.reg_no) AS can_sign_in_test
FROM public.profiles p
LEFT JOIN auth.users u ON u.id = p.id
WHERE p.role = 'teacher';
