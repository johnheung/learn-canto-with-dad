import { Sentence, Unit, Word } from '@/lib/types';

// The polite spoken version of the course: what you'd say to elders, at work or to people
// you've just met. It is still spoken Cantonese (係, 唔, 佢), not written Chinese (是, 不, 他).
// Words and sentences not listed here have no politer version and are the same in both styles.
// NOTE: should be reviewed by a native Cantonese speaker before release.

type Entry = [hanzi: string, jyutping: string, english: string, alt?: string[]];

/** Casual word id → its polite version. The id is kept, so both share one progress record. */
const FORMAL_WORDS: Record<string, Entry> = {
  // Greetings
  拜拜: ['再見', 'zoi3 gin3', 'goodbye', ['bye', 'bye bye']],
  多謝: ['感謝', 'gam2 ze6', 'thank you (formal)', ['thanks', 'thank you']],
  咩: ['乜嘢', 'mat1 je5', 'what'],
  // Numbers
  個: ['位', 'wai2', 'measure word (people, polite)', ['measure word']],
  // Food & Drink
  要: ['想要', 'soeng2 jiu3', 'would like (something)', ['would like', 'want']],
  餐牌: ['菜單', 'coi3 daan1', 'menu'],
  好食: ['美味', 'mei5 mei6', 'delicious', ['tasty']],
  埋單: ['結帳', 'git3 zoeng3', 'to settle the bill', ['bill', 'the bill', 'check', 'pay the bill']],
  // Family
  爸爸: ['父親', 'fu6 can1', 'father', ['dad']],
  媽媽: ['母親', 'mou5 can1', 'mother', ['mum', 'mom']],
  哥哥: ['兄長', 'hing1 zoeng2', 'elder brother', ['older brother']],
  家姐: ['姐姐', 'ze4 ze1', 'elder sister', ['older sister']],
  屋企人: ['家人', 'gaa1 jan4', 'family members', ['family']],
  細佬: ['弟弟', 'dai4 dai2', 'younger brother'],
  細妹: ['妹妹', 'mui4 mui2', 'younger sister'],
  仔: ['兒子', 'ji4 zi2', 'son'],
  女: ['女兒', 'neoi5 ji4', 'daughter'],
  屋企: ['住所', 'zyu6 so2', 'residence', ['home']],
  老公: ['丈夫', 'zoeng6 fu1', 'husband'],
  老婆: ['太太', 'taai3 taai2', 'wife'],
  男仔: ['男士', 'naam4 si6', 'gentleman', ['man']],
  女仔: ['女士', 'neoi5 si6', 'lady', ['woman']],
  大: ['年長', 'nin4 zoeng2', 'older (in age)', ['older', 'elder']],
  細: ['年輕', 'nin4 hing1', 'young', ['younger']],
  // Time
  聽日: ['明日', 'ming4 jat6', 'tomorrow'],
  琴日: ['昨日', 'zok6 jat6', 'yesterday'],
  而家: ['現在', 'jin6 zoi6', 'now'],
  夜: ['晚上', 'maan5 soeng6', 'evening / night', ['evening', 'night']],
  號: ['日', 'jat6', 'day of the month', ['date']],
  // Getting Around
  廁所: ['洗手間', 'sai2 sau2 gaan1', 'restroom', ['toilet', 'bathroom']],
  地鐵: ['港鐵', 'gong2 tit3', 'MTR', ['subway', 'metro']],
  搭: ['乘搭', 'sing4 daap3', 'to travel by', ['take', 'ride']],
  行路: ['步行', 'bou6 hang4', 'to go on foot', ['walk', 'to walk']],
  // Shopping
  買: ['購買', 'gau3 maai5', 'to purchase', ['purchase', 'buy']],
  蚊: ['元', 'jyun4', 'dollars', ['dollar']],
  幾錢: ['幾多錢', 'gei2 do1 cin2', 'how much (money)', ['how much']],
  平: ['便宜', 'pin4 ji4', 'inexpensive', ['cheap']],
  貴: ['昂貴', 'ngong4 gwai3', 'costly', ['expensive']],
  啲: ['少少', 'siu2 siu2', 'a little', ['a bit']],
  得: ['可以', 'ho2 ji5', 'can / may', ['can', 'may', 'ok']],
  衫: ['衣服', 'ji1 fuk6', 'clothing', ['clothes', 'shirt', 'top']],
  // Daily Life
  鍾意: ['喜歡', 'hei2 fun1', 'to be fond of', ['like', 'to like']],
  想: ['希望', 'hei1 mong6', 'to wish to (do)', ['wish', 'hope', 'want to', 'would like']],
  睇: ['觀看', 'gun1 hon3', 'to view / watch', ['view', 'watch', 'look', 'see']],
  返工: ['上班', 'soeng5 baan1', 'to go to work', ['go to work', 'work']],
  起身: ['起床', 'hei2 cong4', 'to rise (from bed)', ['get up', 'wake up']],
  沖涼: ['沐浴', 'muk6 juk6', 'to bathe', ['bathe', 'shower', 'take a shower']],
  瞓覺: ['睡覺', 'seoi6 gaau3', 'to sleep', ['sleep']],
  返屋企: ['回家', 'wui4 gaa1', 'to return home', ['go home', 'return home']],
  攰: ['疲倦', 'pei4 gyun6', 'weary', ['tired']],
  熱: ['炎熱', 'jim4 jit6', 'hot (weather)', ['hot']],
  凍: ['寒冷', 'hon4 laang5', 'cold (weather)', ['cold']],
  落雨: ['有雨', 'jau5 jyu5', 'rainy (forecast)', ['rain', 'rainy', 'raining']],
  開心: ['高興', 'gou1 hing3', 'pleased', ['happy', 'glad']],
  頸渴: ['口渴', 'hau2 hot3', 'thirsty'],
};

