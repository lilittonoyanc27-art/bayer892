import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  BookOpen,
  HelpCircle,
  Layers,
  Languages,
  Volume2,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Trophy,
  Search,
  Sparkles,
  Check,
  ChevronRight,
  Info,
  Play,
  Heart
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

// --- Speech Synthesis Utility ---
const speakSpanish = (text: string) => {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "es-ES";
    utterance.rate = 0.85; // slightly slower for learners
    window.speechSynthesis.speak(utterance);
  }
};

// --- Web Audio Sound Synthesizer (0 external dependencies) ---
const playTone = (freq: number, type: OscillatorType, duration: number) => {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (e) {
    // AudioContext blocked/unsupported
  }
};

const playSuccessSound = () => {
  playTone(523.25, "sine", 0.12); // C5
  setTimeout(() => playTone(659.25, "sine", 0.18), 100); // E5
};

const playErrorSound = () => {
  playTone(180, "triangle", 0.22);
};

const playVictorySound = () => {
  const notes = [261.63, 329.63, 392.00, 523.25, 659.25]; // C4, E4, G4, C5, E5
  notes.forEach((freq, idx) => {
    setTimeout(() => playTone(freq, "sine", 0.22), idx * 120);
  });
};

const playClickSound = () => {
  playTone(800, "sine", 0.04);
};

// --- Static Data ---
interface VocabularyWord {
  id: number;
  sp: string;
  hy: string;
  type: "verb" | "noun" | "adjective";
  context: string;
}

const vocabularyWords: VocabularyWord[] = [
  { id: 1, sp: "inflar", hy: "փչել, ուռեցնել", type: "verb", context: "y empieza a inflar un globo rojo." },
  { id: 2, sp: "llenar", hy: "լցնել", type: "verb", context: "Carlos llena una botella con agua." },
  { id: 3, sp: "llevar", hy: "տանել", type: "verb", context: "Él lleva la botella a la mesa." },
  { id: 4, sp: "traer", hy: "բերել", type: "verb", context: "Lucía trae una pelota para jugar." },
  { id: 5, sp: "poner", hy: "դնել", type: "verb", context: "Carlos pone la pelota en el suelo." },
  { id: 6, sp: "lavar", hy: "լվանալ", type: "verb", context: "Primero lava la mesa con agua." },
  { id: 7, sp: "secar", hy: "չորացնել", type: "verb", context: "Después seca la mesa con una toalla." },
  { id: 8, sp: "limpiar", hy: "մաքրել", type: "verb", context: "Lucía quiere limpiar la mesa." },
  { id: 9, sp: "elegir", hy: "ընտրել", type: "verb", context: "cómo elegir los globos para la fiesta." },
  { id: 10, sp: "enseñar", hy: "սովորեցնել", type: "verb", context: "Lucía enseña a Carlos cómo elegir..." },
  { id: 11, sp: "contar", hy: "պատմել / հաշվել", type: "verb", context: "Carlos cuenta los globos: uno, dos, tres..." },
  { id: 12, sp: "el globo", hy: "փուչիկ", type: "noun", context: "El globo es grande." },
  { id: 13, sp: "la pelota", hy: "գնդակ", type: "noun", context: "La pelota es azul y muy bonita." },
  { id: 14, sp: "fuerte", hy: "ուժեղ", type: "adjective", context: "Tiene fuerza o intensidad." },
  { id: 15, sp: "revisar", hy: "ստուգել", type: "verb", context: "Carlos revisa la luz." },
  { id: 16, sp: "levantar", hy: "բարձրացնել", type: "verb", context: "Luego levanta la pelota y la guarda..." },
  { id: 17, sp: "guardar", hy: "պահել", type: "verb", context: "y la guarda en una bolsa." },
  { id: 18, sp: "sacar", hy: "հանել", type: "verb", context: "Ella saca los globos de una caja." },
  { id: 19, sp: "encender", hy: "միացնել", type: "verb", context: "Él enciende la luz y después la apaga." },
  { id: 20, sp: "apagar", hy: "անջատել", type: "verb", context: "Él enciende la luz y después la apaga." }
];

interface StorySentence {
  id: number;
  sp: string;
  hy: string;
  paragraph: number;
  keyWords: number[];
}

