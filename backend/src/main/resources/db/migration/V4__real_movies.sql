-- OMDb instead of the TMDb plan: imdb id, rating, director and cast come from there
ALTER TABLE movies DROP COLUMN tmdb_id;
ALTER TABLE movies ADD COLUMN imdb_id VARCHAR(12) UNIQUE;
ALTER TABLE movies ADD COLUMN imdb_rating NUMERIC(3, 1) CHECK (imdb_rating BETWEEN 0 AND 10);
ALTER TABLE movies ADD COLUMN director VARCHAR(200);
ALTER TABLE movies ADD COLUMN cast_names VARCHAR(500);
-- picked from the poster by the backend (PosterColors), the ui tints itself with it
ALTER TABLE movies ADD COLUMN accent_color VARCHAR(7) CHECK (accent_color ~ '^#[0-9a-f]{6}$');

-- the made-up demo films from V2 are out, along with everything booked for them
DELETE FROM bookings WHERE screening_id IN (
    SELECT s.id FROM screenings s JOIN movies m ON m.id = s.movie_id WHERE m.poster_url LIKE '/posters/%');
DELETE FROM screenings WHERE movie_id IN (SELECT id FROM movies WHERE poster_url LIKE '/posters/%');
DELETE FROM movies WHERE poster_url LIKE '/posters/%';

-- real films, facts from OMDb (Dec 2026). descriptions are our own, age ratings mapped from the US ones.
-- local titles only where the official one is known for sure, otherwise the original

WITH m AS (
    INSERT INTO movies (original_title, duration_min, age_rating, release_date, poster_url, original_language,
                        imdb_id, imdb_rating, director, cast_names)
    VALUES ('How to Train Your Dragon', 125, 'MS-6', '2025-06-13', 'https://m.media-amazon.com/images/M/MV5BODA5Y2M0NjctNWQzMy00ODRhLWE0MzUtYmE1YTAzZjYyYmQyXkEyXkFqcGc@._V1_SX600.jpg', 'en',
            'tt26743210', 7.7, 'Dean DeBlois', 'Mason Thames, Nico Parker, Gerard Butler')
    RETURNING id
), t AS (
    INSERT INTO movie_translations (movie_id, lang, title, description)
    SELECT m.id, x.lang, x.title, x.description FROM m, (VALUES
        ('et', 'Kuidas taltsutada lohet', 'Berki saarel on viikingid põlvkondi lohedega sõdinud, kuni pealiku leidlik poeg Hiccup sõbruneb haavatud Öise Raevuga, kellele ta paneb nimeks Toothless. Kuulsa animafilmi mängufilmiversioon.'),
        ('en', 'How to Train Your Dragon', 'On the isle of Berk, Vikings have fought dragons for generations, until the chief''s inventive son Hiccup befriends a wounded Night Fury he calls Toothless. Live-action remake of the animated favourite.'),
        ('ru', 'Как приручить дракона', 'Викинги острова Олух веками воевали с драконами, пока изобретательный сын вождя Иккинг не подружился с раненой Ночной Фурией по имени Беззубик. Игровой ремейк знаменитого мультфильма.')
    ) AS x (lang, title, description)
)
INSERT INTO movie_genres (movie_id, genre) SELECT m.id, g FROM m, unnest(ARRAY['ACTION', 'ADVENTURE', 'COMEDY']) AS g;

