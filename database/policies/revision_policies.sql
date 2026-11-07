-- Storage policy allowing students to read revision cheat sheets from REVISION_SHEETS and revision_sheets
CREATE POLICY "Allow read access for REVISION_SHEETS"
ON storage.objects
FOR SELECT
TO authenticated, anon
USING (bucket_id IN ('REVISION_SHEETS', 'revision_sheets', 'PYQS', 'revision', 'cheat-sheets'));
