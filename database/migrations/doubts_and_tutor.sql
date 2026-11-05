-- Doubts (student questions answered by a teacher/admin) and Ask AI chat history.

CREATE TABLE public.doubts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    class_level INTEGER NOT NULL CHECK (class_level IN (10, 12)),
    subject_id TEXT NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
    text TEXT NOT NULL CHECK (char_length(trim(text)) BETWEEN 10 AND 600),
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered')),
    answer TEXT,
    answered_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT TIMEZONE('utc'::text, NOW()),
    answered_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_doubts_student_created ON public.doubts(student_id, created_at DESC);
CREATE INDEX idx_doubts_status ON public.doubts(status, created_at DESC);

CREATE TABLE public.tutor_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    class_level INTEGER NOT NULL DEFAULT 10 CHECK (class_level IN (10, 12)),
    role TEXT NOT NULL CHECK (role IN ('student', 'tutor')),
    text TEXT NOT NULL,
    matched BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Also serves the rate-limit query (student messages in the last 10 minutes).
CREATE INDEX idx_tutor_messages_student_created ON public.tutor_messages(student_id, created_at DESC);