WITH m AS (
    INSERT INTO movies (original_title, duration_min, age_rating, release_date, poster_url, original_language,
                        imdb_id, imdb_rating, director, cast_names)
    VALUES ('Zootopia 2', 108, 'PERE', '2025-11-26', 'https://m.media-amazon.com/images/M/MV5BYjg1Mjc3MjQtMTZjNy00YWVlLWFhMWEtMWI3ZTgxYjJmNmRlXkEyXkFqcGc@._V1_SX600.jpg', 'en',
            'tt26443597', 7.3, 'Jared Bush, Byron Howard', 'Ginnifer Goodwin, Jason Bateman, Ke Huy Quan')
    RETURNING id
), t AS (
    INSERT INTO movie_translations (movie_id, lang, title, description)
    SELECT m.id, x.lang, x.title, x.description FROM m, (VALUES
        ('et', 'Zootopia 2', 'Jänesest politseinik Judy Hopps ja rebane Nick Wilde ühendavad taas jõud, et lahendada oma karjääri kõige ohtlikum ja segasem juhtum.'),
        ('en', 'Zootopia 2', 'Bunny cop Judy Hopps and fox Nick Wilde team up again for the most dangerous and tangled case of their careers.'),
        ('ru', 'Зверополис 2', 'Крольчиха-полицейский Джуди Хоппс и лис Ник Уайлд снова объединяются, чтобы распутать самое опасное и запутанное дело в своей карьере.')
    ) AS x (lang, title, description)
)
INSERT INTO movie_genres (movie_id, genre) SELECT m.id, g FROM m, unnest(ARRAY['ANIMATION', 'ADVENTURE', 'COMEDY']) AS g;

WITH m AS (
    INSERT INTO movies (original_title, duration_min, age_rating, release_date, poster_url, original_language,
                        imdb_id, imdb_rating, director, cast_names)
    VALUES ('Project Hail Mary', 156, 'MS-12', '2026-03-20', 'https://m.media-amazon.com/images/M/MV5BNTkwNzJiYTctNzI3NC00NjE1LTlhYjktY2Q5MTdmMWFmNzcxXkEyXkFqcGc@._V1_SX600.jpg', 'en',
            'tt12042730', 8.2, 'Phil Lord, Christopher Miller', 'Ryan Gosling, Sandra Hüller, James Ortiz')
    RETURNING id
), t AS (
    INSERT INTO movie_translations (movie_id, lang, title, description)
    SELECT m.id, x.lang, x.title, x.description FROM m, (VALUES
        ('et', 'Project Hail Mary', 'Loodusteaduste õpetaja ärkab üksinda kosmoselaeval ega mäleta, kuidas ta sinna sattus. Tasapisi selgub, et just tema on Maa viimane lootus jõu vastu, mis Päikest kustutab.'),
        ('en', 'Project Hail Mary', 'A science teacher wakes up alone on a spaceship with no idea how he got there. Bit by bit he learns he is Earth''s last hope against something that is dimming the Sun.'),
        ('ru', 'Project Hail Mary', 'Школьный учитель естествознания приходит в себя один на космическом корабле и не помнит, как туда попал. Постепенно он понимает, что стал последней надеждой Земли в борьбе с тем, что гасит Солнце.')
    ) AS x (lang, title, description)
)
INSERT INTO movie_genres (movie_id, genre) SELECT m.id, g FROM m, unnest(ARRAY['ADVENTURE', 'COMEDY', 'SCI_FI']) AS g;

WITH m AS (
    INSERT INTO movies (original_title, duration_min, age_rating, release_date, poster_url, original_language,
                        imdb_id, imdb_rating, director, cast_names)
    VALUES ('The Odyssey', 172, 'K-16', '2026-07-17', 'https://m.media-amazon.com/images/M/MV5BNTcyNmJlZmQtNDUwYy00NDBjLTg1NGQtYTY2Y2UxMWM3NmI1XkEyXkFqcGc@._V1_SX600.jpg', 'en',
            'tt33764258', 8.4, 'Christopher Nolan', 'Matt Damon, Tom Holland, Anne Hathaway')
    RETURNING id
), t AS (
    INSERT INTO movie_translations (movie_id, lang, title, description)
    SELECT m.id, x.lang, x.title, x.description FROM m, (VALUES
        ('et', 'Odüsseia', 'Christopher Nolani nägemus Homerosest: pärast Trooja langemist võitleb Odysseus end koju Ithakale, mööda kükloobist, sireenidest ja nümf Kalypsost.'),
        ('en', 'The Odyssey', 'Christopher Nolan takes on Homer: after the fall of Troy, Odysseus fights his way home to Ithaca past the Cyclops, the Sirens and the nymph Calypso.'),
        ('ru', 'Одиссея', 'Гомер в версии Кристофера Нолана: после падения Трои Одиссей пробивается домой на Итаку мимо циклопа, сирен и нимфы Калипсо.')
    ) AS x (lang, title, description)
)
INSERT INTO movie_genres (movie_id, genre) SELECT m.id, g FROM m, unnest(ARRAY['ACTION', 'ADVENTURE', 'DRAMA']) AS g;