const storySentences: StorySentence[] = [
  // Paragraph 1
  { id: 1, sp: "Hoy Carlos y Lucía están en casa.", hy: "Այսօր Կառլոսն ու Լուսիան տանն են։", paragraph: 1, keyWords: [] },
  
  // Paragraph 2
  { id: 2, sp: "Lucía quiere preparar una pequeña fiesta.", hy: "Լուսիան ուզում է պատրաստել փոքրիկ խնջույք։", paragraph: 2, keyWords: [] },
  { id: 3, sp: "Ella saca los globos de una caja y empieza a inflar un globo rojo.", hy: "Նա տուփից հանում է փուչիկները և սկսում է փչել կարմիր փուչիկը։", paragraph: 2, keyWords: [18, 12, 1] },
  { id: 4, sp: "Carlos ayuda a inflar otro globo.", hy: "Կառլոսը օգնում է փչել մեկ այլ փուչիկ։", paragraph: 2, keyWords: [1, 12] },
  { id: 5, sp: "El globo es grande.", hy: "Փուչիկը մեծ է։", paragraph: 2, keyWords: [12] },
  
  // Paragraph 3
  { id: 6, sp: "Después, Carlos llena una botella con agua.", hy: "Հետո Կառլոսը շիշը լցնում է ջրով։", paragraph: 3, keyWords: [2] },
  { id: 7, sp: "Él lleva la botella a la mesa.", hy: "Նա շիշը տանում է սեղանի մոտ։", paragraph: 3, keyWords: [3] },
  { id: 8, sp: "Lucía trae una pelota para jugar.", hy: "Լուսիան բերում է գնդակ՝ խաղալու համար։", paragraph: 3, keyWords: [4, 13] },
  { id: 9, sp: "La pelota es azul y muy bonita.", hy: "Գնդակը կապույտ է և շատ գեղեցիկ։", paragraph: 3, keyWords: [13] },
  
  // Paragraph 4
  { id: 10, sp: "Carlos pone la pelota en el suelo.", hy: "Կառլոսը գնդակը դնում է հատակին։", paragraph: 4, keyWords: [5, 13] },
  { id: 11, sp: "Luego levanta la pelota y la guarda en una bolsa.", hy: "Հետո նա բարձրացնում է գնդակը և պահում պայուսակի մեջ։", paragraph: 4, keyWords: [16, 13, 17] },
  
  // Paragraph 5
  { id: 12, sp: "Lucía quiere limpiar la mesa.", hy: "Լուսիան ուզում է մաքրել սեղանը։", paragraph: 5, keyWords: [8] },
  { id: 13, sp: "Primero lava la mesa con agua.", hy: "Սկզբում նա լվանում է սեղանը ջրով։", paragraph: 5, keyWords: [6] },
  { id: 14, sp: "Después seca la mesa con una toalla.", hy: "Հետո նա չորացնում է սեղանը սրբիչով։", paragraph: 5, keyWords: [7] },
  
  // Paragraph 6
  { id: 15, sp: "Carlos revisa la luz.", hy: "Կառլոսը ստուգում է լույսը։", paragraph: 6, keyWords: [15] },
  { id: 16, sp: "Él enciende la luz y después la apaga.", hy: "Նա միացնում է լույսը, հետո անջատում է։", paragraph: 6, keyWords: [19, 20] },
  
  // Paragraph 7
  { id: 17, sp: "Lucía enseña a Carlos cómo elegir los globos para la fiesta.", hy: "Լուսիան Կառլոսին սովորեցնում է՝ ինչպես ընտրել փուչիկները խնջույքի համար։", paragraph: 7, keyWords: [10, 9, 12] },
  { id: 18, sp: "Carlos cuenta los globos: uno, dos, tres, cuatro.", hy: "Կառլոսը հաշվում է փուչիկները՝ մեկ, երկու, երեք, չորս։", paragraph: 7, keyWords: [11, 12] },
  
  // Paragraph 8
  { id: 19, sp: "Al final, Carlos dice:", hy: "Վերջում Կառլոսն ասում է.", paragraph: 8, keyWords: [] },
  { id: 20, sp: "—¡Muy bien! Tenemos globos, agua y una pelota. La fiesta está lista.", hy: "— Շատ լավ։ Մենք ունենք փուչիկներ, ջուր և գնդակ։ Խնջույքը պատրաստ է։", paragraph: 8, keyWords: [12, 13] }
];

interface QuizQuestion {
  id: number;
  sp: string;
  hy: string;
  options: {
    sp: string;
    hy: string;
    isCorrect: boolean;
  }[];
}

const quizQuestions: QuizQuestion[] = [
  {
    id: 1,
    sp: "¿Dónde están Carlos y Lucía?",
    hy: "Որտե՞ղ են Կառլոսը և Լուսիան։",
    options: [
      { sp: "En la escuela", hy: "Դպրոցում", isCorrect: false },
      { sp: "En casa", hy: "Տանը", isCorrect: true },
      { sp: "En el parque", hy: "Այգում", isCorrect: false }
    ]
  },
  {
    id: 2,
    sp: "¿Qué quiere preparar Lucía?",
    hy: "Ի՞նչ է ուզում պատրաստել Լուսիան։",
    options: [
      { sp: "Una cena", hy: "Ընթրիք", isCorrect: false },
      { sp: "Un pastel", hy: "Տորթ", isCorrect: false },
      { sp: "Una pequeña fiesta", hy: "Փոքրիկ խնջույք", isCorrect: true }
    ]
  },
  {
    id: 3,
    sp: "¿Qué infla Lucía?",
    hy: "Ի՞նչ է փչում Լուսիան։",
    options: [
      { sp: "Un globo rojo", hy: "Կարմիր փուչիկ", isCorrect: true },
      { sp: "Una pelota azul", hy: "Կապույտ գնդակ", isCorrect: false },
      { sp: "Una bolsa", hy: "Պայուսակ", isCorrect: false }
    ]
  },
  {
    id: 4,
    sp: "¿Qué trae Lucía?",
    hy: "Ի՞նչ է բերում Լուսիան։",
    options: [
      { sp: "Una botella de agua", hy: "Շիշ ջուր", isCorrect: false },
      { sp: "Una pelota para jugar", hy: "Գնդակ խաղալու համար", isCorrect: true },
      { sp: "Una caja de globos", hy: "Փուչիկների տուփ", isCorrect: false }
    ]
  },
  {
    id: 5,
    sp: "¿Carlos enciende o apaga la luz?",
    hy: "Կառլոսը միացնո՞ւմ է, թե՞ անջատում լույսը։",
    options: [
      { sp: "Solo la enciende", hy: "Միայն միացնում է", isCorrect: false },
      { sp: "Solo la apaga", hy: "Միայն անջատում է", isCorrect: false },
      { sp: "Enciende la luz y después la apaga", hy: "Միացնում է լույսը, իսկ հետո անջատում", isCorrect: true }
    ]
  }
];

