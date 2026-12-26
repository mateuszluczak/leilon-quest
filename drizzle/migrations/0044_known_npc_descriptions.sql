-- Only fill missing translations of known descriptions. Keep campaign edits.
UPDATE citizens SET description_pl = CASE description
  WHEN 'Young, but sturdy dwarf. Everyone in the city listens to her.' THEN 'Młoda, ale krzepka krasnoludka. W mieście każdy liczy się z jej zdaniem.'
  WHEN 'A warm-hearted cleric who tends the sick and distributes food to the poorest of Leilon''s citizens.' THEN 'Dobroduszna kapłanka, która opiekuje się chorymi i rozdaje żywność najuboższym mieszkańcom Leilon.'
  WHEN 'A devoted acolyte who keeps the temple''s flame burning and assists in healing rites.' THEN 'Oddany akolita. Podtrzymuje święty ogień w świątyni i pomaga podczas obrzędów uzdrawiania.'
  WHEN 'A broad-shouldered smith who keeps the forge burning day and night, repairing tools and weapons for the city.' THEN 'Barczysty kowal. Dniem i nocą podtrzymuje ogień w kuźni, naprawiając dla miasta narzędzia i broń.'
  WHEN 'A sharp-eyed herbalist who travels around Sword Coast but decided to stay in Leilon.' THEN 'Bystrooka zielarka. Wędrowała po Wybrzeżu Mieczy, aż postanowiła osiąść w Leilon.'
  WHEN 'A gruff veteran who commands Leilon''s small garrison with iron discipline and unswerving loyalty.' THEN 'Szorstki w obejściu weteran. Z żelazną dyscypliną i niezachwianą lojalnością dowodzi niewielkim garnizonem Leilon.'
  WHEN 'A stout halfling woman with mud on her boots and hay in her hair. She knows every one of her goats by name and haggles fiercely when it''s time to sell.' THEN 'Krępa niziołka z błotem na butach i sianem we włosach. Zna każdą kozę po imieniu, a gdy przychodzi czas sprzedaży, targuje się zawzięcie.'
  WHEN 'A nimble gnome woman with quick hands and a sharper wit. Sylla has scaled more fish than anyone in Leilon and takes quiet pride in it.' THEN 'Zwinna gnomka o szybkich dłoniach i jeszcze szybszym dowcipie. Oskrobała więcej ryb niż ktokolwiek w Leilon i jest z tego po cichu dumna.'
  WHEN 'Aging tavern owner. Famous from his fish dishes.' THEN 'Podstarzały właściciel karczmy. Słynie z dań rybnych.'
END WHERE description_pl IS NULL AND role = 'notable';
