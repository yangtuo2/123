import { GoogleGenAI, Type } from "@google/genai";

const getAI = () => {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error("GEMINI_API_KEY is missing. Please check your environment variables.");
  }
  return new GoogleGenAI({ apiKey: key });
};

export interface WordAnalysis {
  word: string;
  phonetic: string;
  meaning: string;
  etymology: {
    origin: string;
    evolution: string;
    story: string;
  };
  wordFamily: {
    noun?: string;
    verb?: string;
    adj?: string;
    adv?: string;
  };
  example: string;
}

export interface LessonResponse {
  analyses: WordAnalysis[];
  story: string;
  teacherTips: string;
}

export async function generateLesson(words: string[]): Promise<LessonResponse> {
  const ai = getAI();
  const prompt = `You are a senior English teacher. Analyze these ${words.length} words for a 25-year-old Chinese student preparing for IELTS. 
  Words: ${words.join(", ")}.
  
  For each word, provide:
  1. Phonetic symbol.
  2. Chinese meaning (MUST include part of speech, e.g., n. 苹果, adj. 漂亮的. DO NOT include Pinyin).
  3. Detailed Etymology (Origin, Evolution, and a memorable story).
  4. Word Family (Noun, Verb, Adj, Adv forms if applicable).
  5. An IELTS-style example sentence.
  
  Then, write a short story (about 150 words) in English incorporating ALL provided words.
  Finally, provide 3 "Teacher's Tips" in Chinese.
  
  Output MUST be in JSON format.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          analyses: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                word: { type: Type.STRING },
                phonetic: { type: Type.STRING },
                meaning: { type: Type.STRING },
                etymology: {
                  type: Type.OBJECT,
                  properties: {
                    origin: { type: Type.STRING },
                    evolution: { type: Type.STRING },
                    story: { type: Type.STRING }
                  }
                },
                wordFamily: {
                  type: Type.OBJECT,
                  properties: {
                    noun: { type: Type.STRING },
                    verb: { type: Type.STRING },
                    adj: { type: Type.STRING },
                    adv: { type: Type.STRING }
                  }
                },
                example: { type: Type.STRING }
              }
            }
          },
          story: { type: Type.STRING },
          teacherTips: { type: Type.STRING }
        }
      }
    }
  });

  try {
    const text = response.text || "{}";
    const cleanJson = text.replace(/```json\n?/, "").replace(/\n?```/, "").trim();
    return JSON.parse(cleanJson);
  } catch (e) {
    console.error("Failed to parse AI response as JSON:", response.text);
    throw new Error("AI 返回的数据解析失败，请重试。");
  }
}

export async function translateWord(word: string): Promise<string> {
  const ai = getAI();
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Translate the English word "${word}" to Chinese. 
      Provide the part of speech (e.g., n., v., adj.) followed by the most common concise meaning. 
      Example: "n. 苹果" or "adj. 漂亮的".
      DO NOT include Pinyin.`,
    });
    return response.text.trim();
  } catch (e) {
    console.error("Failed to translate word:", word, e);
    return "翻译失败";
  }
}

export async function analyzeSingleWord(word: string): Promise<WordAnalysis> {
  const ai = getAI();
  const prompt = `Analyze this word for a 25-year-old Chinese student preparing for IELTS. 
  Word: ${word}.
  
  Provide:
  1. Phonetic symbol.
  2. Chinese meaning (MUST include part of speech, e.g., n. 苹果, adj. 漂亮的. DO NOT include Pinyin).
  3. Detailed Etymology (Origin, Evolution, and a memorable story).
  4. Word Family (Noun, Verb, Adj, Adv forms if applicable).
  5. An IELTS-style example sentence.
  
  Output MUST be in JSON format.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          word: { type: Type.STRING },
          phonetic: { type: Type.STRING },
          meaning: { type: Type.STRING },
          etymology: {
            type: Type.OBJECT,
            properties: {
              origin: { type: Type.STRING },
              evolution: { type: Type.STRING },
              story: { type: Type.STRING }
            }
          },
          wordFamily: {
            type: Type.OBJECT,
            properties: {
              noun: { type: Type.STRING },
              verb: { type: Type.STRING },
              adj: { type: Type.STRING },
              adv: { type: Type.STRING }
            }
          },
          example: { type: Type.STRING }
        }
      }
    }
  });

  try {
    const text = response.text || "{}";
    const cleanJson = text.replace(/```json\n?/, "").replace(/\n?```/, "").trim();
    return JSON.parse(cleanJson);
  } catch (e) {
    console.error("Failed to parse AI response as JSON:", response.text);
    throw new Error("AI 返回的数据解析失败，请重试。");
  }
}

export interface WordRecord {
  word: string;
  analysis: WordAnalysis;
  addedAt: number;
  nextReviewAt: number;
  reviewCount: number;
  isMastered: boolean;
}

const REVIEW_INTERVALS = [
  1 * 24 * 60 * 60 * 1000,  // 1 day
  2 * 24 * 60 * 60 * 1000,  // 2 days
  4 * 24 * 60 * 60 * 1000,  // 4 days
  7 * 24 * 60 * 60 * 1000,  // 7 days
  15 * 24 * 60 * 60 * 1000, // 15 days
  30 * 24 * 60 * 60 * 1000  // 30 days
];

export const VocabularyStorage = {
  saveWord: (analysis: WordAnalysis) => {
    const book = VocabularyStorage.getBook();
    if (book.find(w => w.word.toLowerCase() === analysis.word.toLowerCase())) return;

    const newRecord: WordRecord = {
      word: analysis.word,
      analysis,
      addedAt: Date.now(),
      nextReviewAt: Date.now() + REVIEW_INTERVALS[0],
      reviewCount: 0,
      isMastered: false
    };

    localStorage.setItem('vocabulary_book', JSON.stringify([...book, newRecord]));
  },

  getBook: (): WordRecord[] => {
    try {
      const data = localStorage.getItem('vocabulary_book');
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error("Failed to parse vocabulary book from localStorage:", e);
      return [];
    }
  },

  updateReview: (word: string) => {
    const book = VocabularyStorage.getBook();
    const updated = book.map(w => {
      if (w.word.toLowerCase() === word.toLowerCase()) {
        const nextCount = w.reviewCount + 1;
        const interval = REVIEW_INTERVALS[nextCount] || REVIEW_INTERVALS[REVIEW_INTERVALS.length - 1];
        return {
          ...w,
          reviewCount: nextCount,
          nextReviewAt: Date.now() + interval
        };
      }
      return w;
    });
    localStorage.setItem('vocabulary_book', JSON.stringify(updated));
  },

  markAsMastered: (word: string) => {
    const book = VocabularyStorage.getBook();
    const updated = book.map(w => {
      if (w.word.toLowerCase() === word.toLowerCase()) {
        return { ...w, isMastered: true };
      }
      return w;
    });
    localStorage.setItem('vocabulary_book', JSON.stringify(updated));
  },

  getDueWords: (): WordRecord[] => {
    const book = VocabularyStorage.getBook();
    const now = Date.now();
    return book.filter(w => !w.isMastered && w.nextReviewAt <= now);
  },

  getMasteredWords: (): WordRecord[] => {
    const book = VocabularyStorage.getBook();
    return book.filter(w => w.isMastered);
  }
};
