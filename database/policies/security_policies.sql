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

-- 2. HELPER FUNCTIONS: Check if logged-in user is an admin or teacher
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_teacher_or_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role IN ('teacher', 'admin')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. POLICIES: PROFILES
-- Students can read their own profile; teachers and admins can read all
CREATE POLICY "Users can read own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id OR public.is_teacher_or_admin());

-- Students can update only their full_name and class_level (NOT role)
CREATE POLICY "Users can update own basic profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (
        auth.uid() = id 
        AND role = (SELECT role FROM public.profiles WHERE id = auth.uid())
    );

-- 4. POLICIES: SYLLABUS & CONTENT (Subjects, Chapters, Questions, Tests)
-- All signed-in users can view curriculum items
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
    USING (is_published = true OR public.is_teacher_or_admin());

CREATE POLICY "Teachers and admins can manage tests"
    ON public.tests FOR ALL
    TO authenticated
    USING (public.is_teacher_or_admin())
    WITH CHECK (public.is_teacher_or_admin());

CREATE POLICY "Authenticated users can read test questions"
    ON public.test_questions FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Teachers and admins can manage test questions"
    ON public.test_questions FOR ALL
    TO authenticated
    USING (public.is_teacher_or_admin())
    WITH CHECK (public.is_teacher_or_admin());

CREATE POLICY "Authenticated users can read questions"
    ON public.questions FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Teachers and admins can manage questions"
    ON public.questions FOR ALL
    TO authenticated
    USING (public.is_teacher_or_admin())
    WITH CHECK (public.is_teacher_or_admin());

CREATE POLICY "Authenticated users can read daily questions"
    ON public.daily_questions FOR SELECT
    TO authenticated
    USING (true);

-- 5. CRITICAL POLICY: QUESTION_ANSWERS (ANSWER KEYS)
-- Note: NO select policy for regular authenticated students.
-- Only teachers and admins can read/write answer keys directly over the API.
-- Backend scoring runs as SECURITY DEFINER or service_role.
CREATE POLICY "Only admins can view answer keys"
    ON public.question_answers FOR ALL
    TO authenticated
    USING (public.is_teacher_or_admin())
    WITH CHECK (public.is_teacher_or_admin());

-- 6. POLICIES: STUDENT ATTEMPTS & PROGRESS
-- Students can only view their own test attempts; teachers/admins can view all
CREATE POLICY "Students can read own test attempts"
    ON public.test_attempts FOR SELECT
    TO authenticated
    USING (auth.uid() = student_id OR public.is_teacher_or_admin());

CREATE POLICY "Students can read own attempt answers"
    ON public.attempt_answers FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.test_attempts
            WHERE id = attempt_answers.attempt_id
            AND student_id = auth.uid()
        ) OR public.is_teacher_or_admin()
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