WITH m AS (
    INSERT INTO movies (original_title, duration_min, age_rating, release_date, poster_url, original_language,
                        imdb_id, imdb_rating, director, cast_names)
    VALUES ('Avatar: Fire and Ash', 197, 'MS-12', '2025-12-19', 'https://m.media-amazon.com/images/M/MV5BZDYxY2I1OGMtN2Y4MS00ZmU1LTgyNDAtODA0MzAyYjI0N2Y2XkEyXkFqcGc@._V1_SX600.jpg', 'en',
            'tt1757678', 7.2, 'James Cameron', 'Sam Worthington, Zoe Saldaña, Sigourney Weaver')
    RETURNING id
), t AS (
    INSERT INTO movie_translations (movie_id, lang, title, description)
    SELECT m.id, x.lang, x.title, x.description FROM m, (VALUES
        ('et', 'Avatar: Fire and Ash', 'Leinast räsitud Jake Sully ja Neytiri pere kohtab Tuharahvast, sõjakat na''vi hõimu, mida juhib Varang, ning võitlus Pandora pärast lahvatab uuesti.'),
        ('en', 'Avatar: Fire and Ash', 'Still grieving, Jake Sully and Neytiri''s family runs into the Ash People, a fierce Na''vi clan led by Varang, as the war for Pandora flares up again.'),
        ('ru', 'Аватар: Пламя и пепел', 'Семья Джейка Салли и Нейтири, ещё не оправившаяся от утраты, сталкивается с Народом пепла, воинственным племенем на''ви во главе с Варанг, а война за Пандору разгорается снова.')
    ) AS x (lang, title, description)
)
INSERT INTO movie_genres (movie_id, genre) SELECT m.id, g FROM m, unnest(ARRAY['ACTION', 'ADVENTURE', 'DRAMA']) AS g;

WITH m AS (
    INSERT INTO movies (original_title, duration_min, age_rating, release_date, poster_url, original_language,
                        imdb_id, imdb_rating, director, cast_names)
    VALUES ('The Hunger Games: Sunrise on the Reaping', 158, 'K-12', '2026-11-20', 'https://m.media-amazon.com/images/M/MV5BNjEzYTE2ODEtNzY5Zi00ZmVmLWEyYzEtYjdlZWU2NjcyYzMzXkEyXkFqcGc@._V1_SX600.jpg', 'en',
            'tt32558705', 7.6, 'Francis Lawrence', 'Joseph Zada, Jesse Plemons, Ralph Fiennes')
    RETURNING id
), t AS (
    INSERT INTO movie_translations (movie_id, lang, title, description)
    SELECT m.id, x.lang, x.title, x.description FROM m, (VALUES
        ('et', 'The Hunger Games: Sunrise on the Reaping', '24 aastat enne Katnissi algavad 50. Näljamängud, kus juubeli puhul saadetakse areenile kaks korda rohkem võistlejaid. Nende seas on noor Haymitch Abernathy.'),
        ('en', 'The Hunger Games: Sunrise on the Reaping', 'Twenty-four years before Katniss, the 50th Hunger Games, the Second Quarter Quell, sends twice as many tributes into the arena. One of them is a young Haymitch Abernathy.'),
        ('ru', 'The Hunger Games: Sunrise on the Reaping', 'За 24 года до Китнисс начинаются 50-е Голодные игры, Вторая Квартальная бойня, и на арену отправляют вдвое больше трибутов. Среди них юный Хеймитч Эбернети.')
    ) AS x (lang, title, description)
)
INSERT INTO movie_genres (movie_id, genre) SELECT m.id, g FROM m, unnest(ARRAY['ACTION', 'ADVENTURE', 'FANTASY']) AS g;

