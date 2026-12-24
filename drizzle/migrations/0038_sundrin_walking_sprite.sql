UPDATE citizens SET walking_sprite = 'sundrin'
WHERE id = (
  SELECT min(id) FROM citizens
  WHERE role = 'notable' AND draft = 0
    AND lower(trim(first_name)) = 'sundrin' AND lower(trim(last_name)) = 'glowtail'
  HAVING count(*) = 1
)
AND walking_sprite IS NULL
AND NOT EXISTS (SELECT 1 FROM citizens WHERE walking_sprite = 'sundrin');