/** Casual sentence id → its polite version, tokens separated by `|` as in course.ts. */
const FORMAL_SENTENCES: Record<string, Entry> = {
  // Greetings
  多謝你: ['感謝|你', 'gam2 ze6|nei5', 'thank you'],
  你叫咩名: ['請問|你|叫|乜嘢|名', 'cing2 man6|nei5|giu3|mat1 je5|meng2', 'may I ask what your name is', ['may I ask your name']],
  我叫阿明: ['我|叫|陳大明', 'ngo5|giu3|can4 daai6 ming4', 'my name is Chan Tai Ming', ['I am called Chan Tai Ming']],
  你好嗎: ['你|近來|好|嗎', 'nei5|gan6 loi4|hou2|maa3', 'how have you been recently', ['how have you been']],
  // Numbers
  有幾多個人: ['有|幾多|位|客人', 'jau5|gei2 do1|wai2|haak3 jan4', 'how many guests are there'],
  有五個人: ['有|五|位|客人', 'jau5|ng5|wai2|haak3 jan4', 'there are five guests'],
  有兩個學生: ['有|兩|位|學生', 'jau5|loeng5|wai2|hok6 saang1', 'there are two students'],
  // Food & Drink
  你飲唔飲咖啡: ['請問|你|飲|唔|飲|咖啡', 'cing2 man6|nei5|jam2|m4|jam2|gaa3 fe1', 'may I ask if you drink coffee'],
  你食唔食魚: ['請問|你|食|唔|食|魚', 'cing2 man6|nei5|sik6|m4|sik6|jyu4', 'may I ask if you eat fish'],
  我要一杯茶: ['我|想要|一|杯|茶', 'ngo5|soeng2 jiu3|jat1|bui1|caa4', 'I would like a cup of tea'],
  唔該埋單: ['唔該|結帳', 'm4 goi1|git3 zoeng3', 'the bill please', ['check please']],
  好好食: ['非常|美味', 'fei1 soeng4|mei5 mei6', 'it is very delicious', ['very delicious', 'it is very tasty']],
  我要蝦餃: ['我|想要|蝦餃', 'ngo5|soeng2 jiu3|haa1 gaau2', 'I would like shrimp dumplings'],
  點心好好食: ['點心|非常|美味', 'dim2 sam1|fei1 soeng4|mei5 mei6', 'dim sum is very delicious', ['dim sum is very tasty']],
  你食唔食燒賣: ['請問|你|食|唔|食|燒賣', 'cing2 man6|nei5|sik6|m4|sik6|siu1 maai2', 'may I ask if you eat siu mai'],
  // Family
  佢係我媽媽: ['佢|係|我|母親', 'keoi5|hai6|ngo5|mou5 can1', 'she is my mother'],
  佢係我爸爸: ['佢|係|我|父親', 'keoi5|hai6|ngo5|fu6 can1', 'he is my father'],
  我有一個家姐: ['我|有|一|個|姐姐', 'ngo5|jau5|jat1|go3|ze4 ze1', 'I have one elder sister', ['I have an elder sister']],
  我有兩個細佬: ['我|有|兩|個|弟弟', 'ngo5|jau5|loeng5|go3|dai4 dai2', 'I have two younger brothers'],
  佢係我個仔: ['佢|係|我|嘅|兒子', 'keoi5|hai6|ngo5|ge3|ji4 zi2', 'he is my son'],
  佢係我個女: ['佢|係|我|嘅|女兒', 'keoi5|hai6|ngo5|ge3|neoi5 ji4', 'she is my daughter'],
  佢係我老婆: ['佢|係|我|太太', 'keoi5|hai6|ngo5|taai3 taai2', 'she is my wife'],
  我有三個朋友: ['我|有|三|位|朋友', 'ngo5|jau5|saam1|wai2|pang4 jau5', 'I have three friends'],
  你幾多歲: ['請問|你|幾多|歲', 'cing2 man6|nei5|gei2 do1|seoi3', 'may I ask how old you are', ['may I ask your age']],
  我爸爸係老師: ['我|父親|係|老師', 'ngo5|fu6 can1|hai6|lou5 si1', 'my father is a teacher'],
  我媽媽係醫生: ['我|母親|係|醫生', 'ngo5|mou5 can1|hai6|ji1 sang1', 'my mother is a doctor'],
  // Time
  聽日見: ['明日|見', 'ming4 jat6|gin3', 'see you tomorrow'],
  我而家食飯: ['我|現在|食|飯', 'ngo5|jin6 zoi6|sik6|faan6', 'I am eating now'],
  琴日我食麵: ['昨日|我|食|麵', 'zok6 jat6|ngo5|sik6|min6', 'yesterday I ate noodles'],
  而家幾點: ['請問|現在|幾|點', 'cing2 man6|jin6 zoi6|gei2|dim2', 'may I ask what time it is now', ['may I ask what time it is']],
  而家三點: ['現在|三|點', 'jin6 zoi6|saam1|dim2', "it is three o'clock now"],
  聽日係星期日: ['明日|係|星期日', 'ming4 jat6|hai6|sing1 kei4 jat6', 'tomorrow is Sunday'],
  琴日係星期五: ['昨日|係|星期五', 'zok6 jat6|hai6|sing1 kei4 ng5', 'yesterday was Friday'],
  今日係五月三號: ['今日|係|五|月|三|日', 'gam1 jat6|hai6|ng5|jyut6|saam1|jat6', 'today is the third of May', ['today is May third']],
  我生日係八月: ['我|嘅|生日|係|八|月', 'ngo5|ge3|saang1 jat6|hai6|baat3|jyut6', 'my birthday is in August'],
  // Getting Around
  你去邊度: ['請問|你|去|邊度', 'cing2 man6|nei5|heoi3|bin1 dou6', 'may I ask where you are going'],
  廁所喺邊度: ['請問|洗手間|喺|邊度', 'cing2 man6|sai2 sau2 gaan1|hai2|bin1 dou6', 'may I ask where the restroom is', ['may I ask where the toilet is', 'may I ask where the bathroom is']],
  我搭地鐵: ['我|乘搭|港鐵', 'ngo5|sing4 daap3|gong2 tit3', 'I travel by MTR', ['I take the MTR']],
  佢搭的士: ['佢|乘搭|的士', 'keoi5|sing4 daap3|dik1 si2', 'she travels by taxi', ['he travels by taxi', 'she takes a taxi', 'he takes a taxi']],
  我行路去學校: ['我|步行|去|學校', 'ngo5|bou6 hang4|heoi3|hok6 haau6', 'I go to school on foot', ['I walk to school']],
  左轉: ['請|向|左|轉', 'cing2|hoeng3|zo2|zyun3', 'please turn left'],
  右轉: ['請|向|右|轉', 'cing2|hoeng3|jau6|zyun3', 'please turn right'],
  學校好遠: ['學校|非常|遠', 'hok6 haau6|fei1 soeng4|jyun5', 'the school is very far away', ['the school is very far']],
  // Shopping
  呢個幾錢: ['請問|呢個|幾多錢', 'cing2 man6|ni1 go3|gei2 do1 cin2', 'may I ask how much this is'],
  五十蚊: ['五|十|元', 'ng5|sap6|jyun4', 'fifty dollars'],
  我要呢個: ['我|想要|呢個', 'ngo5|soeng2 jiu3|ni1 go3', 'I would like this one'],
  太貴喇: ['價錢|太|昂貴', 'gaa3 cin4|taai3|ngong4 gwai3', 'the price is too high'],
  呢個好平: ['呢個|非常|便宜', 'ni1 go3|fei1 soeng4|pin4 ji4', 'this one is very inexpensive', ['this one is very cheap']],
  平啲得唔得: ['可以|便宜|少少|嗎', 'ho2 ji5|pin4 ji4|siu2 siu2|maa3', 'could it be a little cheaper', ['can it be a little cheaper']],
  我買一件衫: ['我|購買|一|件|衣服', 'ngo5|gau3 maai5|jat1|gin6|ji1 fuk6', 'I am purchasing one item of clothing', ['I am purchasing an item of clothing']],
  我要着鞋: ['我|需要|着|鞋', 'ngo5|seoi1 jiu3|zoek3|haai4', 'I need to put on my shoes', ['I need to put on shoes', 'I have to put on my shoes']],
  呢對鞋好貴: ['呢|對|鞋|非常|昂貴', 'ni1|deoi3|haai4|fei1 soeng4|ngong4 gwai3', 'these shoes are very costly', ['these shoes are very expensive']],
  我要紅色嘅: ['我|想要|紅色|嘅', 'ngo5|soeng2 jiu3|hung4 sik1|ge3', 'I would like the red one'],
  呢件衫係藍色: ['呢|件|衣服|係|藍色', 'ni1|gin6|ji1 fuk6|hai6|laam4 sik1', 'this item of clothing is blue'],
  你鍾意咩顏色: ['請問|你|喜歡|乜嘢|顏色', 'cing2 man6|nei5|hei2 fun1|mat1 je5|ngaan4 sik1', 'may I ask what colour you like', ['may I ask what color you like']],
  // Daily Life
  我鍾意飲茶: ['我|喜歡|飲|茶', 'ngo5|hei2 fun1|jam2|caa4', 'I am fond of drinking tea', ['I like drinking tea']],
  我想睇戲: ['我|希望|觀看|電影', 'ngo5|hei1 mong6|gun1 hon3|din6 jing2', 'I wish to watch a film', ['I wish to watch a movie']],
  你做緊乜嘢: ['請問|你|做|緊|乜嘢', 'cing2 man6|nei5|zou6|gan2|mat1 je5', 'may I ask what you are doing'],
  我好攰: ['我|非常|疲倦', 'ngo5|fei1 soeng4|pei4 gyun6', 'I am very weary', ['I am very tired']],
  我想瞓覺: ['我|希望|睡覺', 'ngo5|hei1 mong6|seoi6 gaau3', 'I wish to sleep'],
  我七點起身: ['我|七|點|起床', 'ngo5|cat1|dim2|hei2 cong4', "I rise at seven o'clock", ["I get up at seven o'clock"]],
  今日好熱: ['今日|非常|炎熱', 'gam1 jat6|fei1 soeng4|jim4 jit6', 'it is very hot today', ['today is very hot']],
  聽日會落雨: ['明日|會|有雨', 'ming4 jat6|wui5|jau5 jyu5', 'there will be rain tomorrow', ['it will rain tomorrow']],
  今日天氣好好: ['今日|天氣|非常|好', 'gam1 jat6|tin1 hei3|fei1 soeng4|hou2', 'the weather is very good today', ['the weather is very nice today']],
  我好開心: ['我|非常|高興', 'ngo5|fei1 soeng4|gou1 hing3', 'I am very pleased', ['I am very happy']],
  我好肚餓: ['我|非常|肚餓', 'ngo5|fei1 soeng4|tou5 ngo6', 'I am very hungry'],
  你頸渴嗎: ['請問|你|口渴|嗎', 'cing2 man6|nei5|hau2 hot3|maa3', 'may I ask if you are thirsty'],
};