WITH m AS (
    INSERT INTO movies (original_title, duration_min, age_rating, release_date, poster_url, original_language,
                        imdb_id, imdb_rating, director, cast_names)
    VALUES ('Toy Story 5', 102, 'PERE', '2026-06-19', 'https://m.media-amazon.com/images/M/MV5BZTI1YTBiNmEtYWUxZi00YzFkLWIzNjMtMmZjMmY2NzM0ZWMzXkEyXkFqcGc@._V1_SX600.jpg', 'en',
            'tt29355505', 7.4, 'McKenna Harris, Andrew Stanton', 'Tom Hanks, Tim Allen, Joan Cusack')
    RETURNING id
), t AS (
    INSERT INTO movie_translations (movie_id, lang, title, description)
    SELECT m.id, x.lang, x.title, x.description FROM m, (VALUES
        ('et', 'Toy Story 5', 'Woody, Buzz, Jessie ja sõbrad saavad uue vastase: vidinad ja ekraanid ähvardavad muuta mängimise minevikuks.'),
        ('en', 'Toy Story 5', 'Woody, Buzz, Jessie and the gang meet a rival they never trained for: gadgets and screens that threaten to make playtime a thing of the past.'),
        ('ru', 'История игрушек 5', 'Вуди, Базз, Джесси и вся компания сталкиваются с новым соперником: гаджеты и экраны грозят оставить игрушки без дела.')
    ) AS x (lang, title, description)
)
INSERT INTO movie_genres (movie_id, genre) SELECT m.id, g FROM m, unnest(ARRAY['ANIMATION', 'ADVENTURE', 'COMEDY']) AS g;

WITH m AS (
    INSERT INTO movies (original_title, duration_min, age_rating, release_date, poster_url, original_language,
                        imdb_id, imdb_rating, director, cast_names)
    VALUES ('Spider-Man: Brand New Day', 145, 'MS-12', '2026-07-31', 'https://m.media-amazon.com/images/M/MV5BOWNjYWM3NWItOGE0ZS00MWRjLThiZWEtYjc4ZmNmMmU5ZTVmXkEyXkFqcGc@._V1_SX600.jpg', 'en',
            'tt22084616', 8.0, 'Destin Daniel Cretton', 'Tom Holland, Zendaya, Mark Ruffalo')
    RETURNING id
), t AS (
    INSERT INTO movie_translations (movie_id, lang, title, description)
    SELECT m.id, x.lang, x.title, x.description FROM m, (VALUES
        ('et', 'Spider-Man: Brand New Day', 'Maailm on unustanud, kes ta on, ja Peter Parker elab üksi, olles täiskohaga Ämblikmees, kuni kasvav surve vallandab ohtliku muutuse ja esile kerkib uus vaenlane.'),
        ('en', 'Spider-Man: Brand New Day', 'With the world having forgotten who he is, Peter Parker lives alone as a full-time Spider-Man, until mounting pressure sets off a dangerous change and a new enemy rises.'),
        ('ru', 'Spider-Man: Brand New Day', 'Мир забыл, кто он такой, и Питер Паркер живёт один, всё время оставаясь Человеком-пауком, пока нарастающее давление не запускает опасные перемены и не появляется новый враг.')
    ) AS x (lang, title, description)
)
INSERT INTO movie_genres (movie_id, genre) SELECT m.id, g FROM m, unnest(ARRAY['ACTION', 'ADVENTURE']) AS g;

WITH m AS (
    INSERT INTO movies (original_title, duration_min, age_rating, release_date, poster_url, original_language,
                        imdb_id, imdb_rating, director, cast_names)
    VALUES ('Sinners', 137, 'K-16', '2025-04-18', 'https://m.media-amazon.com/images/M/MV5BNjIwZWY4ZDEtMmIxZS00NDA4LTg4ZGMtMzUwZTYyNzgxMzk5XkEyXkFqcGc@._V1_SX600.jpg', 'en',
            'tt31193180', 7.5, 'Ryan Coogler', 'Michael B. Jordan, Jack O''Connell, Hailee Steinfeld')
    RETURNING id
), t AS (
    INSERT INTO movie_translations (movie_id, lang, title, description)
    SELECT m.id, x.lang, x.title, x.description FROM m, (VALUES
        ('et', 'Sinners', 'Kaksikvennad naasevad 1930. aastate Mississippisse, et jätta segane minevik selja taha ja avada bluusiklubi, kuid kodus ootab neid midagi palju hullemat.'),
        ('en', 'Sinners', 'Twin brothers come home to 1930s Mississippi to leave their troubled past behind and open a juke joint, only to find something far worse waiting for them.'),
        ('ru', 'Грешники', 'Братья-близнецы возвращаются в Миссисипи 1930-х, чтобы начать жизнь заново и открыть блюзовый клуб, но дома их поджидает зло пострашнее прошлого.')
    ) AS x (lang, title, description)
)
INSERT INTO movie_genres (movie_id, genre) SELECT m.id, g FROM m, unnest(ARRAY['HORROR']) AS g;

