-- Minimum syllabus rows so doubts.subject_id (a foreign key) has something to point at.
-- Mirrors frontend/src/data/content.ts. Safe to run more than once.
INSERT INTO public.subjects (id, class_level, name) VALUES
    ('maths-10', 10, 'Maths'),
    ('science-10', 10, 'Science')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.chapters (id, subject_id, name, display_order) VALUES
    ('linear-equations', 'maths-10', 'Linear equations', 1),
    ('arithmetic-progressions', 'maths-10', 'Arithmetic progressions', 2),
    ('quadratic-equations', 'maths-10', 'Quadratic equations', 3),
    ('life-processes', 'science-10', 'Life processes', 1),
    ('light', 'science-10', 'Light, reflection and refraction', 2)
ON CONFLICT (id) DO NOTHING;
