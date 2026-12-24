UPDATE citizens SET walking_sprite = 'hazz'
WHERE id = (
  SELECT min(id) FROM citizens
  WHERE role = 'notable' AND draft = 0 AND status <> 'dead'
    AND lower(trim(first_name)) = 'hazz' AND lower(trim(last_name)) = 'yorrum'
  HAVING count(*) = 1
)
AND walking_sprite IS NULL
AND NOT EXISTS (SELECT 1 FROM citizens WHERE walking_sprite = 'hazz');