WITH m AS (
    INSERT INTO movies (original_title, duration_min, age_rating, release_date, poster_url, original_language,
                        imdb_id, imdb_rating, director, cast_names)
    VALUES ('F1', 155, 'MS-12', '2025-06-27', 'https://m.media-amazon.com/images/M/MV5BNGI0MDI4NjEtOWU3ZS00ODQyLWFhYTgtNGYxM2ZkM2Q2YjE3XkEyXkFqcGc@._V1_SX600.jpg', 'en',
            'tt16311594', 7.6, 'Joseph Kosinski', 'Brad Pitt, Damson Idris, Javier Bardem')
    RETURNING id
), t AS (
    INSERT INTO movie_translations (movie_id, lang, title, description)
    SELECT m.id, x.lang, x.title, x.description FROM m, (VALUES
        ('et', 'F1', 'Vormel 1 veteran naaseb pensionilt, et sõita koos andeka algajaga sarja kõige nõrgemas tiimis.'),
        ('en', 'F1', 'A Formula One veteran comes out of retirement to race alongside a hotshot rookie for the worst team on the grid.'),
        ('ru', 'F1', 'Ветеран «Формулы-1» возвращается из отставки, чтобы выступать вместе с дерзким новичком за самую слабую команду чемпионата.')
    ) AS x (lang, title, description)
)
INSERT INTO movie_genres (movie_id, genre) SELECT m.id, g FROM m, unnest(ARRAY['DRAMA']) AS g;

WITH m AS (
    INSERT INTO movies (original_title, duration_min, age_rating, release_date, poster_url, original_language,
                        imdb_id, imdb_rating, director, cast_names)
    VALUES ('The Super Mario Galaxy Movie', 98, 'PERE', '2026-04-01', 'https://m.media-amazon.com/images/M/MV5BMGIzMGI4OWYtNzdkMy00MjJlLWJiMDMtZjY1Y2UwMzQ0YzY3XkEyXkFqcGc@._V1_SX600.jpg', 'en',
            'tt28650488', 6.3, 'Aaron Horvath, Michael Jelenic, Pierre Leduc', 'Brie Larson, Virginia Dare Jelenic, Benny Safdie')
    RETURNING id
), t AS (
    INSERT INTO movie_translations (movie_id, lang, title, description)
    SELECT m.id, x.lang, x.title, x.description FROM m, (VALUES
        ('et', 'The Super Mario Galaxy Movie', 'Mario jätab Seenekuningriigi selja taha ja suundub kosmosesse, et hüpata ühelt kummaliselt planeedilt teisele.'),
        ('en', 'The Super Mario Galaxy Movie', 'Mario leaves the Mushroom Kingdom behind and heads into space, hopping between strange new worlds on a galaxy-sized adventure.'),
        ('ru', 'The Super Mario Galaxy Movie', 'Марио покидает Грибное королевство и отправляется в космос, где его ждут странные новые миры и приключение размером с галактику.')
    ) AS x (lang, title, description)
)
INSERT INTO movie_genres (movie_id, genre) SELECT m.id, g FROM m, unnest(ARRAY['ANIMATION', 'ADVENTURE', 'COMEDY']) AS g;

