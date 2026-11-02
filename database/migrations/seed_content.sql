-- 1. SEED SUBJECTS
INSERT INTO public.subjects (id, class_level, name) VALUES
('maths-10', 10, 'Mathematics'),
('science-10', 10, 'Science')
ON CONFLICT (id) DO NOTHING;

-- 2. SEED CHAPTERS
INSERT INTO public.chapters (id, subject_id, name, display_order) VALUES
('linear-equations', 'maths-10', 'Linear Equations in Two Variables', 1),
('quadratic-equations', 'maths-10', 'Quadratic Equations', 2),
('arithmetic-progressions', 'maths-10', 'Arithmetic Progressions', 3),
('life-processes', 'science-10', 'Life Processes', 1),
('light', 'science-10', 'Light - Reflection and Refraction', 2)
ON CONFLICT (id) DO NOTHING;

-- 3. SEED QUESTIONS & HIDDEN ANSWER KEYS
-- Question 1: Quadratic Equations MCQ
WITH q1 AS (
    INSERT INTO public.questions (
        id, class_level, subject_id, chapter_id, type, text, marks, options, source_year, source_label
    ) VALUES (
        '11111111-1111-1111-1111-111111111111',
        10,
        'maths-10',
        'quadratic-equations',
        'mcq',
        'What is the nature of roots for the quadratic equation 2x^2 - 4x + 3 = 0?',
        1,
        '["Two distinct real roots", "Two equal real roots", "No real roots", "More than two real roots"]'::jsonb,
        2023,
        'verified-pyq'
    )
    ON CONFLICT (id) DO UPDATE SET text = EXCLUDED.text
    RETURNING id
)
INSERT INTO public.question_answers (question_id, correct_option_index, sample_answer, explanation)
VALUES (
    '11111111-1111-1111-1111-111111111111',
    2,
    'No real roots',
    'The discriminant D = b^2 - 4ac = (-4)^2 - 4(2)(3) = 16 - 24 = -8. Since D < 0, there are no real roots.'
)
ON CONFLICT (question_id) DO NOTHING;

-- Question 2: Short-answer Question with Keyword Matching
WITH q2 AS (
    INSERT INTO public.questions (
        id, class_level, subject_id, chapter_id, type, text, marks, options, source_year, source_label
    ) VALUES (
        '33333333-3333-3333-3333-333333333333',
        10,
        'maths-10',
        'quadratic-equations',
        'short-answer',
        'State the condition under which a quadratic equation ax^2 + bx + c = 0 has two equal real roots.',
        2,
        '[]'::jsonb,
        2022,
        'verified-pyq'
    )
    ON CONFLICT (id) DO UPDATE SET text = EXCLUDED.text
    RETURNING id
)
INSERT INTO public.question_answers (question_id, keywords, sample_answer, explanation)
VALUES (
    '33333333-3333-3333-3333-333333333333',
    '["discriminant", "zero"]'::jsonb,
    'The discriminant must be equal to zero (b^2 - 4ac = 0).',
    'Equal real roots occur precisely when the discriminant D = b^2 - 4ac = 0.'
)
ON CONFLICT (question_id) DO NOTHING;

-- 4. SEED A TIMED MOCK TEST
INSERT INTO public.tests (id, title, class_level, subject_id, type, duration_minutes, is_published)
VALUES (
    '22222222-2222-2222-2222-222222222222',
    'Class 10 Maths: Quadratic Equations Diagnostic Check',
    10,
    'maths-10',
    'mock',
    15,
    true
)
ON CONFLICT (id) DO NOTHING;

-- Map Both Questions to the Test
INSERT INTO public.test_questions (test_id, question_id, question_order) VALUES
('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 1),
('22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333', 2)
ON CONFLICT DO NOTHING;