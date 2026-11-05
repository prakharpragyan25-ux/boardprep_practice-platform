-- 1. ENABLE RLS ON ALL TABLES
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempt_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doubts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tutor_messages ENABLE ROW LEVEL SECURITY;

-- 2. HELPER FUNCTION: Check if logged-in user is an admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. POLICIES: PROFILES
-- Students can read their own profile; admins can read all
CREATE POLICY "Users can read own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id OR public.is_admin());

-- Students can update only their full_name and class_level (NOT role)
CREATE POLICY "Users can update own basic profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (
        auth.uid() = id 
        AND role = (SELECT role FROM public.profiles WHERE id = auth.uid())
    );

-- 4. POLICIES: SYLLABUS & CONTENT (Subjects, Chapters, Questions, Tests)
-- All signed-in students can view curriculum items
CREATE POLICY "Authenticated users can read subjects"
    ON public.subjects FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Authenticated users can read chapters"
    ON public.chapters FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Authenticated users can read published tests"
    ON public.tests FOR SELECT
    TO authenticated
    USING (is_published = true OR public.is_admin());

CREATE POLICY "Authenticated users can read test questions"
    ON public.test_questions FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Authenticated users can read questions"
    ON public.questions FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Authenticated users can read daily questions"
    ON public.daily_questions FOR SELECT
    TO authenticated
    USING (true);

-- 5. CRITICAL POLICY: QUESTION_ANSWERS (ANSWER KEYS)
-- Note: NO select policy for regular authenticated students.
-- Only admins can read answer keys directly over the API.
-- Backend scoring runs as SECURITY DEFINER or service_role.
CREATE POLICY "Only admins can view answer keys"
    ON public.question_answers FOR ALL
    TO authenticated
    USING (public.is_admin());

-- 6. POLICIES: STUDENT ATTEMPTS & PROGRESS
-- Students can only view their own test attempts
CREATE POLICY "Students can read own test attempts"
    ON public.test_attempts FOR SELECT
    TO authenticated
    USING (auth.uid() = student_id OR public.is_admin());

CREATE POLICY "Students can read own attempt answers"
    ON public.attempt_answers FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.test_attempts
            WHERE id = attempt_answers.attempt_id
            AND student_id = auth.uid()
        ) OR public.is_admin()
    );

-- Test progress: Students can read, save, and update their own progress
CREATE POLICY "Students can manage own test progress"
    ON public.test_progress FOR ALL
    TO authenticated
    USING (auth.uid() = student_id)
    WITH CHECK (auth.uid() = student_id);

-- Daily attempts: Students can read and insert their own daily question attempts
CREATE POLICY "Students can manage own daily attempts"
    ON public.daily_attempts FOR ALL
    TO authenticated
    USING (auth.uid() = student_id)
    WITH CHECK (auth.uid() = student_id);

-- 7. POLICIES: DOUBTS
-- Students see, create and delete only their own doubts; a new doubt must start open and unanswered.
CREATE POLICY "Students can read own doubts"
    ON public.doubts FOR SELECT
    TO authenticated
    USING (auth.uid() = student_id OR public.is_admin());

CREATE POLICY "Students can create own doubts"
    ON public.doubts FOR INSERT
    TO authenticated
    WITH CHECK (
        auth.uid() = student_id
        AND status = 'open'
        AND answer IS NULL
        AND answered_by IS NULL
        AND answered_at IS NULL
    );

CREATE POLICY "Students can delete own doubts"
    ON public.doubts FOR DELETE
    TO authenticated
    USING (auth.uid() = student_id);

-- Only admins/teachers may answer. RLS cannot limit columns, so the grants below do.
CREATE POLICY "Admins can answer doubts"
    ON public.doubts FOR UPDATE
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

REVOKE UPDATE ON public.doubts FROM authenticated;
GRANT UPDATE (status, answer, answered_by, answered_at) ON public.doubts TO authenticated;

-- 8. POLICIES: TUTOR CHAT HISTORY
CREATE POLICY "Students can read own tutor messages"
    ON public.tutor_messages FOR SELECT
    TO authenticated
    USING (auth.uid() = student_id);

CREATE POLICY "Students can create own tutor messages"
    ON public.tutor_messages FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = student_id);

CREATE POLICY "Students can delete own tutor messages"
    ON public.tutor_messages FOR DELETE
    TO authenticated
    USING (auth.uid() = student_id);