WITH m AS (
    INSERT INTO movies (original_title, duration_min, age_rating, release_date, poster_url, original_language,
                        imdb_id, imdb_rating, director, cast_names)
    VALUES ('One Battle After Another', 161, 'K-16', '2025-09-26', 'https://m.media-amazon.com/images/M/MV5BMzBkZmQ0NjMtNTZlMy00ZjdlLTg5ODUtYWFlNGM0YzE3MTg0XkEyXkFqcGc@._V1_SX600.jpg', 'en',
            'tt30144839', 7.6, 'Paul Thomas Anderson', 'Leonardo DiCaprio, Sean Penn, Benicio Del Toro')
    RETURNING id
), t AS (
    INSERT INTO movie_translations (movie_id, lang, title, description)
    SELECT m.id, x.lang, x.title, x.description FROM m, (VALUES
        ('et', 'One Battle After Another', 'Kuusteist aastat pärast põrandaalusesse minekut tulevad endised revolutsionäärid uuesti kokku, kui vana vaenlane välja ilmub ja ühe nende tütar on ohus.'),
        ('en', 'One Battle After Another', 'Sixteen years after going underground, a band of former revolutionaries regroups when an old enemy resurfaces and the daughter of one of them is in danger.'),
        ('ru', 'Битва за битвой', 'Через шестнадцать лет после ухода в подполье бывшие революционеры снова собираются вместе: старый враг вернулся, и под угрозой дочь одного из них.')
    ) AS x (lang, title, description)
)
INSERT INTO movie_genres (movie_id, genre) SELECT m.id, g FROM m, unnest(ARRAY['CRIME', 'THRILLER']) AS g;

WITH m AS (
    INSERT INTO movies (original_title, duration_min, age_rating, release_date, poster_url, original_language,
                        imdb_id, imdb_rating, director, cast_names)
    VALUES ('Wicked: For Good', 137, 'MS-6', '2025-11-21', 'https://m.media-amazon.com/images/M/MV5BNzRhNTE4ZTYtNTM0Mi00MzU3LTk4MTktYWE3MzQ2NTU0MDNlXkEyXkFqcGc@._V1_SX600.jpg', 'en',
            'tt19847976', 6.6, 'Jon M. Chu', 'Cynthia Erivo, Ariana Grande, Jeff Goldblum')
    RETURNING id
), t AS (
    INSERT INTO movie_translations (movie_id, lang, title, description)
    SELECT m.id, x.lang, x.title, x.description FROM m, (VALUES
        ('et', 'Wicked: For Good', 'Broadway muusikali teine pool: Elphaba, keda kutsutakse nüüd Lääne Kurjaks Nõiaks, ja Glinda peavad elama valikutega, mis nad lahku viisid.'),
        ('en', 'Wicked: For Good', 'The second half of the Broadway musical: Elphaba, now branded the Wicked Witch of the West, and Glinda live with the choices that split them apart.'),
        ('ru', 'Wicked: For Good', 'Вторая часть экранизации бродвейского мюзикла: Эльфаба, которую теперь зовут Злой Ведьмой Запада, и Глинда сталкиваются с последствиями выбора, разлучившего их.')
    ) AS x (lang, title, description)
)
INSERT INTO movie_genres (movie_id, genre) SELECT m.id, g FROM m, unnest(ARRAY['DRAMA', 'FAMILY', 'FANTASY']) AS g;

WITH m AS (
    INSERT INTO movies (original_title, duration_min, age_rating, release_date, poster_url, original_language,
                        imdb_id, imdb_rating, director, cast_names)
    VALUES ('Hamnet', 125, 'MS-12', '2025-12-05', 'https://m.media-amazon.com/images/M/MV5BMDQ5ZmY0OWYtOTYzZi00Mzg5LWE3N2EtMjYwZTAzZmJhYjkyXkEyXkFqcGc@._V1_SX600.jpg', 'en',
            'tt14905854', 7.8, 'Chloé Zhao', 'Jessie Buckley, Paul Mescal, Zac Wishart')
    RETURNING id
), t AS (
    INSERT INTO movie_translations (movie_id, lang, title, description)
    SELECT m.id, x.lang, x.title, x.description FROM m, (VALUES
        ('et', 'Hamnet', '16. sajandi Inglismaal rajavad ravitseja Agnes ja tema abikaasa William, sõnaosav noor koduõpetaja, ühise elu, kuni kaotus paneb kõik proovile. Lugu, millest sündis Shakespeare''i „Hamlet“.'),
        ('en', 'Hamnet', 'In 16th-century England, the healer Agnes and her husband William, a young tutor with a gift for words, build a life together until loss tests everything. The story behind Shakespeare''s Hamlet.'),
        ('ru', 'Хамнет', 'Англия XVI века: целительница Агнес и её муж Уильям, молодой учитель с даром слова, строят общую жизнь, пока утрата не ставит всё под удар. История, из которой вырос шекспировский «Гамлет».')
    ) AS x (lang, title, description)
)
INSERT INTO movie_genres (movie_id, genre) SELECT m.id, g FROM m, unnest(ARRAY['DRAMA', 'HISTORY']) AS g;

