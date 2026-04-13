DELETE FROM town_records;
--> statement-breakpoint
DELETE FROM citizens;
--> statement-breakpoint
DELETE FROM npcs;
--> statement-breakpoint
DELETE FROM quests;
--> statement-breakpoint
DELETE FROM buildings;
--> statement-breakpoint
DELETE FROM population;
--> statement-breakpoint
DELETE FROM city;
--> statement-breakpoint
INSERT INTO city (id, current_date, gold, materials, population, palisade_level, food, total_deceased, player_password) VALUES(1,'1491-08-06',130,20,41,0,50,0,NULL);
--> statement-breakpoint
INSERT INTO population (id, healthy, injured) VALUES(1,27,15);
--> statement-breakpoint
INSERT INTO buildings (id, name, level, gold_per_day, mats_per_day, food_per_day, description, map_x, map_y, sprite_size, sprite_height, workers, upgrade_quest_id, upgrade_end_date, upgrade_prev_level, upgrade_builders_count) VALUES('fishery','Fishery','level_1',0,0,0,'Once a thriving fishery on the harbour, now serving as the City Council headquarters. Home to Leilon''s governance and public records.',1783,1532,292,294,2,NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO buildings (id, name, level, gold_per_day, mats_per_day, food_per_day, description, map_x, map_y, sprite_size, sprite_height, workers, upgrade_quest_id, upgrade_end_date, upgrade_prev_level, upgrade_builders_count) VALUES('market','Market','ruined',0,0,0,'The town market square. Currently destroyed after Water Elementals attack.',2851,1236,553,397,0,NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO buildings (id, name, level, gold_per_day, mats_per_day, food_per_day, description, map_x, map_y, sprite_size, sprite_height, workers, upgrade_quest_id, upgrade_end_date, upgrade_prev_level, upgrade_builders_count) VALUES('tavern','Tavern','level_1',6,0,0,'A place of warmth and rumour. Travellers and locals alike gather here to drink and share news.',2927,944,308,274,0,3,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO buildings (id, name, level, gold_per_day, mats_per_day, food_per_day, description, map_x, map_y, sprite_size, sprite_height, workers, upgrade_quest_id, upgrade_end_date, upgrade_prev_level, upgrade_builders_count) VALUES('temple','Temple','level_1',0,0,2,'A temple of Lathander. When tended, it serves as an infirmary for the town''s wounded citizens.',2261,1165,294,334,0,2,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO buildings (id, name, level, gold_per_day, mats_per_day, food_per_day, description, map_x, map_y, sprite_size, sprite_height, workers, upgrade_quest_id, upgrade_end_date, upgrade_prev_level, upgrade_builders_count) VALUES('tower_of_talivar','Tower of Talivar','ruined',0,0,0,'A crumbling arcane tower. Said to have belonged to the wizard Talivar. Strange energies still linger within.',2370,490,311,657,0,NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO buildings (id, name, level, gold_per_day, mats_per_day, food_per_day, description, map_x, map_y, sprite_size, sprite_height, workers, upgrade_quest_id, upgrade_end_date, upgrade_prev_level, upgrade_builders_count) VALUES('smithy','Smithy','level_1',0,5,0,'The town smithy - Torver''s Post. When operational, it supplies tools and weapons, keeping Leilon''s infrastructure sound. Currently missing anvil.',2115,827,167,207,0,4,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO buildings (id, name, level, gold_per_day, mats_per_day, food_per_day, description, map_x, map_y, sprite_size, sprite_height, workers, upgrade_quest_id, upgrade_end_date, upgrade_prev_level, upgrade_builders_count) VALUES('barracks','Barracks','level_1',0,0,0,'Military quarters for Leilon''s defenders. A restored barracks dramatically increases the safety of the town.',1536,819,323,218,3,NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO buildings (id, name, level, gold_per_day, mats_per_day, food_per_day, description, map_x, map_y, sprite_size, sprite_height, workers, upgrade_quest_id, upgrade_end_date, upgrade_prev_level, upgrade_builders_count) VALUES('graveyard','Graveyard','level_1',0,0,0,'A solemn resting place for Leilon''s fallen citizens and notable figures. The names of the dead are recorded here for those who wish to remember.',3519,429,178,240,0,NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO buildings (id, name, level, gold_per_day, mats_per_day, food_per_day, description, map_x, map_y, sprite_size, sprite_height, workers, upgrade_quest_id, upgrade_end_date, upgrade_prev_level, upgrade_builders_count) VALUES('lumberyard','Lumberyard','level_1',0,0,0,'A camp where woodcutters fell and split timber at the forest edge. Assigns workers to produce raw materials for construction and repairs.',1461,163,299,236,5,NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO buildings (id, name, level, gold_per_day, mats_per_day, food_per_day, description, map_x, map_y, sprite_size, sprite_height, workers, upgrade_quest_id, upgrade_end_date, upgrade_prev_level, upgrade_builders_count) VALUES('pinchwit_farm','Pinchwit Farm','level_1',0,0,-2,'Home to Pinchwit Wigglehoof and her prized herd of goats. The animals require daily feeding but are occasionally sold at market for a tidy profit.',489,664,333,196,0,NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO buildings (id, name, level, gold_per_day, mats_per_day, food_per_day, description, map_x, map_y, sprite_size, sprite_height, workers, upgrade_quest_id, upgrade_end_date, upgrade_prev_level, upgrade_builders_count) VALUES('builders_guild','Builders'' Guild','level_1',0,0,0,'Leilon''s guild of carpenters, masons, and craftsmen. The more builders employed here, the cheaper it becomes to restore and upgrade the town''s other buildings.',3127,852,310,277,1,NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO buildings (id, name, level, gold_per_day, mats_per_day, food_per_day, description, map_x, map_y, sprite_size, sprite_height, workers, upgrade_quest_id, upgrade_end_date, upgrade_prev_level, upgrade_builders_count) VALUES('settlers_camp','Settlers'' Camp','level_1',0,0,0,'A sprawl of tents and makeshift shelters housing those who have not yet found permanent lodging. Can house up to 60 citizens at Level I, and 100 at Level II.',2993,2191,440,392,0,NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO buildings (id, name, level, gold_per_day, mats_per_day, food_per_day, description, map_x, map_y, sprite_size, sprite_height, workers, upgrade_quest_id, upgrade_end_date, upgrade_prev_level, upgrade_builders_count) VALUES('residential','Residential Buildings','level_1',0,0,0,'Rows of homes and lodgings for Leilon''s citizens. Each level of restoration houses more of the population in proper comfort — reducing reliance on the Settlers'' Camp.',1549,556,260,248,0,NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO quests (id, title, description, status, date_added, expires_after_days) VALUES(2,'Holy Water for the Temple','Merrygold Brightshine needs 10 vials of holy water to consecrate the temple altar and drive out the lingering dark presence within.','active','1491-08-05',30);
--> statement-breakpoint
INSERT INTO quests (id, title, description, status, date_added, expires_after_days) VALUES(3,'Beer for the Tavern','The tavern barrels are bone dry. Bring barrels of good ale from a nearby settlement before the innkeeper can welcome any patrons.','active','1491-08-05',NULL);
--> statement-breakpoint
INSERT INTO quests (id, title, description, status, date_added, expires_after_days) VALUES(4,'Torver''s Anvil','Torver Emberforge cannot reopen the smithy without a proper anvil. Acquire one and bring it to him before the forge can be restored.','active','1491-08-05',NULL);
--> statement-breakpoint
INSERT INTO npcs (id, building_id, name, role, description, portrait, deceased, deceased_date) VALUES(1,'fishery','Valdi Estapaar','Chief Fisherman','Old grumpy fisherman. Member of City Council.',NULL,0,NULL);
--> statement-breakpoint
INSERT INTO npcs (id, building_id, name, role, description, portrait, deceased, deceased_date) VALUES(2,'builders_guild','Grizzelda Copperwraught','Head of City Council','Young, but sturdy dwarf. Everyone in the city listens to her.',NULL,0,NULL);
--> statement-breakpoint
INSERT INTO npcs (id, building_id, name, role, description, portrait, deceased, deceased_date) VALUES(3,'tavern','Ailon Malwyn','Owner','Aging tavern owner. Famous from his fish dishes.',NULL,0,NULL);
--> statement-breakpoint
INSERT INTO npcs (id, building_id, name, role, description, portrait, deceased, deceased_date) VALUES(4,'tower_of_talivar','Galio Elibro','Wizard','',NULL,0,NULL);
--> statement-breakpoint
INSERT INTO npcs (id, building_id, name, role, description, portrait, deceased, deceased_date) VALUES(5,'temple','Merrygold Brightshine','Healer','A warm-hearted cleric who tends the sick and distributes food to the poorest of Leilon''s citizens.',NULL,0,NULL);
--> statement-breakpoint
INSERT INTO npcs (id, building_id, name, role, description, portrait, deceased, deceased_date) VALUES(6,'temple','Sundrin Glowtail','Acolyte','A devoted acolyte who keeps the temple''s flame burning and assists in healing rites.',NULL,0,NULL);
--> statement-breakpoint
INSERT INTO npcs (id, building_id, name, role, description, portrait, deceased, deceased_date) VALUES(7,'smithy','Torver Emberforge','Blacksmith','A broad-shouldered smith who keeps the forge burning day and night, repairing tools and weapons for the city.',NULL,0,NULL);
--> statement-breakpoint
INSERT INTO npcs (id, building_id, name, role, description, portrait, deceased, deceased_date) VALUES(8,'market','Brina Willobrew','Herbalist','A sharp-eyed herbalist who travels around Sword Coast but decided to stay in Leilon.',NULL,0,NULL);
--> statement-breakpoint
INSERT INTO npcs (id, building_id, name, role, description, portrait, deceased, deceased_date) VALUES(9,'barracks','Hazz Yorrum','Guard Captain','A gruff veteran who commands Leilon''s small garrison with iron discipline and unswerving loyalty.',NULL,0,NULL);
--> statement-breakpoint
INSERT INTO npcs (id, building_id, name, role, description, portrait, deceased, deceased_date) VALUES(10,'pinchwit_farm','Pinchwit Wigglehoof','Goatherd','A stout halfling woman with mud on her boots and hay in her hair. She knows every one of her goats by name and haggles fiercely when it''s time to sell.',NULL,0,NULL);
--> statement-breakpoint
INSERT INTO npcs (id, building_id, name, role, description, portrait, deceased, deceased_date) VALUES(11,'fishery','Sylla Scalesweep','Fishery Scaler','A nimble gnome woman with quick hands and a sharper wit. Sylla has scaled more fish than anyone in Leilon and takes quiet pride in it.',NULL,0,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(1,'Valdi','Estapaar','human','male',38,'healthy','notable','fishery',NULL,1,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(2,'Grizzelda','Copperwraught','dwarf','female',38,'healthy','notable','builders_guild',NULL,2,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(3,'Ailon','Malwyn','human','male',52,'healthy','notable','tavern',NULL,3,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(4,'Galio','Elibro','human','male',41,'healthy','notable','tower_of_talivar',NULL,4,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(5,'Merrygold','Brightshine','human','female',32,'healthy','notable','temple',NULL,5,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(6,'Sundrin','Glowtail','human','male',20,'healthy','notable','temple',NULL,6,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(7,'Torver','Emberforge','dwarf','male',38,'healthy','notable','smithy',NULL,7,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(8,'Brina','Willobrew','human','female',85,'healthy','notable','market',NULL,8,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(9,'Hazz','Yorrum','human','male',38,'healthy','notable','barracks',NULL,9,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(10,'Pinchwit','Wigglehoof','halfling','male',38,'healthy','notable','pinchwit_farm',NULL,10,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(11,'Uther','Nestron','human','male',54,'healthy','citizen','fishery',NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(12,'Cormac','Amblecrown','human','male',37,'healthy','citizen','fishery',NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(13,'Caspian','Hillcrest','human','male',59,'injured','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(14,'Nora','Rowanmere','human','female',36,'injured','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(15,'Rella','Amblecrown','human','female',26,'healthy','citizen','lumberyard',NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(16,'Merra','Perreck','human','female',32,'injured','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(17,'Oswin','Greyhollow','human','male',62,'injured','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(19,'Irena','Hawkwood','human','female',26,'injured','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(20,'Brekka','Morlan','human','female',17,'healthy','citizen','builders_guild',NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(21,'Leshanna','Leafsong','half-elf','female',13,'healthy','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(22,'Rodric','Amber','human','male',32,'healthy','citizen','lumberyard',NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(23,'Oswin','Ashford','human','male',54,'injured','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(24,'Naivara','Windwhisper','half-elf','female',50,'healthy','citizen','lumberyard',NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(25,'Rodric','Barleycorn','human','male',0,'healthy','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(26,'Fayla','Driftwood','human','female',46,'injured','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(27,'Ferris','Moorfield','human','male',34,'injured','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(28,'Quinn','Greyhollow','human','male',16,'injured','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(29,'Shanairra','Leafsong','half-elf','female',36,'injured','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(30,'Bram','Driftwood','human','male',38,'injured','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(31,'Dalla','Greyhollow','human','female',47,'healthy','citizen','lumberyard',NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(32,'Sven','Nightsong','human','male',12,'healthy','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(33,'Loric','Ironvale','human','male',36,'healthy','citizen','lumberyard',NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(34,'Kevrath','Kendmoor','human','male',59,'injured','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(35,'Jana','Graymantle','human','female',15,'healthy','citizen','barracks',NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(36,'Ilira','Farbrook','human','female',2,'healthy','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(37,'Beric','Dawnmantle','human','male',5,'healthy','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(38,'Olwen','Frostmantle','human','female',15,'injured','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(39,'Perrin','Whitecliff','human','male',47,'injured','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(40,'Lyra','Hillcrest','human','female',22,'healthy','citizen','barracks',NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(41,'Cara','Greyhollow','human','female',32,'healthy','citizen','barracks',NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(42,'Dwyn','Ironbrace','human','female',24,'injured','citizen',NULL,NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(43,'Orin','Turnbrook','human','male',54,'dead','citizen','graveyard',NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(44,'Rodric','Cresthollow','human','male',55,'dead','citizen','graveyard',NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(45,'Wenna','Cresthollow','human','female',37,'dead','citizen','graveyard',NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(46,'Brekka','Silverstone','human','female',11,'dead','citizen','graveyard',NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(47,'Turvin','Dawnmantle','human','male',30,'dead','citizen','graveyard',NULL,NULL,NULL);
--> statement-breakpoint
INSERT INTO citizens (id, first_name, last_name, race, gender, age, status, role, building_id, spouse_id, npc_id, notes) VALUES(48,'Sylla','Scalesweep','gnome','female',31,'healthy','notable','fishery',NULL,11,NULL);
--> statement-breakpoint
INSERT INTO town_records (id, game_date, real_ts, type, description) VALUES(4,'1491-08-04','2026-04-10T20:40:16.252Z','upgrade','Fishery downgraded to level 1.');
--> statement-breakpoint
INSERT INTO town_records (id, game_date, real_ts, type, description) VALUES(6,'1491-08-04','2026-04-10T20:42:59.683Z','population','Population updated after Cult of Talos attack: 27 healthy, 15 injured (total: 42).');
--> statement-breakpoint
INSERT INTO town_records (id, game_date, real_ts, type, description) VALUES(9,'1491-08-05','2026-04-11T13:37:59.802Z','dm_note','Water elementals attacked the Market! 3 merchants dead. Market ruined.');
--> statement-breakpoint
INSERT INTO town_records (id, game_date, real_ts, type, description) VALUES(10,'1491-08-05','2026-04-11T13:39:38.143Z','dm_note','Brina Willobrew joined the city. Population updated by 1.');