interface MemoryCard {
  uniqueId: string;
  wordId: number;
  text: string;
  lang: "sp" | "hy";
  isFlipped: boolean;
  isMatched: boolean;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<"reading" | "vocabulary" | "game" | "quiz">("reading");

  // --- Reading Tab States ---
  const [selectedSentenceId, setSelectedSentenceId] = useState<number | null>(null);
  const [showAllTranslations, setShowAllTranslations] = useState<boolean>(false);
  const [completedSentences, setCompletedSentences] = useState<number[]>(() => {
    const saved = localStorage.getItem("spanish_A1_completed_sentences");
    return saved ? JSON.parse(saved) : [];
  });

  // --- Vocabulary Tab States ---
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [vocabFilter, setVocabFilter] = useState<"all" | "verb" | "noun_adj">("all");
  const [learnedWords, setLearnedWords] = useState<number[]>(() => {
    const saved = localStorage.getItem("spanish_A1_learned_words");
    return saved ? JSON.parse(saved) : [];
  });
  const [flippedWordCard, setFlippedWordCard] = useState<number | null>(null);

  // --- Memory Game States ---
  const [gameCards, setGameCards] = useState<MemoryCard[]>([]);
  const [selectedCards, setSelectedCards] = useState<MemoryCard[]>([]);
  const [movesCount, setMovesCount] = useState<number>(0);
  const [matchCount, setMatchCount] = useState<number>(0);
  const [gameStatus, setGameStatus] = useState<"idle" | "playing" | "victory">("idle");

