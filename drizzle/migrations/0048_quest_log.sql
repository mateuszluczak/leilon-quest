ALTER TABLE quests ADD COLUMN objective TEXT;
--> statement-breakpoint
ALTER TABLE quests ADD COLUMN objective_pl TEXT;
--> statement-breakpoint
ALTER TABLE quests ADD COLUMN reward TEXT;
--> statement-breakpoint
ALTER TABLE quests ADD COLUMN reward_pl TEXT;
--> statement-breakpoint
UPDATE quests SET
  description = 'Torver Emberforge can bring the old hearth back to life. What he cannot do is hammer a straight hinge on the scarred block where his anvil ought to be.

A serviceable second-hand anvil will do. Before you strike a bargain, run a hand over its face for cracks and spare a thought for the journey home. Who will get that much iron off the cart at the smithy?',
  description_pl = 'Torver Emberforge potrafi na nowo rozpalić stare palenisko. Ale na porąbanym pniu, który został mu po kowadle, nie wykuje nawet prostego zawiasu.

Kowadło może być używane. Zanim dobijecie targu, sprawdźcie, czy na jego powierzchni nie ma pęknięć. I pomyślcie o drodze powrotnej. Kto zdejmie z wozu tyle żelastwa, gdy już staniecie przed kuźnią?',
  objective = 'Bring a sound anvil to Torver at the smithy in Leilon.',
  objective_pl = 'Dostarczcie sprawne kowadło do kuźni Torvera w Leilon.',
  reward = 'Leilon can begin restoring the smithy.',
  reward_pl = 'Leilon może rozpocząć odbudowę kuźni.'
WHERE title = 'Torver''s Anvil' AND description = 'Torver Emberforge cannot reopen the smithy without a proper anvil. Acquire one and bring it to him before the forge can be restored.'
  AND NULLIF(TRIM(description_pl), '') IS NULL;
--> statement-breakpoint
UPDATE quests SET
  description = 'The innkeeper tips the last barrel over a tankard. A single drop falls, and that is the whole of the evening’s business.

There is good ale to be had in the nearby settlements. Find a brewer willing to part with a few barrels and arrange passage back to Leilon. The innkeeper would be grateful if the bungs were still in place on arrival.',
  description_pl = 'Karczmarz przechyla ostatnią beczkę nad kuflem. Na dno spada jedna kropla. Tyle dziś utargu.

W pobliskich osadach warzą ponoć niezłe piwo. Znajdźcie piwowara, który odstąpi wam kilka beczek, i zorganizujcie transport do Leilon. Karczmarz prosi tylko, żeby po drodze nie sprawdzać zbyt często, czy trunek się nie zepsuł.',
  objective = 'Bring barrels of good ale from a nearby settlement to the tavern in Leilon.',
  objective_pl = 'Przywieźcie do karczmy w Leilon beczki dobrego piwa z pobliskiej osady.',
  reward = 'Leilon can begin preparing the tavern to reopen.',
  reward_pl = 'Można rozpocząć prace nad ponownym otwarciem karczmy.'
WHERE title = 'Beer for the Tavern' AND description = 'The tavern barrels are bone dry. Bring barrels of good ale from a nearby settlement before the innkeeper can welcome any patrons.'
  AND NULLIF(TRIM(description_pl), '') IS NULL;
--> statement-breakpoint
UPDATE quests SET
  description = 'The first light of dawn reaches the altar of Lathander, but a patch of shadow clings to the stone. Even at noon the stone there is cold to the touch.

Merrygold Brightshine believes a fresh consecration will drive out the lingering presence. The rite calls for holy water. Until it arrives, Merrygold keeps watch beside the altar.',
  description_pl = 'Pierwsze promienie świtu padają na ołtarz Lathandera, ale do kamienia wciąż przylega plama cienia. Nawet w samo południe kamień w tym miejscu jest lodowaty.

Merrygold Brightshine wierzy, że ponowne poświęcenie ołtarza wypędzi ze świątyni mroczną siłę. Do obrzędu potrzeba wody święconej. Póki jej nie ma, Merrygold czuwa przy ołtarzu.',
  objective = 'Deliver a vial of holy water to Merrygold at the Temple of Lathander.',
  objective_pl = 'Dostarczcie do Świątyni Lathandera fiolkę wody święconej dla Merrygold.',
  reward = 'Merrygold can consecrate the altar and Leilon can begin restoring the temple.',
  reward_pl = 'Merrygold może poświęcić ołtarz, a miasto rozpocząć odbudowę świątyni.'
WHERE title = 'Holy Water for the Temple' AND description = 'Merrygold Brightshine needs a vial of holy water to consecrate the temple altar and drive out the lingering dark presence within.'
  AND NULLIF(TRIM(description_pl), '') IS NULL;
--> statement-breakpoint
UPDATE quests SET
  description = 'The first light of dawn reaches the altar of Lathander, but a patch of shadow clings to the stone. Even at noon the stone there is cold to the touch.

Merrygold Brightshine believes a fresh consecration will drive out the lingering presence. The rite calls for holy water. Until it arrives, Merrygold keeps watch beside the altar.',
  description_pl = 'Pierwsze promienie świtu padają na ołtarz Lathandera, ale do kamienia wciąż przylega plama cienia. Nawet w samo południe kamień w tym miejscu jest lodowaty.

Merrygold Brightshine wierzy, że ponowne poświęcenie ołtarza wypędzi ze świątyni mroczną siłę. Do obrzędu potrzeba wody święconej. Póki jej nie ma, Merrygold czuwa przy ołtarzu.',
  objective = 'Deliver 10 vials of holy water to Merrygold at the Temple of Lathander.',
  objective_pl = 'Dostarczcie do Świątyni Lathandera 10 fiolek wody święconej dla Merrygold.',
  reward = 'Merrygold can consecrate the altar and Leilon can begin restoring the temple.',
  reward_pl = 'Merrygold może poświęcić ołtarz, a miasto rozpocząć odbudowę świątyni.'
WHERE title = 'Holy Water for the Temple' AND description = 'Merrygold Brightshine needs 10 vials of holy water to consecrate the temple altar and drive out the lingering dark presence within.'
  AND NULLIF(TRIM(description_pl), '') IS NULL;