const FORMAL_UNIT_TITLES: Record<string, string> = { u4: '家人', u7: '購物' };

/** Every id with a polite version, so the tests can check none is misspelt. */
export const formalWordIds = Object.keys(FORMAL_WORDS);
export const formalSentenceIds = Object.keys(FORMAL_SENTENCES);

/** True when the word is different in the two styles. */
export function hasFormalVersion(wordId: string): boolean {
  return Object.prototype.hasOwnProperty.call(FORMAL_WORDS, wordId);
}

function formalWord(word: Word): Word {
  if (!hasFormalVersion(word.id)) return word;
  const [hanzi, jyutping, english, alt] = FORMAL_WORDS[word.id];
  return { ...word, hanzi, jyutping, english, alt };
}

function formalSentence(sentence: Sentence): Sentence {
  const entry = FORMAL_SENTENCES[sentence.id];
  if (!entry) return sentence;
  const [hanzi, jyutping, english, alt] = entry;
  const h = hanzi.split('|');
  const j = jyutping.split('|');
  if (h.length !== j.length) throw new Error(`Token mismatch in sentence ${hanzi}`);
  return { id: sentence.id, tokens: h.map((t, i) => ({ hanzi: t, jyutping: j[i] })), english, alt };
}

/** The same units and lessons with polite words, sentences and translations. */
export function toFormal(units: Unit[]): Unit[] {
  return units.map((u) => ({
    ...u,
    hanziTitle: FORMAL_UNIT_TITLES[u.id] ?? u.hanziTitle,
    lessons: u.lessons.map((l) => ({
      ...l,
      words: l.words.map(formalWord),
      sentences: l.sentences.map(formalSentence),
    })),
  }));
}
