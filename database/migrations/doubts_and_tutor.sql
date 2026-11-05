-- Migration: Doubts and Tutor Messages Schema Alignment & Production RLS
-- Target tables: public.doubts, public.tutor_messages

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- 1. DOUBTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.doubts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    subject TEXT NOT NULL,
    chapter TEXT,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'closed', 'answered')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Idempotent schema reconciliation for preexisting tables
DO $$
BEGIN
    -- Add columns if missing from older schemas
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'doubts' AND column_name = 'title') THEN
        ALTER TABLE public.doubts ADD COLUMN title TEXT NOT NULL DEFAULT 'Untitled Doubt';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'doubts' AND column_name = 'description') THEN
        ALTER TABLE public.doubts ADD COLUMN description TEXT DEFAULT '';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'doubts' AND column_name = 'subject') THEN
        ALTER TABLE public.doubts ADD COLUMN subject TEXT NOT NULL DEFAULT 'General';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'doubts' AND column_name = 'chapter') THEN
        ALTER TABLE public.doubts ADD COLUMN chapter TEXT;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_doubts_student_created
    ON public.doubts(student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_doubts_status
    ON public.doubts(status);

-- ============================================================================
-- 2. TUTOR_MESSAGES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tutor_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    doubt_id UUID REFERENCES public.doubts(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Idempotent migration from previous prototype columns (text -> content, student/tutor -> user/assistant)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'tutor_messages' AND column_name = 'text') THEN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'tutor_messages' AND column_name = 'content') THEN
            ALTER TABLE public.tutor_messages RENAME COLUMN text TO content;
        END IF;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'tutor_messages' AND column_name = 'doubt_id') THEN
        ALTER TABLE public.tutor_messages ADD COLUMN doubt_id UUID REFERENCES public.doubts(id) ON DELETE CASCADE;
    END IF;

    -- Update legacy roles if present
    UPDATE public.tutor_messages SET role = 'user' WHERE role = 'student';
    UPDATE public.tutor_messages SET role = 'assistant' WHERE role = 'tutor';

    -- Re-apply role check constraint
    ALTER TABLE public.tutor_messages DROP CONSTRAINT IF EXISTS tutor_messages_role_check;
    ALTER TABLE public.tutor_messages ADD CONSTRAINT tutor_messages_role_check CHECK (role IN ('user', 'assistant'));
END $$;

CREATE INDEX IF NOT EXISTS idx_tutor_messages_student_created
    ON public.tutor_messages(student_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_tutor_messages_doubt_session
    ON public.tutor_messages(doubt_id, created_at ASC);

-- ============================================================================
-- 3. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.doubts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tutor_messages ENABLE ROW LEVEL SECURITY;

-- Clean existing policies to prevent duplicate collision
DROP POLICY IF EXISTS "Students can view own doubts" ON public.doubts;
DROP POLICY IF EXISTS "Students can insert own doubts" ON public.doubts;
DROP POLICY IF EXISTS "Students can update own doubts" ON public.doubts;
DROP POLICY IF EXISTS "Students can delete own doubts" ON public.doubts;

DROP POLICY IF EXISTS "Students can view own tutor messages" ON public.tutor_messages;
DROP POLICY IF EXISTS "Students can insert own tutor messages" ON public.tutor_messages;
DROP POLICY IF EXISTS "Students can delete own tutor messages" ON public.tutor_messages;

-- DOUBTS POLICIES:
-- 1. SELECT: Students can read only their own doubts; Admins can review all
CREATE POLICY "Students can view own doubts"
    ON public.doubts FOR SELECT
    TO authenticated
    USING (auth.uid() = student_id OR public.is_admin());

-- 2. INSERT: Students can insert their own doubts only
CREATE POLICY "Students can insert own doubts"
    ON public.doubts FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = student_id);

-- 3. UPDATE: Students can update their own doubts; Admins can update status/resolution
CREATE POLICY "Students can update own doubts"
    ON public.doubts FOR UPDATE
    TO authenticated
    USING (auth.uid() = student_id OR public.is_admin())
    WITH CHECK (auth.uid() = student_id OR public.is_admin());

-- 4. DELETE: Students can delete their own doubts
CREATE POLICY "Students can delete own doubts"
    ON public.doubts FOR DELETE
    TO authenticated
    USING (auth.uid() = student_id OR public.is_admin());

-- TUTOR_MESSAGES POLICIES:
-- 1. SELECT: Students can read their own message sessions
CREATE POLICY "Students can view own tutor messages"
    ON public.tutor_messages FOR SELECT
    TO authenticated
    USING (auth.uid() = student_id OR public.is_admin());

-- 2. INSERT: Authenticated students can append messages to their history
CREATE POLICY "Students can insert own tutor messages"
    ON public.tutor_messages FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = student_id);

-- 3. DELETE: Students can clear their own chat history
CREATE POLICY "Students can delete own tutor messages"
    ON public.tutor_messages FOR DELETE
    TO authenticated
    USING (auth.uid() = student_id);