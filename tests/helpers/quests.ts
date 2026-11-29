import type { QuestData } from '../../src/core/types';
import part01 from '../../public/data/quests/part-01.json';
import part02 from '../../public/data/quests/part-02.json';
import part03 from '../../public/data/quests/part-03.json';
import part04 from '../../public/data/quests/part-04.json';
import part05 from '../../public/data/quests/part-05.json';
import part06 from '../../public/data/quests/part-06.json';
import part07 from '../../public/data/quests/part-07.json';
import part08 from '../../public/data/quests/part-08.json';
import part09 from '../../public/data/quests/part-09.json';
import part10 from '../../public/data/quests/part-10.json';

/** Toutes les quêtes (public/data/quests/part-*.json via index.json), aplaties. */
export const questsJson = [part01, part02, part03, part04, part05, part06, part07, part08, part09, part10].flat() as unknown as QuestData[];
