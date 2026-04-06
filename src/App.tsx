import React, { useState, useEffect } from 'react';
import { BookOpen, GraduationCap, History, Layers, PenTool, Sparkles, ChevronRight, ChevronDown, Loader2, Volume2, BookmarkPlus, CheckCircle2, Library, Calendar, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { generateLesson, LessonResponse, WordAnalysis, translateWord, analyzeSingleWord, VocabularyStorage, WordRecord } from './services/geminiService';
import ReactMarkdown from 'react-markdown';

import { IELTS_WORDS } from './constants';

const App: React.FC = () => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lesson, setLesson] = useState<LessonResponse | null>(null);
  const [expandedWord, setExpandedWord] = useState<string | null>(null);
  const [randomWord, setRandomWord] = useState<string>('');
  const [activePopup, setActivePopup] = useState<{ word: string, meaning: string, x: number, y: number, isLoading?: boolean } | null>(null);
  const [view, setView] = useState<'home' | 'review' | 'mastered' | 'book'>('home');
  const [dueWords, setDueWords] = useState<WordRecord[]>([]);
  const [masteredWords, setMasteredWords] = useState<WordRecord[]>([]);
  const [allWords, setAllWords] = useState<WordRecord[]>([]);
  const [apiKey, setApiKey] = useState<string>(localStorage.getItem('DEEPSEEK_API_KEY') || '');

  useEffect(() => {
    localStorage.setItem('DEEPSEEK_API_KEY', apiKey);
  }, [apiKey]);

  useEffect(() => {
    generateRandomWord();
    refreshBookData();
    const handleClickOutside = () => setActivePopup(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const refreshBookData = () => {
    const book = VocabularyStorage.getBook();
    setAllWords(book);
    setDueWords(VocabularyStorage.getDueWords());
    setMasteredWords(VocabularyStorage.getMasteredWords());
  };

  const handleWordClickInStory = async (e: React.MouseEvent, word: string) => {
    e.stopPropagation();
    const cleanWord = word.toLowerCase().replace(/[^a-z-]/g, '');
    if (!cleanWord) return;

    const rect = (e.target as HTMLElement).getBoundingClientRect();
    const parentRect = (e.target as HTMLElement).offsetParent?.getBoundingClientRect();
    
    if (!parentRect) return;

    const analysis = lesson?.analyses.find(a => a.word.toLowerCase() === cleanWord);
    
    if (analysis) {
      setActivePopup({
        word: analysis.word,
        meaning: analysis.meaning,
        x: rect.left - parentRect.left,
        y: rect.top - parentRect.top
      });
    } else {
      // For words not in the lesson, fetch translation
      setActivePopup({
        word: cleanWord,
        meaning: '翻译中...',
        x: rect.left - parentRect.left,
        y: rect.top - parentRect.top,
        isLoading: true
      });

      try {
        const meaning = await translateWord(cleanWord);
        setActivePopup(prev => prev ? { ...prev, meaning, isLoading: false } : null);
      } catch (error) {
        setActivePopup(prev => prev ? { ...prev, meaning: '翻译失败', isLoading: false } : null);
      }
    }
  };

  const navigateToDeepDive = async (word: string) => {
    setActivePopup(null);
    
    let analysis = lesson?.analyses.find(a => a.word.toLowerCase() === word.toLowerCase());
    
    if (!analysis) {
      setLoading(true);
      try {
        const newAnalysis = await analyzeSingleWord(word);
        setLesson(prev => prev ? { ...prev, analyses: [...prev.analyses, newAnalysis] } : null);
        analysis = newAnalysis;
      } catch (error) {
        console.error("Failed to analyze word:", error);
        setLoading(false);
        return;
      }
      setLoading(false);
    }

    setExpandedWord(analysis.word);
    setTimeout(() => {
      const element = document.getElementById(`word-${analysis?.word}`);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
  };

  const renderStory = () => {
    if (!lesson) return null;
    const words = lesson.story.split(/(\s+)/);
    return words.map((part, index) => {
      if (/\s+/.test(part)) return part;
      const cleanWord = part.toLowerCase().replace(/[^a-z-]/g, '');
      if (!cleanWord) return part;

      const isTarget = lesson.analyses.some(a => a.word.toLowerCase() === cleanWord);
      
      return (
        <span 
          key={index}
          onClick={(e) => handleWordClickInStory(e, cleanWord)}
          className={`cursor-pointer transition-colors ${isTarget ? 'border-b-2 border-dotted border-[#4A5D4E] font-bold text-[#4A5D4E]' : 'border-b border-transparent hover:border-[#9A9A9A] hover:bg-[#F0EEE9]'}`}
        >
          {part}
        </span>
      );
    });
  };

  const generateRandomWord = () => {
    const randomIndex = Math.floor(Math.random() * IELTS_WORDS.length);
    setRandomWord(IELTS_WORDS[randomIndex]);
  };

  const addRandomWordToInput = () => {
    if (input.includes(randomWord)) return;
    const separator = input.trim() ? '\\' : '';
    setInput(prev => prev.trim() + separator + randomWord);
    generateRandomWord();
  };

  const handleStartLesson = async () => {
    const words = input.split(/[\\/,\s\n，]+/).filter(w => w.trim().length > 0).slice(0, 20);
    console.log("Starting lesson with words:", words);
    if (words.length === 0) return;

    setLoading(true);
    setError(null);
    try {
      const data = await generateLesson(words);
      if (!data || !data.analyses || !Array.isArray(data.analyses) || data.analyses.length === 0 || !data.story) {
        console.error("Invalid data structure from AI:", data);
        throw new Error("AI 返回的数据不完整或格式错误，请尝试减少单词数量或重试。");
      }
      setLesson(data);
    } catch (err: any) {
      console.error("Failed to generate lesson:", err);
      setError(err.message || "生成精讲失败，请检查网络或稍后再试。");
    } finally {
      setLoading(false);
    }
  };

  const renderHome = () => (
    <div className="space-y-8">
      {/* Review Dashboard Summary */}
      {allWords.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <motion.button
            whileHover={{ y: -2 }}
            onClick={() => setView('review')}
            className="bg-white border border-[#E5E1D8] p-6 rounded-2xl shadow-sm flex flex-col justify-between group text-left"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="bg-[#4A5D4E]/10 p-2 rounded-lg text-[#4A5D4E]">
                <Calendar className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-md">今日复习</h3>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-bold text-[#4A5D4E]">{dueWords.length}</span>
              <p className="text-[10px] text-[#9A9A9A] uppercase font-sans">待复习</p>
            </div>
          </motion.button>

          <motion.button
            whileHover={{ y: -2 }}
            onClick={() => setView('book')}
            className="bg-white border border-[#E5E1D8] p-6 rounded-2xl shadow-sm flex flex-col justify-between group text-left"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="bg-[#6B6B6B]/10 p-2 rounded-lg text-[#6B6B6B]">
                <Library className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-md">单词册</h3>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-bold text-[#6B6B6B]">{allWords.length}</span>
              <p className="text-[10px] text-[#9A9A9A] uppercase font-sans">总词数</p>
            </div>
          </motion.button>

          <motion.button
            whileHover={{ y: -2 }}
            onClick={() => setView('mastered')}
            className="bg-white border border-[#E5E1D8] p-6 rounded-2xl shadow-sm flex flex-col justify-between group text-left"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="bg-[#B4A078]/10 p-2 rounded-lg text-[#B4A078]">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-md">熟读册</h3>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-bold text-[#B4A078]">{masteredWords.length}</span>
              <p className="text-[10px] text-[#9A9A9A] uppercase font-sans">已熟读</p>
            </div>
          </motion.button>
        </div>
      )}

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white border border-[#E5E1D8] rounded-2xl p-8 shadow-sm"
      >
        <div className="mb-8 p-4 bg-[#F9F8F4] border border-[#E5E1D8] rounded-xl">
          <h2 className="text-sm font-bold mb-2 flex items-center gap-2 text-[#4A5D4E]">
            <PenTool className="w-4 h-4" />
            设置 DeepSeek API Key
          </h2>
          <input
            type="password"
            className="w-full p-3 bg-white border border-[#E5E1D8] rounded-lg focus:ring-2 focus:ring-[#4A5D4E] focus:border-transparent outline-none transition-all font-mono text-sm"
            placeholder="在此输入您的 DeepSeek API Key..."
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
          />
          <p className="mt-2 text-[10px] text-[#9A9A9A]">
            * 您的 API Key 将仅保存在本地浏览器缓存中，不会上传到我们的服务器。
          </p>
        </div>

        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#4A5D4E]" />
          输入今日背诵的单词
        </h2>
        <textarea
          className="w-full h-40 p-4 bg-[#F9F8F4] border border-[#E5E1D8] rounded-xl focus:ring-2 focus:ring-[#4A5D4E] focus:border-transparent outline-none transition-all font-sans text-lg"
          placeholder="例如：transparent\shabby\insulin..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        
        {/* Random Word Feature */}
        <div className="mt-4 flex items-center justify-between bg-[#F0EEE9] p-3 rounded-lg border border-[#E5E1D8]">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#4A5D4E] uppercase tracking-wider">今日推荐词:</span>
            <span className="text-lg font-bold text-[#1A1A1A] font-serif">{randomWord}</span>
          </div>
          <div className="flex gap-2">
            <button 
              onClick={generateRandomWord}
              className="p-1.5 hover:bg-white/50 rounded-md transition-colors text-[#6B6B6B]"
              title="换一个"
            >
              <History className="w-4 h-4" />
            </button>
            <button 
              onClick={addRandomWordToInput}
              className="px-3 py-1 bg-[#4A5D4E] text-white text-xs font-bold rounded-md hover:bg-[#3A4D3E] transition-all"
            >
              加入学习列表
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            {error}
          </div>
        )}

        <button
          onClick={handleStartLesson}
          disabled={loading || !input.trim()}
          className="mt-6 w-full bg-[#4A5D4E] hover:bg-[#3A4D3E] text-white py-4 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              老师正在查阅典籍...
            </>
          ) : (
            <>
              <Sparkles className="w-5 h-5" />
              开始今日精讲
            </>
          )}
        </button>
      </motion.div>
    </div>
  );

  const renderReviewList = (words: WordRecord[], title: string, isReview: boolean) => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <button 
          onClick={() => setView('home')}
          className="flex items-center gap-2 text-[#4A5D4E] hover:underline font-sans text-sm"
        >
          <ArrowLeft className="w-4 h-4" /> 返回首页
        </button>
        <h2 className="text-2xl font-bold">{title}</h2>
        <div className="w-20"></div>
      </div>

      {words.length === 0 ? (
        <div className="text-center py-20 bg-white border border-[#E5E1D8] rounded-2xl">
          <Library className="w-12 h-12 text-[#E5E1D8] mx-auto mb-4" />
          <p className="text-[#9A9A9A]">暂无单词，快去学习并加入单词册吧！</p>
        </div>
      ) : (
        <div className="space-y-4">
          {words.map(record => (
            <WordCard 
              key={record.word} 
              item={record.analysis} 
              isExpanded={expandedWord === record.word}
              onToggle={() => setExpandedWord(expandedWord === record.word ? null : record.word)}
              isReview={isReview}
              onReviewComplete={() => {
                VocabularyStorage.updateReview(record.word);
                refreshBookData();
              }}
              onMarkMastered={() => {
                VocabularyStorage.markAsMastered(record.word);
                refreshBookData();
              }}
            />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FDFCF8] text-[#2C2C2C] font-serif">
      {/* Header */}
      <header className="bg-white border-b border-[#E5E1D8] py-8 px-6 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => { setLesson(null); setView('home'); }}>
            <div className="bg-[#4A5D4E] p-2 rounded-lg">
              <GraduationCap className="text-white w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#1A1A1A]">雅思词汇深度精讲</h1>
              <p className="text-sm text-[#6B6B6B] font-sans">资深英语老师陪伴式学习</p>
            </div>
          </div>
          <div className="hidden md:block text-right">
            <p className="text-xs text-[#9A9A9A] uppercase tracking-widest font-sans">Current Goal</p>
            <p className="text-sm font-medium text-[#4A5D4E]">IELTS Band 7.5+</p>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto py-12 px-6">
        {lesson ? (
          <div className="space-y-12">
            {/* Teacher's Tips */}
            <section className="bg-[#E9EDEA] border-l-4 border-[#4A5D4E] p-6 rounded-r-xl">
              <h3 className="text-lg font-bold text-[#4A5D4E] mb-2 flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                老师的叮嘱
              </h3>
              <div className="text-[#3A4D3E] leading-relaxed font-sans">
                {lesson.teacherTips ? (
                  <ReactMarkdown>{lesson.teacherTips}</ReactMarkdown>
                ) : (
                  <p>老师正在整理笔记...</p>
                )}
              </div>
            </section>

            {/* Word Analysis List */}
            <section>
              <h3 className="text-2xl font-bold mb-6 flex items-center gap-3">
                <History className="w-6 h-6 text-[#4A5D4E]" />
                单词前世今生
              </h3>
              <div className="space-y-4">
                {lesson.analyses.map((item, idx) => (
                  <WordCard 
                    key={item.word} 
                    item={item} 
                    isExpanded={expandedWord === item.word}
                    onToggle={() => setExpandedWord(expandedWord === item.word ? null : item.word)}
                    onAddToBook={() => {
                      VocabularyStorage.saveWord(item);
                      refreshBookData();
                    }}
                  />
                ))}
              </div>
            </section>

            {/* Daily Story */}
            <section className="bg-white border border-[#E5E1D8] rounded-2xl p-8 shadow-sm relative">
              <h3 className="text-2xl font-bold mb-6 flex items-center gap-3">
                <PenTool className="w-6 h-6 text-[#4A5D4E]" />
                今日语境短文
              </h3>
              <div className="prose prose-slate max-w-none">
                <div className="text-lg leading-loose text-[#333] font-serif">
                  {renderStory()}
                </div>
              </div>

              {/* Word Popup */}
              <AnimatePresence>
                {activePopup && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: 10 }}
                    style={{ 
                      position: 'absolute', 
                      left: activePopup.x - 20, 
                      top: activePopup.y - 100, // Adjusted for relative container
                      zIndex: 50 
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      navigateToDeepDive(activePopup.word);
                    }}
                    className="bg-[#4A5D4E] text-white p-3 rounded-lg shadow-xl cursor-pointer min-w-[120px] text-center group"
                  >
                    <div className="text-xs opacity-80 mb-1 font-sans">{activePopup.word}</div>
                    <div className="font-bold text-sm mb-1">
                      {activePopup.isLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                      ) : (
                        activePopup.meaning
                      )}
                    </div>
                    {!activePopup.isLoading && (
                      <div className="text-[10px] bg-white/20 py-0.5 rounded flex items-center justify-center gap-1 group-hover:bg-white/30 transition-colors">
                        查看深度精讲 <ChevronRight className="w-3 h-3" />
                      </div>
                    )}
                    {/* Triangle pointer */}
                    <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[8px] border-t-[#4A5D4E]"></div>
                  </motion.div>
                )}
              </AnimatePresence>

              <button 
                onClick={() => setLesson(null)}
                className="mt-8 text-[#4A5D4E] font-medium flex items-center gap-1 hover:underline"
              >
                学习新的一组单词 <ChevronRight className="w-4 h-4" />
              </button>
            </section>
          </div>
        ) : (
          <>
            {view === 'home' && renderHome()}
            {view === 'review' && renderReviewList(dueWords, '今日复习计划', true)}
            {view === 'mastered' && renderReviewList(masteredWords, '熟读册', false)}
            {view === 'book' && renderReviewList(allWords, '我的单词册', false)}
          </>
        )}
      </main>
    </div>
  );
};

const WordCard: React.FC<{ 
  item: WordAnalysis, 
  isExpanded: boolean, 
  onToggle: () => void,
  onAddToBook?: () => void,
  isReview?: boolean,
  onReviewComplete?: () => void,
  onMarkMastered?: () => void
}> = ({ item, isExpanded, onToggle, onAddToBook, isReview, onReviewComplete, onMarkMastered }) => {
  const [isAdded, setIsAdded] = useState(false);

  const playAudio = (e: React.MouseEvent) => {
    e.stopPropagation();
    const utterance = new SpeechSynthesisUtterance(item.word);
    utterance.lang = 'en-GB'; // IELTS often focuses on British English
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div 
      id={`word-${item.word}`}
      className="bg-white border border-[#E5E1D8] rounded-xl overflow-hidden transition-all hover:shadow-md scroll-mt-24"
    >
      <div className="flex items-center pr-4">
        <button 
          onClick={onToggle}
          className="flex-1 text-left p-5 flex items-center justify-between group"
        >
          <div className="flex items-baseline gap-4 flex-wrap">
            <span className="text-xl font-bold text-[#1A1A1A]">{item.word}</span>
            <div className="flex items-center gap-2">
              <span className="text-sm text-[#6B6B6B] font-sans">[{item.phonetic}]</span>
              <button 
                onClick={playAudio}
                className="p-1.5 rounded-full hover:bg-[#E9EDEA] text-[#4A5D4E] transition-colors"
                title="播放发音"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
            <span className="text-md text-[#4A5D4E]">{item.meaning}</span>
          </div>
          {isExpanded ? <ChevronDown className="w-5 h-5 text-[#9A9A9A]" /> : <ChevronRight className="w-5 h-5 text-[#9A9A9A]" />}
        </button>

        <div className="flex items-center gap-2">
          {onAddToBook && (
            <button 
              onClick={(e) => {
                e.stopPropagation();
                onAddToBook();
                setIsAdded(true);
              }}
              disabled={isAdded}
              className={`p-2 rounded-lg transition-all ${isAdded ? 'text-[#B4A078] bg-[#B4A078]/10' : 'text-[#4A5D4E] hover:bg-[#4A5D4E]/10'}`}
              title="加入单词册"
            >
              {isAdded ? <CheckCircle2 className="w-5 h-5" /> : <BookmarkPlus className="w-5 h-5" />}
            </button>
          )}
          {isReview && onReviewComplete && (
            <button 
              onClick={(e) => {
                e.stopPropagation();
                onReviewComplete();
              }}
              className="p-2 rounded-lg text-[#4A5D4E] hover:bg-[#4A5D4E]/10"
              title="完成本次复习"
            >
              <History className="w-5 h-5" />
            </button>
          )}
          {onMarkMastered && (
            <button 
              onClick={(e) => {
                e.stopPropagation();
                onMarkMastered();
              }}
              className="p-2 rounded-lg text-[#B4A078] hover:bg-[#B4A078]/10"
              title="标记为熟读"
            >
              <CheckCircle2 className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-[#F0EEE9] bg-[#FAF9F6] p-6 space-y-6"
          >
            {/* Etymology */}
            <div>
              <h4 className="text-sm font-bold text-[#4A5D4E] uppercase tracking-widest mb-3 flex items-center gap-2">
                <History className="w-4 h-4" />
                词源故事
              </h4>
              <div className="space-y-2 text-[#444] leading-relaxed font-sans">
                <p><span className="font-semibold">起源：</span>{item.etymology.origin}</p>
                <p><span className="font-semibold">演变：</span>{item.etymology.evolution}</p>
                <p className="bg-white p-3 rounded-lg border border-[#E5E1D8] italic">
                  “{item.etymology.story}”
                </p>
              </div>
            </div>

            {/* Word Family */}
            <div>
              <h4 className="text-sm font-bold text-[#4A5D4E] uppercase tracking-widest mb-3 flex items-center gap-2">
                <Layers className="w-4 h-4" />
                词族扩展
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-sans">
                {Object.entries(item.wordFamily).map(([key, val]) => val && (
                  <div key={key} className="bg-white p-2 rounded border border-[#E5E1D8] text-center">
                    <span className="block text-[10px] text-[#9A9A9A] uppercase">{key}</span>
                    <span className="text-sm font-medium">{val}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Example */}
            <div>
              <h4 className="text-sm font-bold text-[#4A5D4E] uppercase tracking-widest mb-2">雅思例句</h4>
              <p className="text-[#1A1A1A] leading-relaxed italic">
                {item.example}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default App;