  // --- Quiz States ---
  const [quizAnswers, setQuizAnswers] = useState<{ [key: number]: number }>({});
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);
  const [selectedQuizQuestionId, setSelectedQuizQuestionId] = useState<number | null>(null);
  const [score, setScore] = useState<number>(0);

  // Persistence
  useEffect(() => {
    localStorage.setItem("spanish_A1_completed_sentences", JSON.stringify(completedSentences));
  }, [completedSentences]);

  useEffect(() => {
    localStorage.setItem("spanish_A1_learned_words", JSON.stringify(learnedWords));
  }, [learnedWords]);

  // Handle sentence click
  const handleSentenceClick = (sentence: StorySentence) => {
    playClickSound();
    setSelectedSentenceId(sentence.id === selectedSentenceId ? null : sentence.id);
    if (!completedSentences.includes(sentence.id)) {
      setCompletedSentences((prev) => [...prev, sentence.id]);
    }
  };

  // Toggle word learned state
  const toggleWordLearned = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    playClickSound();
    setLearnedWords((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // --- Initialize Memory Match Game ---
  const initMemoryGame = useCallback(() => {
    const shuffledWords = [...vocabularyWords].sort(() => 0.5 - Math.random());
    const selectedWords = shuffledWords.slice(0, 8);

    const cards: MemoryCard[] = [];
    selectedWords.forEach((word) => {
      cards.push({
        uniqueId: `sp-${word.id}`,
        wordId: word.id,
        text: word.sp,
        lang: "sp",
        isFlipped: false,
        isMatched: false
      });
      cards.push({
        uniqueId: `hy-${word.id}`,
        wordId: word.id,
        text: word.hy,
        lang: "hy",
        isFlipped: false,
        isMatched: false
      });
    });

    const shuffledCards = cards.sort(() => 0.5 - Math.random());
    setGameCards(shuffledCards);
    setSelectedCards([]);
    setMovesCount(0);
    setMatchCount(0);
    setGameStatus("playing");
  }, []);

  const handleCardClick = (card: MemoryCard) => {
    if (
      card.isFlipped ||
      card.isMatched ||
      selectedCards.length >= 2 ||
      gameStatus !== "playing"
    ) {
      return;
    }

    playClickSound();

    const updatedCards = gameCards.map((c) =>
      c.uniqueId === card.uniqueId ? { ...c, isFlipped: true } : c
    );
    setGameCards(updatedCards);

    const newSelected = [...selectedCards, card];
    setSelectedCards(newSelected);

    if (newSelected.length === 2) {
      setMovesCount((prev) => prev + 1);
      const [first, second] = newSelected;

      if (first.wordId === second.wordId && first.lang !== second.lang) {
        setTimeout(() => {
          playSuccessSound();
          setGameCards((prev) =>
            prev.map((c) =>
              c.wordId === first.wordId ? { ...c, isMatched: true, isFlipped: true } : c
            )
          );
          setSelectedCards([]);
          setMatchCount((prev) => {
            const next = prev + 1;
            if (next === 8) {
              setGameStatus("victory");
              playVictorySound();
            }
            return next;
          });
        }, 500);
      } else {
        setTimeout(() => {
          playErrorSound();
          setGameCards((prev) =>
            prev.map((c) =>
              c.uniqueId === first.uniqueId || c.uniqueId === second.uniqueId
                ? { ...c, isFlipped: false }
                : c
            )
          );
          setSelectedCards([]);
        }, 1200);
      }
    }
  };

  // --- Quiz Actions ---
  const handleSelectOption = (questionId: number, optionIdx: number) => {
    if (quizSubmitted) return;
    playClickSound();
    setQuizAnswers((prev) => ({
      ...prev,
      [questionId]: optionIdx
    }));
  };

  const submitQuiz = () => {
    let finalScore = 0;
    quizQuestions.forEach((q) => {
      const selectedIdx = quizAnswers[q.id];
      if (selectedIdx !== undefined && q.options[selectedIdx].isCorrect) {
        finalScore += 1;
      }
    });
    setScore(finalScore);
    setQuizSubmitted(true);
    if (finalScore === 5) {
      playVictorySound();
    } else {
      playSuccessSound();
    }
  };

  const restartQuiz = () => {
    setQuizAnswers({});
    setQuizSubmitted(false);
    setSelectedQuizQuestionId(null);
    setScore(0);
    playClickSound();
  };

  // --- Vocabulary Filter & Search Logic ---
  const filteredWords = useMemo(() => {
    return vocabularyWords.filter((w) => {
      const matchesSearch =
        w.sp.toLowerCase().includes(searchQuery.toLowerCase()) ||
        w.hy.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesCategory =
        vocabFilter === "all" ||
        (vocabFilter === "verb" && w.type === "verb") ||
        (vocabFilter === "noun_adj" && (w.type === "noun" || w.type === "adjective"));

      return matchesSearch && matchesCategory;
    });
  }, [searchQuery, vocabFilter]);

  // Story structure helpers
  const sentencesByParagraph = useMemo(() => {
    const pMap: { [key: number]: StorySentence[] } = {};
    storySentences.forEach((s) => {
      if (!pMap[s.paragraph]) {
        pMap[s.paragraph] = [];
      }
      pMap[s.paragraph].push(s);
    });
    return pMap;
  }, []);

  // Calculate dynamic overall progress percentage matching theme
  const progressPercentage = useMemo(() => {
    const readingWeight = (completedSentences.length / storySentences.length) * 50;
    const vocabWeight = (learnedWords.length / vocabularyWords.length) * 50;
    return Math.round(readingWeight + vocabWeight);
  }, [completedSentences, learnedWords]);

  return (
    <div className="min-h-screen bg-[#F0F9FF] text-[#1E293B] flex flex-col font-sans selection:bg-blue-100">
      {/* VIBRANT THEME HEADER */}
      <header className="bg-[#4D96FF] text-white shadow-[0_4px_6px_-1px_rgba(0,0,0,0.1)] relative">
        <div className="max-w-6xl mx-auto px-6 py-5 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="text-center md:text-left">
            <h1 className="text-2xl font-black tracking-tight flex items-center justify-center md:justify-start gap-2">
              LingoLearn ES ↔ HY
            </h1>
            <p className="text-xs text-white/80 font-medium tracking-wide mt-0.5">
              Lectura Interactiva y Vocabulario (A1) • Իսպաներեն-Հայերեն Ուսուցում
            </p>
          </div>

          {/* LEVEL BADGE in Vibrant Yellow */}
          <div className="flex items-center gap-4">
            <div className="font-bold bg-[#FFD93D] text-[#854D0E] px-5 py-2 rounded-full text-xs sm:text-sm shadow-sm transition-transform hover:scale-105">
              Ա1 Մակարդակ • Nivel A1
            </div>
          </div>
        </div>

        {/* Tab Navigation conforming to Vibrant Theme buttons */}
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex flex-wrap gap-2 pb-3">
            {[
              { id: "reading", label: "Lectura", sub: "Ընթերցում", icon: BookOpen },
              { id: "vocabulary", label: "Vocabulario", sub: "Բառարան", icon: Layers },
              { id: "game", label: "Juego", sub: "Բառախաղ", icon: Sparkles },
              { id: "quiz", label: "Prueba", icon: HelpCircle, sub: "Վիկտորինա" }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`tab-btn-${tab.id}`}
                  onClick={() => {
                    playClickSound();
                    setActiveTab(tab.id as any);
                  }}
                  className={`px-6 py-2.5 rounded-xl font-semibold text-xs sm:text-sm cursor-pointer transition-all duration-200 flex items-center gap-2 ${
                    isActive
                      ? "bg-white text-[#4D96FF] shadow-sm scale-105"
                      : "bg-white/20 text-white hover:bg-white/30"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="flex flex-col text-left">
                    <span className="leading-tight">{tab.label}</span>
                    <span className="text-[9px] opacity-75 font-normal leading-tight">{tab.sub}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* MAIN CONTAINER conforming to Vibrant grid layout */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 overflow-hidden">
        {/* Left Section (Content Area with white background and rounded-3xl / 24px) */}
        <section className="lg:col-span-8 bg-white rounded-[24px] p-6 sm:p-8 shadow-[0_10px_15px_-3px_rgba(0,0,0,0.05)] border border-sky-100 flex flex-col overflow-y-auto">
          <AnimatePresence mode="wait">
            {/* 1. READING TAB */}
            {activeTab === "reading" && (
              <motion.div
                key="reading-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div className="flex flex-wrap justify-between items-center gap-4 pb-4 border-b border-sky-50">
                  <div>
                    <h2 className="text-xl font-bold text-[#0F172A] flex items-center gap-2">
                      <span>Una pequeña fiesta</span>
                      <span className="text-xs bg-[#FFD93D]/30 text-[#854D0E] px-2.5 py-0.5 rounded-full font-bold">Lectura A1</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Կտտացրեք յուրաքանչյուր նախադասության վրա՝ թարգմանությունը ստանալու համար։
                    </p>
                  </div>
                  
                  <button
                    id="toggle-all-translations"
                    onClick={() => {
                      playClickSound();
                      setShowAllTranslations(!showAllTranslations);
                    }}
                    className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all bg-sky-50 hover:bg-sky-100 text-[#4D96FF] border-sky-100"
                  >
                    <Languages className="w-4 h-4" />
                    {showAllTranslations ? "Թաքցնել թարգմանությունները" : "Ցուցադրել բոլորը"}
                  </button>
                </div>

                {/* Paragraphs with customized sentence selectors matching the Vibrant Palette */}
                <div className="space-y-6 text-lg sm:text-xl leading-[2.2] text-[#1E293B]">
                  {Object.keys(sentencesByParagraph).map((pKey) => {
                    const pNum = Number(pKey);
                    const sentences = sentencesByParagraph[pNum];
                    return (
                      <p key={pNum} className="paragraph-block">
                        {sentences.map((sentence) => {
                          const isSelected = selectedSentenceId === sentence.id;
                          const isCompleted = completedSentences.includes(sentence.id);
                          return (
                            <span key={sentence.id} className="inline mr-1.5 mb-1.5 relative">
                              <button
                                id={`sentence-${sentence.id}`}
                                onClick={() => handleSentenceClick(sentence)}
                                className={`text-left rounded-lg px-2 py-1 cursor-pointer transition-all duration-200 leading-relaxed ${
                                  isSelected
                                    ? "bg-[#BFDBFE] text-slate-900 font-semibold ring-1 ring-[#4D96FF]/40"
                                    : "hover:bg-[#DBEAFE] text-slate-800"
                                } ${isCompleted && !isSelected ? "border-b-2 border-green-300" : ""}`}
                                title="Սեղմեք թարգմանության համար"
                              >
                                {sentence.sp}
                              </button>
                              
                              {/* Inline translation helper underneath individual lines if toggle checked or selected */}
                              {(showAllTranslations || isSelected) && (
                                <span className={`block text-xs sm:text-sm pl-2 border-l-2 mt-1 mb-2 font-medium transition-all duration-200 ${
                                  isSelected 
                                    ? "text-[#4D96FF] border-[#4D96FF] font-semibold bg-blue-50/70 p-1.5 rounded-r-md" 
                                    : "text-indigo-600 border-sky-200"
                                }`}>
                                  {sentence.hy}
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </p>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* 2. VOCABULARY TAB */}
            {activeTab === "vocabulary" && (
              <motion.div
                key="vocabulary-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                {/* Search & Filters */}
                <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-sky-50/50 p-4 rounded-2xl border border-sky-100">
                  <div className="relative w-full sm:max-w-xs">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      id="vocab-search"
                      placeholder="Որոնել բառ..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 pr-4 py-1.5 w-full text-xs bg-white border border-sky-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4D96FF] text-slate-800"
                    />
                  </div>

                  <div className="flex gap-1.5 bg-white p-1 rounded-xl border border-sky-100 w-full sm:w-auto">
                    {[
                      { id: "all", label: "Բոլորը" },
                      { id: "verb", label: "Բայեր" },
                      { id: "noun_adj", label: "Գոյական/Ածական" }
                    ].map((category) => (
                      <button
                        key={category.id}
                        id={`filter-btn-${category.id}`}
                        onClick={() => {
                          playClickSound();
                          setVocabFilter(category.id as any);
                        }}
                        className={`flex-1 sm:flex-none px-3.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                          vocabFilter === category.id
                            ? "bg-[#4D96FF] text-white shadow-sm"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        {category.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Grid of Vocabulary Cards with flip click translation */}
                {filteredWords.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredWords.map((word) => {
                      const isFlipped = flippedWordCard === word.id;
                      const isLearned = learnedWords.includes(word.id);
                      return (
                        <div
                          key={word.id}
                          id={`vocab-card-${word.id}`}
                          onClick={() => {
                            playClickSound();
                            setFlippedWordCard(isFlipped ? null : word.id);
                          }}
                          className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 shadow-sm flex flex-col justify-between h-36 ${
                            isFlipped
                              ? "bg-indigo-50/40 border-[#4D96FF] shadow-inner"
                              : "bg-white border-[#BAE6FD] hover:border-[#4D96FF] hover:-translate-y-0.5"
                          }`}
                        >
                          <div className="flex justify-between items-start">
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                              word.type === "verb" ? "bg-rose-100 text-rose-800" :
                              word.type === "noun" ? "bg-blue-100 text-blue-800" :
                              "bg-amber-100 text-amber-800"
                            }`}>
                              {word.type === "verb" ? "Բայ" : word.type === "noun" ? "Գոյական" : "Ածական"}
                            </span>

                            <button
                              id={`learn-check-${word.id}`}
                              onClick={(e) => toggleWordLearned(word.id, e)}
                              className={`p-1 rounded-md border transition-all ${
                                isLearned
                                  ? "bg-green-500 border-green-500 text-white"
                                  : "border-slate-200 text-transparent"
                              }`}
                              title="Նշել որպես սովորած"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                          </div>

                          <div className="my-2 text-center">
                            <h3 className="text-lg font-bold text-[#0F172A] tracking-tight">
                              {word.sp}
                            </h3>
                            <div className="h-5 overflow-hidden mt-1">
                              {isFlipped ? (
                                <p className="text-sm font-semibold text-[#6366F1] animate-fade-in">
                                  {word.hy}
                                </p>
                              ) : (
                                <p className="text-[10px] text-slate-400">Սեղմեք թարգմանության համար</p>
                              )}
                            </div>
                          </div>

                          <div className="flex justify-between items-center border-t border-sky-50 pt-1.5 text-[10px] text-slate-400">
                            <span className="font-mono">#{word.id}</span>
                            <button
                              id={`speak-word-${word.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                speakSpanish(word.sp);
                              }}
                              className="p-1 hover:bg-slate-100 rounded-full transition-colors text-slate-400 hover:text-[#4D96FF]"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-12 text-center text-slate-400">
                    <p className="font-semibold">Բառեր չեն գտնվել</p>
                  </div>
                )}
              </motion.div>
            )}

            {/* 3. MEMORY GAME TAB */}
            {activeTab === "game" && (
              <motion.div
                key="game-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div className="flex flex-wrap justify-between items-center gap-4 pb-4 border-b border-sky-50">
                  <div>
                    <h2 className="text-xl font-bold text-[#0F172A] flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-amber-500" />
                      Բառապաշարի Մեմորի Խաղ
                    </h2>
                    <p className="text-xs text-slate-500">
                      Համապատասխանեցրեք իսպաներեն բառերը հայերեն թարգմանությունների հետ։
                    </p>
                  </div>

                  <div className="flex gap-3">
                    <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-lg">
                      Քայլեր՝ {movesCount}
                    </span>
                    <span className="text-xs font-bold text-green-600 bg-green-50 px-3 py-1 rounded-lg">
                      Գտնված՝ {matchCount} / 8
                    </span>
                  </div>
                </div>

                {gameStatus === "idle" && (
                  <div className="py-12 text-center space-y-4">
                    <p className="text-sm text-slate-500 max-w-sm mx-auto">
                      Ստուգեք ձեր հիշողությունը և բառապաշարի իմացությունը այս ինտերակտիվ խաղով։
                    </p>
                    <button
                      id="start-game-btn"
                      onClick={initMemoryGame}
                      className="px-6 py-2.5 bg-[#4D96FF] text-white font-bold rounded-xl shadow hover:bg-[#4D96FF]/95 transition-all"
                    >
                      Սկսել Խաղը
                    </button>
                  </div>
                )}

                {gameStatus === "playing" && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {gameCards.map((card) => {
                      const isRevealed = card.isFlipped || card.isMatched;
                      return (
                        <div
                          key={card.uniqueId}
                          id={`game-card-${card.uniqueId}`}
                          onClick={() => handleCardClick(card)}
                          className={`h-24 rounded-xl cursor-pointer transition-all duration-200 relative border flex items-center justify-center p-2 text-center select-none shadow-sm ${
                            card.isMatched
                              ? "bg-green-50 border-green-200 text-green-800 scale-98 pointer-events-none"
                              : card.isFlipped
                              ? "bg-white border-[#4D96FF] text-slate-900 font-bold"
                              : "bg-[#4D96FF] hover:bg-[#4D96FF]/90 border-transparent text-white"
                          }`}
                        >
                          {isRevealed ? (
                            <div className="space-y-1">
                              <span className="block text-[8px] uppercase tracking-wider text-slate-400 font-bold">
                                {card.lang === "sp" ? "Español" : "Armenio"}
                              </span>
                              <span className="text-xs sm:text-sm font-bold block leading-snug">
                                {card.text}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs font-bold">Lingo</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {gameStatus === "victory" && (
                  <div className="py-8 text-center space-y-4 bg-green-50/50 rounded-2xl border border-green-200 p-6">
                    <Trophy className="w-12 h-12 text-amber-500 mx-auto" />
                    <h3 className="text-xl font-bold text-green-900">Հրաշալի հաղթանակ։</h3>
                    <p className="text-xs text-green-800">
                      Դուք գտաք բոլոր զույգերը {movesCount} քայլում։
                    </p>
                    <button
                      id="restart-game-victory"
                      onClick={initMemoryGame}
                      className="px-6 py-2.5 bg-[#4D96FF] text-white font-bold rounded-xl shadow hover:bg-[#4D96FF]/90"
                    >
                      Խաղալ նորից
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {/* 4. QUIZ TAB */}
            {activeTab === "quiz" && (
              <motion.div
                key="quiz-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div className="flex justify-between items-center pb-4 border-b border-sky-50">
                  <div>
                    <h2 className="text-xl font-bold text-[#0F172A]">Ընթերցանության Վիկտորինա</h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Կտտացրեք հարցի վրա՝ հայերեն թարգմանությունը տեսնելու համար։
                    </p>
                  </div>

                  {quizSubmitted && (
                    <span className="text-sm font-bold bg-green-100 text-green-800 px-3 py-1 rounded-full border border-green-200">
                      Արդյունք՝ {score} / 5
                    </span>
                  )}
                </div>

                <div className="space-y-6">
                  {quizQuestions.map((q, qIdx) => {
                    const selectedIdx = quizAnswers[q.id];
                    const isTranslated = selectedQuizQuestionId === q.id;
                    return (
                      <div
                        key={q.id}
                        id={`quiz-question-block-${q.id}`}
                        className="p-5 bg-white border border-slate-100 rounded-2xl shadow-sm space-y-3"
                      >
                        <div className="flex justify-between items-start gap-4">
                          <div className="space-y-1">
                            <span className="text-[10px] uppercase font-bold text-[#4D96FF]">
                              Հարց {qIdx + 1}
                            </span>
                            <h3
                              id={`quiz-q-text-${q.id}`}
                              onClick={() => {
                                playClickSound();
                                setSelectedQuizQuestionId(isTranslated ? null : q.id);
                              }}
                              className="text-base font-bold text-slate-800 hover:text-[#4D96FF] cursor-pointer transition-colors flex items-center gap-1.5"
                            >
                              <span>{q.sp}</span>
                              <Languages className="w-3.5 h-3.5 text-slate-400 inline" />
                            </h3>
                          </div>

                          <button
                            id={`speak-quiz-q-${q.id}`}
                            onClick={() => speakSpanish(q.sp)}
                            className="p-1 hover:bg-slate-100 rounded-full text-slate-400 hover:text-[#4D96FF]"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Translation toggle on click */}
                        {(isTranslated || quizSubmitted) && (
                          <p className="text-xs text-slate-500 bg-slate-50 p-2 rounded-lg border-l-4 border-[#FFD93D] italic">
                            {q.hy}
                          </p>
                        )}

                        {/* Options rendered precisely according to Vibrant theme instructions */}
                        <div className="grid grid-cols-1 gap-2 pt-1">
                          {q.options.map((option, optIdx) => {
                            const isSelected = selectedIdx === optIdx;
                            const isCorrect = option.isCorrect;

                            let optionStyle = "border-[#E2E8F0] bg-[#F8FAFC] text-slate-800";
                            if (isSelected && !quizSubmitted) {
                              optionStyle = "border-[#4D96FF] bg-[#EFF6FF] text-slate-900 font-semibold";
                            } else if (quizSubmitted) {
                              if (isCorrect) {
                                optionStyle = "border-green-500 bg-green-50 text-green-950 font-bold";
                              } else if (isSelected) {
                                optionStyle = "border-red-500 bg-red-50 text-red-950";
                              } else {
                                optionStyle = "border-slate-100 bg-slate-50/50 text-slate-400 opacity-60";
                              }
                            }

                            return (
                              <button
                                key={optIdx}
                                id={`question-${q.id}-option-${optIdx}`}
                                disabled={quizSubmitted}
                                onClick={() => handleSelectOption(q.id, optIdx)}
                                className={`text-left p-3 rounded-xl border-2 cursor-pointer transition-all duration-200 text-xs sm:text-sm flex flex-col gap-1 items-stretch ${optionStyle}`}
                              >
                                <div className="flex justify-between items-center w-full">
                                  <span>{option.sp}</span>
                                  {quizSubmitted && isCorrect && <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />}
                                  {quizSubmitted && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-red-600 shrink-0" />}
                                </div>
                                {(isTranslated || quizSubmitted) && (
                                  <span className="text-xs text-indigo-600 font-semibold mt-0.5 block">
                                    {option.hy}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-center pt-2">
                  {!quizSubmitted ? (
                    <button
                      id="submit-quiz-btn"
                      onClick={submitQuiz}
                      disabled={Object.keys(quizAnswers).length < 5}
                      className={`px-8 py-3 rounded-xl font-bold text-white shadow-sm transition-all ${
                        Object.keys(quizAnswers).length === 5
                          ? "bg-[#4D96FF] hover:bg-[#4D96FF]/95 cursor-pointer"
                          : "bg-slate-300 cursor-not-allowed"
                      }`}
                    >
                      Ստուգել Պատասխանները
                    </button>
                  ) : (
                    <button
                      id="restart-quiz-btn"
                      onClick={restartQuiz}
                      className="px-6 py-2.5 bg-slate-800 text-white font-bold rounded-xl shadow hover:bg-slate-700 transition-all flex items-center gap-2 text-xs"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Փորձել նորից
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Right Section (Sidebar styled with beautiful #E0F2FE and rounded-3xl / 24px) */}
        <aside className="lg:col-span-4 bg-[#E0F2FE] rounded-[24px] p-5 flex flex-col gap-5 border border-sky-200/40">
          <div>
            <h3 className="text-xs uppercase tracking-wider text-[#64748B] font-black mb-3">
              Vocabulario Clave • Բանալի բառեր
            </h3>
            
            {/* Quick Vocabulary helper directly matching Sidebar specs */}
            <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-sky-200">
              {vocabularyWords.slice(0, 7).map((word) => {
                const isSelected = selectedSentenceId !== null && 
                  storySentences.find(s => s.id === selectedSentenceId)?.keyWords.includes(word.id);
                return (
                  <div
                    key={word.id}
                    id={`sidebar-vocab-${word.id}`}
                    onClick={() => {
                      playClickSound();
                      speakSpanish(word.sp);
                    }}
                    className={`bg-white p-3 rounded-xl border border-sky-100 flex justify-between items-center cursor-pointer transition-all duration-200 hover:translate-x-0.5 ${
                      isSelected ? "ring-2 ring-[#4D96FF]" : "hover:border-[#4D96FF]"
                    }`}
                  >
                    <span className="font-bold text-slate-800 text-sm">{word.sp}</span>
                    <span className="text-xs text-indigo-600 font-semibold">{word.hy}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Connected Details helper or instructions */}
          <div className="bg-white p-4 rounded-2xl border border-sky-100 space-y-2.5 text-xs">
            <h4 className="font-bold text-slate-800 flex items-center gap-1.5 text-xs uppercase text-[#64748B]">
              <Info className="w-4 h-4 text-[#4D96FF]" />
              Ինտերակտիվ ուղեցույց
            </h4>
            <p className="text-slate-600 leading-relaxed">
              Կտտացրեք նախադասություններին՝ ձախ կողմում թարգմանությունը տեսնելու, բառերը սովորելու և աուդիոն լսելու համար։
            </p>
          </div>

          {/* DYNAMIC PROGRESS CARD MATCHING VIBRANT PALETTE SPECIFICATIONS PERFECTLY */}
          <div className="mt-auto bg-[#4D96FF] text-white p-5 rounded-2xl text-center space-y-2 shadow-md">
            <span className="block text-[11px] uppercase tracking-wider text-white/80 font-bold">
              Ընդհանուր առաջընթաց (Progreso)
            </span>
            <div className="text-3xl font-black">{progressPercentage}%</div>
            
            <div className="h-2 bg-white/25 rounded-full overflow-hidden mt-1.5">
              <div
                className="h-full bg-white transition-all duration-500 rounded-full"
                style={{ width: `${progressPercentage}%` }}
              ></div>
            </div>
            
            <span className="block text-[9px] text-white/70 pt-1 font-medium">
              {completedSentences.length} նախադասություն • {learnedWords.length} բառ
            </span>
          </div>
        </aside>
      </main>

      {/* FOOTER */}
      <footer className="bg-slate-900 text-slate-400 text-xs py-6 border-t border-slate-800 mt-6">
        <div className="max-w-6xl mx-auto px-6 text-center space-y-2">
          <p className="font-semibold text-slate-300">
            LingoLearn — Իսպաներենի Ինտերակտիվ Ուսուցման Հարթակ
          </p>
          <p className="text-[10px] text-slate-500">
            © 2026 Spanish Armenian Interactive Companion • Crafted for Excellence
          </p>
        </div>
      </footer>
    </div>
  );
}