WITH m AS (
    INSERT INTO movies (original_title, duration_min, age_rating, release_date, poster_url, original_language,
                        imdb_id, imdb_rating, director, cast_names)
    VALUES ('Weapons', 128, 'K-16', '2025-08-08', 'https://m.media-amazon.com/images/M/MV5BNTBhNWJjZWItYzY3NS00M2NkLThmOWYtYTlmNzBmN2UxZWFjXkEyXkFqcGc@._V1_SX600.jpg', 'en',
            'tt26581740', 7.4, 'Zach Cregger', 'Julia Garner, Josh Brolin, Alden Ehrenreich')
    RETURNING id
), t AS (
    INSERT INTO movie_translations (movie_id, lang, title, description)
    SELECT m.id, x.lang, x.title, x.description FROM m, (VALUES
        ('et', 'Weapons', 'Ühel ööl kell 2.17 tõusevad kõik ühe klassi lapsed peale ühe voodist, astuvad pimedusse ja kaovad. Linn tahab teada, kes või mis selle taga on.'),
        ('en', 'Weapons', 'At 2:17 one night, every child in the same school class but one gets out of bed, walks into the dark and vanishes. The town wants to know who or what is behind it.'),
        ('ru', 'Орудия', 'Однажды ночью в 2:17 все дети из одного класса, кроме одного, встают с кроватей, уходят в темноту и исчезают. Город хочет знать, кто или что за этим стоит.')
    ) AS x (lang, title, description)
)
INSERT INTO movie_genres (movie_id, genre) SELECT m.id, g FROM m, unnest(ARRAY['HORROR', 'MYSTERY']) AS g;

WITH m AS (
    INSERT INTO movies (original_title, duration_min, age_rating, release_date, poster_url, original_language,
                        imdb_id, imdb_rating, director, cast_names)
    VALUES ('Frankenstein', 149, 'K-16', '2025-11-07', 'https://m.media-amazon.com/images/M/MV5BYzYzNDYxMTQtMTU4OS00MTdlLThhMTQtZjI4NGJmMTZmNmRiXkEyXkFqcGc@._V1_SX600.jpg', 'en',
            'tt1312221', 7.4, 'Guillermo del Toro', 'Oscar Isaac, Jacob Elordi, Christoph Waltz')
    RETURNING id
), t AS (
    INSERT INTO movie_translations (movie_id, lang, title, description)
    SELECT m.id, x.lang, x.title, x.description FROM m, (VALUES
        ('et', 'Frankenstein', 'Guillermo del Toro jutustab ümber Mary Shelley klassika: geniaalne ja upsakas Victor Frankenstein äratab ellu olendi ning katse hävitab nad mõlemad.'),
        ('en', 'Frankenstein', 'Guillermo del Toro retells Mary Shelley''s classic: brilliant, arrogant Victor Frankenstein brings a creature to life, and the experiment ruins them both.'),
        ('ru', 'Франкенштейн', 'Гильермо дель Торо по-своему пересказывает классику Мэри Шелли: блестящий и самовлюблённый Виктор Франкенштейн оживляет существо, и этот опыт губит их обоих.')
    ) AS x (lang, title, description)
)
INSERT INTO movie_genres (movie_id, genre) SELECT m.id, g FROM m, unnest(ARRAY['DRAMA', 'FANTASY', 'HORROR']) AS g;
