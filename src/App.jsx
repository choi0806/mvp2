import React, { useState, useEffect, useRef } from 'react';
import { 
  MessageSquare, 
  Send, 
  Sparkles, 
  ArrowRight, 
  RotateCcw, 
  Download, 
  Check, 
  Star,
  Zap,
  Target,
  Users,
  Award,
  BookOpen,
  ChevronRight,
  MoreHorizontal,
  Folder,
  FileText,
  Search,
  LayoutGrid,
  Menu,
  X,
  PenTool,
  Lightbulb,
  ExternalLink,
  Copy,
  Share2
} from 'lucide-react';
import { saveExperience } from './firebase';
import { generateAIResponse, generateExperienceSummary, extractCompetenciesFromConversation, validateConversationRelevance, getResumeQuestions } from './gemini';

// --- Constants & Data ---

const STAR_STEPS = [
  { id: 'TOPIC', label: '주제 선정', question: '안녕하세요! 취준로그에요 👋\n오늘 어떤 **경험**을 정리해볼까요? 학교, 인턴, 동아리, 아르바이트 등 어떤 것이든 좋아요!' },
  { id: 'SITUATION', label: '상황 (S)', question: '좋아요! 그 경험이 궁금해지네요 ✨\n그럼 그때 **상황**이 어땠는지 조금 더 알려주세요. 언제, 어디서 있었던 일인지, 어려웠던 점은 없었는지요?' },
  { id: 'TASK', label: '과제 (T)', question: '상황이 그려지네요! 그럼 그 상황에서 본인이 맡았던 **역할**이나 **해결해야 했던 문제**는 뭐였나요?' },
  { id: 'ACTION', label: '행동 (A)', question: '여기가 제일 중요해요! 💪\n그 문제를 해결하기 위해 **본인이 직접** 어떤 행동을 했나요? "우리"가 아닌 "나"의 구체적인 행동을 알려주세요!' },
  { id: 'RESULT', label: '결과 (R)', question: '마지막이에요! 그 행동의 **결과**는 어떠나요?\n성과가 있다면 숫자로 알려주셔도 좋고, 배운 점이나 피드백도 좋아요!' }
];

// 역량 분석을 위한 정교한 키워드 딕셔너리 (디자인에 맞춰 색상 조정)
const COMPETENCY_DICT = {
  LEADERSHIP: {
    id: 'LEADERSHIP',
    label: '리더십',
    keywords: ['주도', '이끌', '팀장', '대표', '책임', '배분', '동기부여', '리드', '매니징', '총괄', '지휘'],
    color: 'bg-[#E3F2FD] text-[#1565C0]', // Blue pastel
    insightTemplate: "조직의 목표를 설정하고 팀원을 이끄는 리더십이 돋보이는 경험입니다."
  },
  COMMUNICATION: {
    id: 'COMMUNICATION',
    label: '소통',
    keywords: ['설득', '발표', '협상', '중재', '소통', '보고', '프레젠테이션', '대화', '경청', '피드백', '공유'],
    color: 'bg-[#FFF3E0] text-[#EF6C00]', // Orange pastel
    insightTemplate: "타인을 설득하거나 갈등을 조율하는 커뮤니케이션 역량이 핵심입니다."
  },
  PROBLEM_SOLVING: {
    id: 'PROBLEM_SOLVING',
    label: '문제해결',
    keywords: ['해결', '원인', '개선', '극복', '대안', '아이디어', '문제', '솔루션', '트러블슈팅', '방안'],
    color: 'bg-[#FFEBEE] text-[#C62828]', // Red pastel
    insightTemplate: "직면한 난관의 원인을 파악하고 논리적으로 해결책을 제시했습니다."
  },
  ANALYTICAL: {
    id: 'ANALYTICAL',
    label: '분석력',
    keywords: ['분석', '수치', '엑셀', '통계', '데이터', '근거', '객관적', '지표', '인사이트', '조사', '검증'],
    color: 'bg-[#F3E5F5] text-[#7B1FA2]', // Purple pastel
    insightTemplate: "객관적인 데이터를 기반으로 현상을 분석하고 인사이트를 도출했습니다."
  },
  INITIATIVE: {
    id: 'INITIATIVE',
    label: '도전/열정',
    keywords: ['도전', '새로운', '시도', '기획', '제안', '최초', '실행', '추진', '맨땅', '창업', '도입', '열정'],
    color: 'bg-[#E8F5E9] text-[#2E7D32]', // Green pastel
    insightTemplate: "기존에 없던 방식을 제안하거나 주도적으로 실행한 추진력이 강점입니다."
  },
  TEAMWORK: {
    id: 'TEAMWORK',
    label: '협업 능력',
    keywords: ['팀', '함께', '협업', '동료', '지원', '배려', '공동', '시너지', '역할', '도움'],
    color: 'bg-[#E0F2F1] text-[#00695C]', // Teal pastel
    insightTemplate: "팀원들과의 협력을 통해 개인보다 더 큰 공동의 성과를 창출했습니다."
  },
  GLOBAL: {
    id: 'GLOBAL',
    label: '글로벌',
    keywords: ['영어', '해외', '외국어', '문화', '글로벌', '교환학생', '번역', '통역'],
    color: 'bg-[#FCE4EC] text-[#AD1457]', // Pink pastel
    insightTemplate: "글로벌 환경에서 타 문화에 대한 이해와 어학 능력을 발휘했습니다."
  },
  CREATIVITY: {
    id: 'CREATIVITY',
    label: '창의성',
    keywords: ['창의', '아이디어', '디자인', '독창', '차별', '기획', '콘텐츠', '제작', '발상'],
    color: 'bg-[#FFF8E1] text-[#F57F17]', // Yellow pastel
    insightTemplate: "창의적인 아이디어로 기존의 문제를 새로운 관점에서 해결했습니다."
  }
};

// --- Logic Engine: Experience Analysis ---
const analyzeExperience = (formData) => {
  const scores = {};
  Object.keys(COMPETENCY_DICT).forEach(key => scores[key] = 0);

  const sections = [
    { text: formData.SITUATION, weight: 1.0 },
    { text: formData.TASK, weight: 1.0 },
    { text: formData.ACTION, weight: 2.0 },
    { text: formData.RESULT, weight: 1.5 }
  ];

  sections.forEach(({ text, weight }) => {
    if (!text) return;
    Object.values(COMPETENCY_DICT).forEach(comp => {
      comp.keywords.forEach(keyword => {
        if (text.includes(keyword)) {
          scores[comp.id] += weight;
        }
      });
    });
  });

  const sortedCompetencies = Object.entries(scores)
    .sort(([, a], [, b]) => b - a)
    .filter(([, score]) => score > 0);

  let topKeywords = sortedCompetencies.slice(0, 3).map(([key]) => COMPETENCY_DICT[key]);
  
  if (topKeywords.length === 0) {
    topKeywords = [COMPETENCY_DICT.COMMUNICATION, COMPETENCY_DICT.PROBLEM_SOLVING];
  }

  const mainCompetency = topKeywords[0];
  const insightText = mainCompetency.insightTemplate;

  return {
    keywords: topKeywords,
    mainCompetency: mainCompetency,
    insightText: insightText
  };
};


// --- Components ---

const ChatBubble = ({ msg }) => {
  const isMe = msg.sender === 'me';
  
  return (
    <div className={`flex w-full mb-8 ${isMe ? 'justify-end' : 'justify-start'} animate-slide-up`}>
      {!isMe && (
        <div className="flex flex-col items-center mr-4 mt-1">
          <div className="w-9 h-9 rounded-xl bg-[#222] flex items-center justify-center text-white shadow-md">
            <Sparkles size={16} className="text-[#00C781]" />
          </div>
        </div>
      )}
      <div className={`max-w-[85%] md:max-w-[70%] relative group`}>
        {!isMe && <p className="text-[11px] text-gray-400 mb-2 ml-1 font-bold uppercase tracking-wider">취준로그</p>}
        <div 
          className={`
            px-6 py-4 text-[15px] leading-relaxed shadow-sm font-medium
            ${isMe 
              ? 'bg-[#222] text-white rounded-2xl rounded-tr-sm' 
              : 'bg-white text-[#111] rounded-2xl rounded-tl-sm border border-gray-100'}
          `}
        >
          <div className="whitespace-pre-wrap" dangerouslySetInnerHTML={{ 
             __html: msg.text.replace(/\*\*(.*?)\*\*/g, '<span class="font-bold text-[#00C781]">$1</span>') 
          }} />
        </div>
        <span className={`text-[10px] text-gray-300 absolute -bottom-5 ${isMe ? 'right-1' : 'left-1'}`}>
          {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
        </span>
      </div>
    </div>
  );
};

// 템플릿 직접 작성 폼 컴포넌트
const TemplateForm = ({ onSubmit }) => {
  const [formData, setFormData] = useState({
    TOPIC: '', SITUATION: '', TASK: '', ACTION: '', RESULT: ''
  });

  const handleChange = (key, val) => {
    setFormData(prev => ({ ...prev, [key]: val }));
  };

  const handleSubmit = () => {
    if (Object.values(formData).some(v => !v.trim())) {
      alert("모든 항목을 입력해주세요.");
      return;
    }
    onSubmit(formData);
  };

  return (
    <div className="w-full max-w-2xl mx-auto pt-10 px-4 pb-20 animate-fade-in">
      <div className="mb-10 text-center">
        <h2 className="text-3xl font-extrabold text-[#111] mb-3">경험 정리</h2>
        <p className="text-gray-500 font-medium">
          STAR 기법으로 경험을 구체화하세요.
        </p>
      </div>

      <div className="space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm transition-all hover:shadow-md">
          <label className="block text-sm font-bold text-[#111] mb-2 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#00C781]"></span> 주제 (Topic)
          </label>
          <input 
            type="text" 
            placeholder="예: 마케팅 인턴십, 캡스톤 디자인 프로젝트"
            className="w-full text-lg font-bold placeholder-gray-300 outline-none border-b border-gray-100 py-2 focus:border-[#111] transition-colors"
            value={formData.TOPIC}
            onChange={e => handleChange('TOPIC', e.target.value)}
          />
        </div>

        {STAR_STEPS.slice(1).map((step) => (
          <div key={step.id} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm transition-all hover:shadow-md">
            <label className="block text-sm font-bold text-gray-800 mb-2 flex justify-between items-center">
              <span>{step.label}</span>
              <span className="text-[10px] bg-gray-50 px-2 py-0.5 rounded text-gray-400 font-mono tracking-wider">{step.id}</span>
            </label>
            <p className="text-xs text-gray-400 mb-3 whitespace-pre-wrap leading-relaxed">{step.question}</p>
            <textarea 
              rows={3}
              placeholder="내용을 입력하세요..."
              className="w-full text-sm font-medium placeholder-gray-300 outline-none resize-none leading-relaxed bg-[#FAFAFA] p-3 rounded-lg focus:bg-white focus:ring-1 focus:ring-[#00C781] transition-all"
              value={formData[step.id]}
              onChange={e => handleChange(step.id, e.target.value)}
            />
          </div>
        ))}
      </div>

      <div className="mt-10 flex justify-center">
        <button 
          onClick={handleSubmit}
          className="px-12 py-4 bg-[#111] text-white text-lg font-bold rounded-full hover:bg-[#333] transition-all shadow-xl flex items-center gap-2"
        >
          카드 생성하기 <ArrowRight className="w-5 h-5"/>
        </button>
      </div>
    </div>
  );
};

// --- Updated Result Card Design ---
const ResultCard = ({ 
  data, 
  onReset, 
  aiSummary, 
  conversationHistory = [], 
  extractedCompetencies = [], 
  experienceTags: propExperienceTags = [], 
  recommendedQuestions: propRecommendedQuestions = [],
  // 새로운 3-tier 구조
  coreCompetencies: propCoreCompetencies = [],
  subSkills: propSubSkills = [],
  growthPoints: propGrowthPoints = [],
  hrTips: propHrTips = null,
  hrInsight: propHrInsight = '',
  experienceTitle: propExperienceTitle = ''
}) => {
  const [selectedCompetency, setSelectedCompetency] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const analysis = analyzeExperience(data);
  const { keywords } = analysis;
  const today = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\. /g, '.').replace('.', '');
  
  // 새로운 3-tier 구조 사용
  const coreCompetencies = propCoreCompetencies;
  const subSkills = propSubSkills;
  const growthPoints = propGrowthPoints;
  const hrTips = propHrTips;
  const hrInsight = propHrInsight;
  const experienceTitle = propExperienceTitle || data.TOPIC || '나의 경험';

  // 3-tier 색상 매핑 (형광펜 스타일)
  const getTierColor = (tier) => {
    switch(tier) {
      case 'core':
        return { 
          bg: 'bg-red-200/70', 
          text: 'text-red-900', 
          border: 'border-red-300',
          ring: 'ring-red-500',
          highlight: 'linear-gradient(180deg, transparent 50%, #FCA5A5 50%)',
          highlightClass: 'highlight-core',
          label: '🔴 핵심 역량 Top 3'
        };
      case 'sub':
        return { 
          bg: 'bg-orange-200/70', 
          text: 'text-orange-900', 
          border: 'border-orange-300',
          ring: 'ring-orange-500',
          highlight: 'linear-gradient(180deg, transparent 50%, #FDBA74 50%)',
          highlightClass: 'highlight-sub',
          label: '🟠 파생 역량 Sub Skills'
        };
      case 'growth':
        return { 
          bg: 'bg-green-200/70', 
          text: 'text-green-900', 
          border: 'border-green-300',
          ring: 'ring-green-500',
          highlight: 'linear-gradient(180deg, transparent 50%, #86EFAC 50%)',
          highlightClass: 'highlight-growth',
          label: '🟢 성장 관점 Reflection'
        };
      default:
        return { 
          bg: 'bg-gray-200/70', 
          text: 'text-gray-900', 
          border: 'border-gray-300',
          ring: 'ring-gray-500',
          highlight: 'linear-gradient(180deg, transparent 50%, #D1D5DB 50%)',
          highlightClass: 'highlight-default',
          label: '역량'
        };
    }
  };

  // AI에서 추출한 경험 태그 사용, 없으면 기본값
  const experienceTags = propExperienceTags.length > 0 
    ? propExperienceTags 
    : (data.TOPIC ? [data.TOPIC.split(' ')[0]] : ['경험']);

  // AI 추천 자기소개서 문항 생성 (실제 문항 사용)
  const getSuggestedQuestions = () => {
    if (propRecommendedQuestions && propRecommendedQuestions.length > 0) {
      return propRecommendedQuestions.slice(0, 3);
    }
    
    const questions = [];
    const mainComp = coreCompetencies[0]?.nameKo || extractedCompetencies[0]?.name || '역량';
    
    questions.push(`Q. ${data.TOPIC || '해당 경험'}에서 가장 어려웠던 순간과 이를 어떻게 극복했는지 구체적으로 설명해주세요.`);
    questions.push(`Q. 본인의 ${mainComp} 역량이 드러난 경험을 STAR 기법으로 설명해주세요.`);
    return questions;
  };

  // 모든 역량에서 evidence 및 highlightKeywords 수집
  const getAllEvidence = () => {
    const evidenceList = [];
    
    // Core Competencies (Red)
    coreCompetencies.forEach(comp => {
      if (comp.evidence || comp.highlightKeywords?.length > 0) {
        evidenceList.push({
          text: comp.evidence || '',
          keywords: comp.highlightKeywords || [],
          tier: 'core',
          name: comp.nameKo || comp.name,
          color: getTierColor('core')
        });
      }
    });
    
    // Sub Skills (Orange)
    subSkills.forEach(comp => {
      if (comp.evidence || comp.highlightKeywords?.length > 0) {
        evidenceList.push({
          text: comp.evidence || '',
          keywords: comp.highlightKeywords || [],
          tier: 'sub',
          name: comp.nameKo || comp.name,
          color: getTierColor('sub')
        });
      }
    });
    
    // Growth Points (Green)
    growthPoints.forEach(comp => {
      if (comp.evidence || comp.highlightKeywords?.length > 0) {
        evidenceList.push({
          text: comp.evidence || '',
          keywords: comp.highlightKeywords || [],
          tier: 'growth',
          name: comp.nameKo || comp.name,
          color: getTierColor('growth')
        });
      }
    });
    
    return evidenceList;
  };

  // 텍스트에서 역량별 문장 하이라이트 (각 카테고리당 다른 색상)
  const highlightCompetencies = (text) => {
    if (!text) return text;
    
    let highlightedText = text;
    
    // 각 카테고리별로 직접 처리 (tier 색상 보장)
    const highlights = [];
    
    // 1. Core Competencies → hl-core (빨강)
    if (coreCompetencies && coreCompetencies.length > 0) {
      coreCompetencies.forEach(comp => {
        if (comp.evidence && comp.evidence.length > 5) {
          highlights.push({ sentence: comp.evidence, tier: 'core', name: comp.name });
        }
      });
    }
    
    // 2. Sub Skills → hl-sub (주황)
    if (subSkills && subSkills.length > 0) {
      subSkills.forEach(comp => {
        if (comp.evidence && comp.evidence.length > 5) {
          highlights.push({ sentence: comp.evidence, tier: 'sub', name: comp.name });
        }
      });
    }
    
    // 3. Growth Points → hl-growth (초록)
    if (growthPoints && growthPoints.length > 0) {
      growthPoints.forEach(comp => {
        if (comp.evidence && comp.evidence.length > 5) {
          highlights.push({ sentence: comp.evidence, tier: 'growth', name: comp.name });
        }
      });
    }
    
    console.log('=== 하이라이트 디버그 ===');
    console.log('highlights:', highlights);
    
    // AI 추출된 역량이 있으면 해당 evidence로 하이라이트
    if (highlights.length > 0) {
      // 긴 문장부터 처리 (짧은 문장이 긴 문장의 일부일 수 있음)
      highlights.sort((a, b) => b.sentence.length - a.sentence.length);
      
      highlights.forEach(({ sentence, tier }) => {
        // 이미 하이라이트된 텍스트인지 확인
        if (highlightedText.includes(`>${sentence}<`)) return;
        
        // 문장이 텍스트에 존재하는지 확인
        if (highlightedText.includes(sentence)) {
          highlightedText = highlightedText.replace(
            sentence, 
            `<mark class="hl-${tier}">${sentence}</mark>`
          );
          console.log(`✅ ${tier}: "${sentence.slice(0, 30)}..." 하이라이트 성공`);
        } else {
          console.log(`❌ ${tier}: "${sentence.slice(0, 30)}..." 원문에서 찾지 못함`);
        }
      });
      return highlightedText;
    }
    
    // 폴백: keywords 기반으로 각 역량당 1문장씩 하이라이트
    if (keywords && keywords.length > 0) {
      const sentences = text.split(/(?<=[.!?다요])\s*/);
      const usedSentences = new Set();
      
      keywords.slice(0, 3).forEach((comp, idx) => {
        const tier = idx === 0 ? 'core' : idx === 1 ? 'sub' : 'growth';
        
        if (comp.keywords) {
          // 해당 역량 키워드가 가장 많이 포함된 문장 1개만 선택
          let bestSentence = null;
          let bestScore = 0;
          
          sentences.forEach(sentence => {
            if (sentence.length < 10 || usedSentences.has(sentence)) return;
            
            const score = comp.keywords.filter(kw => sentence.includes(kw)).length;
            if (score > bestScore) {
              bestScore = score;
              bestSentence = sentence;
            }
          });
          
          if (bestSentence && bestScore > 0) {
            usedSentences.add(bestSentence);
            highlightedText = highlightedText.replace(
              bestSentence,
              `<mark class="hl-${tier}">${bestSentence}</mark>`
            );
          }
        }
      });
    }
    
    return highlightedText;
  };

  // 카드 미리보기 (리스트용)
  if (!showDetail) {
    // AI 추출 역량이 있으면 그것을 사용, 없으면 키워드 분석 결과 사용
    const displayCompetencies = extractedCompetencies.length > 0 
      ? extractedCompetencies 
      : keywords.map(k => ({ name: k.label, details: [] }));

    return (
      <div className="animate-fade-in w-full max-w-6xl mx-auto pb-20 px-4">
        {/* 헤더 */}
        <div className="text-center mb-12">
          <p className="text-[#00C781] text-sm font-bold mb-2">축하드려요 🎉</p>
          <h2 className="text-3xl md:text-4xl font-black text-[#111] tracking-tight">
            경험카드가 완성됐어요!
          </h2>
        </div>

        {/* 결과 카드 상세 뷰 */}
        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden max-w-4xl mx-auto">
          {/* 상단 날짜 & 버튼 */}
          <div className="flex justify-between items-center px-8 pt-6">
            <span className="text-gray-400 text-sm font-medium">{today}</span>
            <button 
              onClick={() => setShowDetail(true)}
              className="text-sm text-gray-500 hover:text-[#00C781] font-medium flex items-center gap-1 transition-colors"
            >
              자세히 보기 <ChevronRight size={16} />
            </button>
          </div>

          {/* 제목 */}
          <div className="px-8 pt-4 pb-6">
            <h3 className="text-2xl md:text-3xl font-bold text-[#111] leading-tight">{data.TOPIC || '나의 경험'}</h3>
          </div>

          {/* 메인 콘텐츠 영역 */}
          <div className="flex flex-col md:flex-row gap-8 px-8 pb-8">
            {/* 왼쪽: 3D 이미지 카드 */}
            <div className="md:w-1/2">
              <div className="bg-[#1a1a2e] rounded-2xl p-6 aspect-square flex flex-col justify-between relative overflow-hidden">
                {/* 배경 효과 */}
                <div className="absolute inset-0 bg-gradient-to-br from-purple-500/20 via-transparent to-blue-500/20"></div>
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48">
                  <div className="w-full h-full relative">
                    <div className="absolute inset-0 bg-gradient-to-r from-blue-400 to-purple-500 rounded-full opacity-30 blur-3xl animate-pulse"></div>
                    <div className="absolute top-4 left-4 w-24 h-24 bg-gradient-to-br from-gray-300 to-gray-500 rounded-xl transform rotate-12 opacity-80"></div>
                    <div className="absolute top-8 left-12 w-20 h-20 bg-gradient-to-br from-blue-300 to-blue-500 rounded-full opacity-90"></div>
                    <div className="absolute bottom-8 right-4 w-16 h-16 bg-gradient-to-br from-purple-400 to-pink-500 rounded-lg transform -rotate-12 opacity-80"></div>
                  </div>
                </div>
                
                {/* 하단 경험 요약 태그 */}
                <div className="mt-auto relative z-10">
                  <p className="text-gray-400 text-xs mb-2 font-medium">경험 요약</p>
                  <div className="flex flex-wrap gap-2">
                    {experienceTags.map((tag, i) => (
                      <span key={i} className="bg-white/10 backdrop-blur-sm text-white text-xs px-3 py-1.5 rounded-full font-medium">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* 오른쪽: 역량 키워드 & AI 분석 */}
            <div className="md:w-1/2 flex flex-col gap-6">
              {/* AI가 추출한 핵심 역량 - 3-tier 구조 */}
              <div>
                <h4 className="text-sm font-bold text-[#111] mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#00C781]" />
                  AI가 분석한 역량 키워드
                </h4>
                
                {/* 🔴 핵심 역량 Top 3 (Core Competencies) */}
                {coreCompetencies.length > 0 && (
                  <div className="mb-4">
                    <p className="text-[10px] font-bold text-red-600 mb-2 uppercase tracking-wider flex items-center gap-1">
                      🔴 핵심 역량 Top 3
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {coreCompetencies.map((comp, i) => (
                        <button
                          key={i}
                          onClick={() => setSelectedCompetency(selectedCompetency?.name === comp.nameKo ? null : { 
                            name: comp.nameKo || comp.name, 
                            tier: 'core',
                            evidence: comp.evidence
                          })}
                          className={`text-xs px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer border bg-red-50 text-red-700 border-red-200 hover:bg-red-100 ${
                            selectedCompetency?.name === comp.nameKo ? 'ring-2 ring-offset-1 ring-red-500 scale-105' : ''
                          }`}
                        >
                          {comp.nameKo || comp.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                
                {/* 🟠 파생 역량 Sub Skills */}
                {subSkills.length > 0 && (
                  <div className="mb-4">
                    <p className="text-[10px] font-bold text-orange-600 mb-2 uppercase tracking-wider flex items-center gap-1">
                      🟠 파생 역량 Sub Skills
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {subSkills.map((comp, i) => (
                        <button
                          key={i}
                          onClick={() => setSelectedCompetency(selectedCompetency?.name === comp.nameKo ? null : { 
                            name: comp.nameKo || comp.name, 
                            tier: 'sub',
                            evidence: comp.evidence
                          })}
                          className={`text-xs px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer border bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100 ${
                            selectedCompetency?.name === comp.nameKo ? 'ring-2 ring-offset-1 ring-orange-500 scale-105' : ''
                          }`}
                        >
                          {comp.nameKo || comp.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                
                {/* 🟢 성장 관점 Reflection */}
                {growthPoints.length > 0 && (
                  <div className="mb-4">
                    <p className="text-[10px] font-bold text-green-600 mb-2 uppercase tracking-wider flex items-center gap-1">
                      🟢 성장 관점 Reflection
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {growthPoints.map((comp, i) => (
                        <button
                          key={i}
                          onClick={() => setSelectedCompetency(selectedCompetency?.name === comp.nameKo ? null : { 
                            name: comp.nameKo || comp.name, 
                            tier: 'growth',
                            evidence: comp.evidence
                          })}
                          className={`text-xs px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer border bg-green-50 text-green-700 border-green-200 hover:bg-green-100 ${
                            selectedCompetency?.name === comp.nameKo ? 'ring-2 ring-offset-1 ring-green-500 scale-105' : ''
                          }`}
                        >
                          {comp.nameKo || comp.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                
                {/* 역량이 없는 경우 (폴백) */}
                {coreCompetencies.length === 0 && subSkills.length === 0 && growthPoints.length === 0 && (
                  <div className="flex flex-wrap gap-2">
                    {keywords.slice(0, 4).map((k, i) => (
                      <span key={i} className={`text-xs px-4 py-2 rounded-xl font-bold ${k.color}`}>
                        {k.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* 💡 활용 전략 Tip */}
              {hrTips && (
                <div className="bg-gradient-to-r from-purple-50 to-blue-50 rounded-xl p-4 border border-purple-100">
                  <h4 className="text-sm font-bold text-[#111] mb-3 flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-purple-600" />
                    💡 활용 전략 Tip
                  </h4>
                  <div className="space-y-2">
                    {hrTips.strength && (
                      <div className="flex items-start gap-2">
                        <span className="text-green-500 mt-0.5">✓</span>
                        <div>
                          <p className="text-xs font-bold text-green-700 mb-0.5">장점 부각</p>
                          <p className="text-sm text-gray-600">{hrTips.strength}</p>
                        </div>
                      </div>
                    )}
                    {hrTips.improvement && (
                      <div className="flex items-start gap-2">
                        <span className="text-orange-500 mt-0.5">!</span>
                        <div>
                          <p className="text-xs font-bold text-orange-700 mb-0.5">보완점 언급</p>
                          <p className="text-sm text-gray-600">{hrTips.improvement}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* HR Insight (hrTips가 없을 때만 표시) */}
              {!hrTips && hrInsight && (
                <div>
                  <h4 className="text-sm font-bold text-[#111] mb-3 flex items-center gap-2">
                    <Target className="w-4 h-4 text-purple-600" />
                    HR Insight
                  </h4>
                  <p className="text-sm text-gray-600 leading-relaxed bg-purple-50 p-4 rounded-xl border border-purple-100">
                    {hrInsight}
                  </p>
                </div>
              )}

              {/* 이 경험과 잘 맞는 자기소개서 문항 */}
              <div>
                <h4 className="text-sm font-bold text-[#111] mb-3">추천 자기소개서 문항</h4>
                <div className="space-y-2">
                  {getSuggestedQuestions().slice(0, 2).map((q, i) => (
                    <div key={i} className="bg-gray-50 rounded-lg p-3 text-sm text-gray-600 leading-relaxed border-l-2 border-[#00C781]">
                      {q}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 선택된 역량 상세 패널 */}
          {selectedCompetency && (
            <div className="mx-8 mb-8 bg-gray-50 rounded-2xl overflow-hidden animate-fade-in">
              <div className={`px-5 py-4 ${getTierColor(selectedCompetency.tier).bg} ${getTierColor(selectedCompetency.tier).text}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-lg font-bold">{selectedCompetency.name}</h4>
                    <p className="text-xs opacity-80 mt-1">{getTierColor(selectedCompetency.tier).label}</p>
                  </div>
                  <button 
                    onClick={() => setSelectedCompetency(null)}
                    className="p-1 hover:bg-black/10 rounded-full transition-colors"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
              
              <div className="p-5">
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-3">
                  이 역량이 발견된 근거
                </p>
                <div className="space-y-3 max-h-48 overflow-y-auto">
                  {selectedCompetency.evidence ? (
                    <div className={`bg-white rounded-xl p-4 border-l-4 ${getTierColor(selectedCompetency.tier).border}`}>
                      <p className="text-sm text-gray-700 leading-relaxed font-medium">
                        "{selectedCompetency.evidence}"
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400">자세히 보기에서 근거 문장을 확인하세요.</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 하단 버튼들 */}
        <div className="flex justify-center gap-4 mt-10">
          <button 
            onClick={() => setShowDetail(true)}
            className="px-8 py-3 bg-white border border-gray-200 text-[#333] font-bold rounded-full hover:bg-gray-50 transition-all flex items-center gap-2 shadow-sm"
          >
            <FileText className="w-4 h-4" /> 자세히 보기
          </button>
          <button 
            onClick={onReset}
            className="px-8 py-3 bg-[#111] text-white font-bold rounded-full hover:bg-[#333] transition-all flex items-center gap-2 shadow-lg"
          >
            <RotateCcw className="w-4 h-4" /> 새 경험 정리하기
          </button>
        </div>
      </div>
    );
  }

  // 카드 뒷면 (STAR 상세 내용 + 역량 하이라이트)
  // AI 추출 역량이 있으면 그것을 사용, 없으면 키워드 분석 결과 사용
  const displayCompetencies = extractedCompetencies.length > 0 
    ? extractedCompetencies 
    : keywords.map(k => ({ name: k.label, details: [] }));

  return (
    <div className="animate-fade-in w-full max-w-6xl mx-auto pb-20 px-4">
      {/* 헤더 */}
      <div className="text-center mb-8">
        <button 
          onClick={() => setShowDetail(false)}
          className="text-sm text-gray-500 hover:text-[#00C781] font-medium flex items-center gap-1 mx-auto mb-4 transition-colors"
        >
          <ChevronRight size={16} className="rotate-180" /> 카드로 돌아가기
        </button>
        <h2 className="text-2xl md:text-3xl font-bold text-[#111]">경험 분석이 완료되었습니다!</h2>
        <p className="text-sm text-gray-500 mt-2">AI가 발견한 지원자님의 숨겨진 역량을 확인해보세요.</p>
        
        {/* 색상 범례 */}
        <div className="flex justify-center gap-4 mt-4">
          <span className="text-xs flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-red-200"></span> 핵심 역량
          </span>
          <span className="text-xs flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-orange-200"></span> 파생 역량
          </span>
          <span className="text-xs flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-green-200"></span> 성장 관점
          </span>
        </div>
      </div>

      {/* 2단 레이아웃 */}
      <div className="flex flex-col lg:flex-row gap-6">
        {/* 왼쪽: 경험 상세 분석 (하이라이트 적용) */}
        <div className="lg:w-2/3">
          <div className="bg-white rounded-2xl shadow-lg p-6 h-full">
            <h4 className="text-base font-bold text-[#111] mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-gray-600" />
              경험 상세 분석
            </h4>
            
            {/* 역량 태그 - 3-tier 구조 (클릭하면 해당 하이라이트로 스크롤) */}
            <div className="flex flex-wrap gap-2 mb-6">
              {coreCompetencies.slice(0, 2).map((comp, idx) => (
                <span 
                  key={`c-${idx}`} 
                  className="text-xs px-3 py-1.5 rounded-full font-bold bg-red-200/70 text-red-900 cursor-pointer hover:bg-red-300/70 transition-colors"
                  title="빨간색 형광펜으로 표시됨"
                >
                  #{comp.nameKo || comp.name}
                </span>
              ))}
              {subSkills.slice(0, 2).map((comp, idx) => (
                <span 
                  key={`s-${idx}`} 
                  className="text-xs px-3 py-1.5 rounded-full font-bold bg-orange-200/70 text-orange-900 cursor-pointer hover:bg-orange-300/70 transition-colors"
                  title="주황색 형광펜으로 표시됨"
                >
                  #{comp.nameKo || comp.name}
                </span>
              ))}
              {growthPoints.slice(0, 1).map((comp, idx) => (
                <span 
                  key={`g-${idx}`} 
                  className="text-xs px-3 py-1.5 rounded-full font-bold bg-green-200/70 text-green-900 cursor-pointer hover:bg-green-300/70 transition-colors"
                  title="초록색 형광펜으로 표시됨"
                >
                  #{comp.nameKo || comp.name}
                </span>
              ))}
              {/* 폴백: 기존 키워드 분석 결과 사용 */}
              {coreCompetencies.length === 0 && subSkills.length === 0 && growthPoints.length === 0 && 
                keywords.slice(0, 3).map((k, idx) => {
                  const tierClass = idx === 0 
                    ? 'bg-red-200/70 text-red-900' 
                    : idx === 1 
                    ? 'bg-orange-200/70 text-orange-900' 
                    : 'bg-green-200/70 text-green-900';
                  const tierName = idx === 0 ? '핵심' : idx === 1 ? '파생' : '성장';
                  return (
                    <span 
                      key={idx} 
                      className={`text-xs px-3 py-1.5 rounded-full font-bold cursor-pointer hover:opacity-80 transition-colors ${tierClass}`}
                      title={`${tierName} 역량 - 형광펜으로 표시됨`}
                    >
                      #{k.label}
                    </span>
                  );
                })
              }
            </div>

            {/* 경험 내용 (하이라이트 적용) */}
            <div className="space-y-4 text-sm text-gray-700 leading-relaxed experience-content">
              {STAR_STEPS.slice(1).map(step => {
                const content = data[step.id] || '';
                if (!content) return null;
                
                const highlightedContent = highlightCompetencies(content);
                
                return (
                  <div key={step.id} className="mb-4">
                    <p className="text-xs font-bold text-gray-400 mb-1 uppercase">{step.label}</p>
                    <div 
                      className="whitespace-pre-wrap leading-7"
                      dangerouslySetInnerHTML={{ __html: highlightedContent }}
                    />
                  </div>
                );
              })}
            </div>

            {/* 활용 전략 Tip */}
            {hrTips && (
              <div className="mt-6 bg-gradient-to-r from-purple-50 to-blue-50 rounded-xl p-4 border border-purple-100">
                <p className="text-xs font-bold text-purple-600 mb-3 flex items-center gap-1">
                  <Lightbulb className="w-3 h-3" /> 💡 활용 전략 Tip
                </p>
                <div className="space-y-2">
                  {hrTips.strength && (
                    <div className="flex items-start gap-2">
                      <span className="text-green-500">✓</span>
                      <div>
                        <span className="text-xs font-bold text-green-700">장점 부각: </span>
                        <span className="text-sm text-gray-700">{hrTips.strength}</span>
                      </div>
                    </div>
                  )}
                  {hrTips.improvement && (
                    <div className="flex items-start gap-2">
                      <span className="text-orange-500">!</span>
                      <div>
                        <span className="text-xs font-bold text-orange-700">보완점 언급: </span>
                        <span className="text-sm text-gray-700">{hrTips.improvement}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* HR Insight (hrTips가 없을 때만) */}
            {!hrTips && (hrInsight || aiSummary) && (
              <div className="mt-6 bg-purple-50 rounded-xl p-4 border-l-4 border-purple-500">
                <p className="text-xs font-bold text-purple-600 mb-2 flex items-center gap-1">
                  <Target className="w-3 h-3" /> HR Insight
                </p>
                <p className="text-sm text-gray-700 leading-relaxed">
                  {hrInsight || aiSummary}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 오른쪽: 추출된 역량 & 추천 자소서 */}
        <div className="lg:w-1/3 space-y-6">
          {/* 추출된 직무 키워드 - 3-tier 구조 */}
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h4 className="text-base font-bold text-[#111] mb-4 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#00C781]" />
              추출된 역량 키워드
            </h4>
            
            {/* 🔴 핵심 역량 Top 3 */}
            {coreCompetencies.length > 0 && (
              <div className="mb-4">
                <p className="text-[10px] font-bold text-red-600 mb-2 uppercase tracking-wider">🔴 핵심 역량 Top 3</p>
                <div className="flex flex-wrap gap-2">
                  {coreCompetencies.map((comp, idx) => (
                    <span key={idx} className="text-sm px-3 py-1.5 rounded-lg font-bold bg-red-50 text-red-700 border border-red-200">
                      {comp.nameKo || comp.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
            
            {/* 🟠 파생 역량 Sub Skills */}
            {subSkills.length > 0 && (
              <div className="mb-4">
                <p className="text-[10px] font-bold text-orange-600 mb-2 uppercase tracking-wider">🟠 파생 역량 Sub Skills</p>
                <div className="flex flex-wrap gap-2">
                  {subSkills.map((comp, idx) => (
                    <span key={idx} className="text-sm px-3 py-1.5 rounded-lg font-bold bg-orange-50 text-orange-700 border border-orange-200">
                      {comp.nameKo || comp.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
            
            {/* 🟢 성장 관점 Reflection */}
            {growthPoints.length > 0 && (
              <div className="mb-4">
                <p className="text-[10px] font-bold text-green-600 mb-2 uppercase tracking-wider">🟢 성장 관점 Reflection</p>
                <div className="flex flex-wrap gap-2">
                  {growthPoints.map((comp, idx) => (
                    <span key={idx} className="text-sm px-3 py-1.5 rounded-lg font-bold bg-green-50 text-green-700 border border-green-200">
                      {comp.nameKo || comp.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
            
            {/* 기존 역량 폴백 */}
            {coreCompetencies.length === 0 && subSkills.length === 0 && growthPoints.length === 0 && (
              <div className="flex flex-wrap gap-2">
                {keywords.map((k, idx) => (
                  <span key={idx} className={`text-sm px-4 py-2 rounded-xl font-bold border ${k.color}`}>
                    {k.label}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 추천 자소서 문항 */}
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h4 className="text-base font-bold text-[#111] mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-gray-600" />
              추천 자소서 문항
            </h4>
            <div className="space-y-4">
              {getSuggestedQuestions().map((q, i) => (
                <div key={i} className="border-b border-gray-100 pb-4 last:border-0 last:pb-0">
                  <p className="text-sm text-gray-600 leading-relaxed">
                    {q}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 하단 버튼 */}
      <div className="flex justify-center gap-4 mt-10">
        <button 
          onClick={() => setShowDetail(false)}
          className="px-8 py-3 bg-white border border-gray-200 text-[#333] font-bold rounded-full hover:bg-gray-50 transition-all"
        >
          카드로 돌아가기
        </button>
        <button 
          onClick={onReset}
          className="px-8 py-3 bg-[#00C781] text-white font-bold rounded-full hover:bg-[#00a86b] transition-all flex items-center gap-2 shadow-lg"
        >
          내 회고함에 저장하기
        </button>
      </div>
    </div>
  );
};

// --- Main Page Sections ---

const StartScreen = ({ onSelectMode }) => (
  <div className="min-h-[85vh] flex flex-col justify-center items-center px-6 relative overflow-hidden bg-[#FDFDFD]">
    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[#00C781] rounded-full opacity-5 blur-[120px]"></div>
    
    <div className="relative z-10 text-center max-w-3xl mb-16">
      <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-gray-50 border border-gray-100 rounded-full mb-8 shadow-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-[#00C781]"></span>
          <span className="text-[11px] font-bold text-gray-500 tracking-wider uppercase">Beta Service</span>
      </div>
      
      <h1 className="text-6xl md:text-8xl font-black text-[#111] tracking-tighter leading-[0.9] mb-6">
        취준<span className="text-gray-300">로그</span>
      </h1>
      
      <p className="text-xl md:text-2xl text-gray-500 font-medium leading-relaxed break-keep">
        흩어진 경험을 모아, 빛나는 합격 자산으로.<br/>
        나만의 방식으로 커리어 경험을 정리해보세요.
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-4xl relative z-10">
      {/* Option 1: AI Chat */}
      <button 
        onClick={() => onSelectMode('CHAT')}
        className="group relative p-8 bg-white rounded-[2.5rem] border border-gray-100 shadow-xl hover:shadow-2xl hover:border-[#00C781]/30 transition-all duration-300 text-left flex flex-col h-full overflow-hidden"
      >
        <div className="absolute top-0 right-0 p-32 bg-[#00C781] rounded-full opacity-0 group-hover:opacity-5 blur-3xl transition-opacity"></div>
        <div className="w-14 h-14 bg-[#111] rounded-2xl flex items-center justify-center text-white mb-6 group-hover:scale-110 transition-transform shadow-lg relative z-10">
          <MessageSquare className="w-6 h-6" />
        </div>
        <h3 className="text-2xl font-bold text-[#111] mb-2 group-hover:text-[#00C781] transition-colors relative z-10">상담봇과 대화하기</h3>
        <p className="text-gray-500 text-sm leading-relaxed mb-6 relative z-10 font-medium">
          친근한 상담봇과 대화하며<br/>숨겨진 역량을 발견해요.
        </p>
        <div className="mt-auto flex items-center gap-2 text-sm font-bold text-[#111] relative z-10">
          대화 시작 <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform"/>
        </div>
      </button>

      {/* Option 2: Template Form */}
      <button 
        onClick={() => onSelectMode('TEMPLATE')}
        className="group relative p-8 bg-white rounded-[2.5rem] border border-gray-100 shadow-xl hover:shadow-2xl hover:border-[#00C781]/30 transition-all duration-300 text-left flex flex-col h-full overflow-hidden"
      >
        <div className="absolute top-0 right-0 p-32 bg-blue-500 rounded-full opacity-0 group-hover:opacity-5 blur-3xl transition-opacity"></div>
        <div className="w-14 h-14 bg-gray-50 rounded-2xl flex items-center justify-center text-[#111] mb-6 group-hover:scale-110 transition-transform relative z-10">
          <PenTool className="w-6 h-6" />
        </div>
        <h3 className="text-2xl font-bold text-[#111] mb-2 group-hover:text-[#00C781] transition-colors relative z-10">STAR 템플릿 작성</h3>
        <p className="text-gray-500 text-sm leading-relaxed mb-6 relative z-10 font-medium">
          이미 정리된 생각이 있다면,<br/>빈칸을 채워 빠르게 완성합니다.
        </p>
        <div className="mt-auto flex items-center gap-2 text-sm font-bold text-[#111] relative z-10">
          작성하기 <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform"/>
        </div>
      </button>
    </div>
  </div>
);

export default function JobPrepLog() {
  const [step, setStep] = useState('LANDING'); // LANDING, CHAT, TEMPLATE, ANALYZING, RESULT, INVALID
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [currentStarIndex, setCurrentStarIndex] = useState(0);
  const [formData, setFormData] = useState({});
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [aiSummary, setAiSummary] = useState('');
  const [extractedCompetencies, setExtractedCompetencies] = useState([]);
  const [conversationHistory, setConversationHistory] = useState([]);
  const [experienceTags, setExperienceTags] = useState([]);
  const [recommendedQuestions, setRecommendedQuestions] = useState([]);
  const [invalidExperience, setInvalidExperience] = useState({ reason: '', suggestion: '' });
  // 새로운 3-tier 역량 구조 state
  const [coreCompetencies, setCoreCompetencies] = useState([]);
  const [subSkills, setSubSkills] = useState([]);
  const [growthPoints, setGrowthPoints] = useState([]);
  const [hrTips, setHrTips] = useState(null);
  const [hrInsight, setHrInsight] = useState('');
  const [experienceTitle, setExperienceTitle] = useState('');
  const useAI = true; // AI 응답 사용 여부 (필요시 설정으로 변경 가능)

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  // Start Chat Logic
  const startChat = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setStep('CHAT');
    setMessages([]);
    setFormData({});
    setCurrentStarIndex(0);
    
    // Initial Greeting
    setIsTyping(true);
    setTimeout(() => {
      setMessages([{ sender: 'bot', text: STAR_STEPS[0].question }]);
      setIsTyping(false);
    }, 800);
  };

  const startTemplate = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setStep('TEMPLATE');
    setFormData({});
  };

  const handleTemplateSubmit = async (data) => {
    setFormData(data);
    setStep('ANALYZING');
    
    // AI 요약 생성 (유효성 검증 포함)
    try {
      const summaryResult = await generateExperienceSummary(data, []);
      
      // 유효하지 않은 경험인 경우
      if (summaryResult.isInvalid) {
        setInvalidExperience({
          reason: summaryResult.invalidReason || '유효하지 않은 경험입니다.',
          suggestion: summaryResult.invalidSuggestion || '실제 경험을 다시 입력해주세요.'
        });
        setTimeout(() => {
          setStep('INVALID');
        }, 1500);
        return;
      }
      
      if (summaryResult.success) {
        setAiSummary(summaryResult.text);
        // AI에서 추출한 역량 사용
        if (summaryResult.extractedCompetencies && summaryResult.extractedCompetencies.length > 0) {
          setExtractedCompetencies(summaryResult.extractedCompetencies);
        }
        // AI에서 추출한 경험 태그 사용
        if (summaryResult.experienceTags && summaryResult.experienceTags.length > 0) {
          setExperienceTags(summaryResult.experienceTags);
        }
        // 추천 자소서 문항 저장
        if (summaryResult.recommendedQuestions && summaryResult.recommendedQuestions.length > 0) {
          setRecommendedQuestions(summaryResult.recommendedQuestions);
        }
        // 새로운 3-tier 역량 구조 저장
        if (summaryResult.coreCompetencies) {
          setCoreCompetencies(summaryResult.coreCompetencies);
        }
        if (summaryResult.subSkills) {
          setSubSkills(summaryResult.subSkills);
        }
        if (summaryResult.growthPoints) {
          setGrowthPoints(summaryResult.growthPoints);
        }
        if (summaryResult.hrTips) {
          setHrTips(summaryResult.hrTips);
        }
        if (summaryResult.hrInsight) {
          setHrInsight(summaryResult.hrInsight);
        }
        if (summaryResult.title) {
          setExperienceTitle(summaryResult.title);
        }
      }
    } catch (error) {
      console.error('AI 요약 생성 실패:', error);
    }
    
    // Firebase에 경험 데이터 저장
    const analysis = analyzeExperience(data);
    const experienceToSave = {
      ...data,
      keywords: analysis.keywords.map(k => k.label),
      mainCompetency: analysis.mainCompetency.label,
      insightText: analysis.insightText,
      mode: 'TEMPLATE'
    };
    
    const result = await saveExperience(experienceToSave);
    if (result.success) {
      console.log('경험이 Firebase에 저장되었습니다:', result.id);
    } else {
      console.error('저장 실패:', result.error);
    }
    
    setTimeout(() => {
      setStep('RESULT');
    }, 2000);
  };

  // Handle User Message in Chat
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    const currentKey = STAR_STEPS[currentStarIndex].id;
    const userText = inputValue;
    
    // 1. Add User Message
    const updatedMessages = [...messages, { sender: 'me', text: userText }];
    setMessages(updatedMessages);
    setFormData(prev => ({ ...prev, [currentKey]: userText }));
    setInputValue('');
    setIsTyping(true);

    // 2. Determine Next Step
    if (currentStarIndex < STAR_STEPS.length - 1) {
      // 대화 일관성 검증
      const originalTopic = formData.TOPIC || '';
      const validation = validateConversationRelevance(updatedMessages, userText, originalTopic);
      
      // AI 응답 생성 시도
      if (useAI) {
        try {
          // 검증 실패 시 AI에게 알려서 적절히 유도하도록 함
          const aiResponse = await generateAIResponse(
            updatedMessages,
            STAR_STEPS[currentStarIndex].label,
            userText
          );
          
          if (aiResponse.success) {
            // 검증 실패했지만 AI가 자체적으로 유도할 것이므로 다음 단계로 이동하지 않음
            if (!validation.isValid) {
              // 같은 단계 유지하면서 AI 응답만 추가
              setMessages(prev => [...prev, { sender: 'bot', text: aiResponse.text }]);
              setIsTyping(false);
            } else {
              // AI 응답 성공 + 유효한 응답 -> 다음 단계로
              const nextIndex = currentStarIndex + 1;
              setCurrentStarIndex(nextIndex);
              setMessages(prev => [...prev, { sender: 'bot', text: aiResponse.text }]);
              setIsTyping(false);
            }
          } else {
            // AI 실패 시 기본 질문 사용
            throw new Error('AI 응답 실패');
          }
        } catch (error) {
          console.error('AI 응답 오류, 기본 질문 사용:', error);
          
          // 검증 실패 시 커스텀 메시지
          if (!validation.isValid) {
            setMessages(prev => [...prev, { sender: 'bot', text: validation.suggestion + ' 😊' }]);
            setIsTyping(false);
          } else {
            const nextIndex = currentStarIndex + 1;
            setCurrentStarIndex(nextIndex);
            setMessages(prev => [...prev, { sender: 'bot', text: STAR_STEPS[nextIndex].question }]);
            setIsTyping(false);
          }
        }
      } else {
        // AI 미사용 시 기본 질문
        setTimeout(() => {
          const nextIndex = currentStarIndex + 1;
          setCurrentStarIndex(nextIndex);
          setMessages(prev => [...prev, { sender: 'bot', text: STAR_STEPS[nextIndex].question }]);
          setIsTyping(false);
        }, 1200);
      }
    } else {
      // Finished - 채팅 완료 시 Firebase에 저장
      setTimeout(async () => {
        setStep('ANALYZING');
        
        // 현재까지의 formData와 마지막 응답을 합침
        const finalFormData = { ...formData, [currentKey]: userText };
        
        // 대화 기록 저장
        setConversationHistory(updatedMessages);
        
        // 역량 추출
        const competencies = extractCompetenciesFromConversation(updatedMessages);
        setExtractedCompetencies(competencies);
        
        // AI 요약 생성 (유효성 검증 포함)
        try {
          const summaryResult = await generateExperienceSummary(finalFormData, updatedMessages);
          
          // 유효하지 않은 경험인 경우
          if (summaryResult.isInvalid) {
            setInvalidExperience({
              reason: summaryResult.invalidReason || '유효하지 않은 경험입니다.',
              suggestion: summaryResult.invalidSuggestion || '실제 경험을 다시 입력해주세요.'
            });
            setTimeout(() => {
              setStep('INVALID');
            }, 1500);
            return;
          }
          
          if (summaryResult.success) {
            setAiSummary(summaryResult.text);
            // AI에서 추출한 역량 사용
            if (summaryResult.extractedCompetencies && summaryResult.extractedCompetencies.length > 0) {
              setExtractedCompetencies(summaryResult.extractedCompetencies);
            }
            // AI에서 추출한 경험 태그 사용
            if (summaryResult.experienceTags && summaryResult.experienceTags.length > 0) {
              setExperienceTags(summaryResult.experienceTags);
            }
            // 추천 자소서 문항 저장
            if (summaryResult.recommendedQuestions && summaryResult.recommendedQuestions.length > 0) {
              setRecommendedQuestions(summaryResult.recommendedQuestions);
            }
            // 새로운 3-tier 역량 구조 저장
            if (summaryResult.coreCompetencies) {
              setCoreCompetencies(summaryResult.coreCompetencies);
            }
            if (summaryResult.subSkills) {
              setSubSkills(summaryResult.subSkills);
            }
            if (summaryResult.growthPoints) {
              setGrowthPoints(summaryResult.growthPoints);
            }
            if (summaryResult.hrTips) {
              setHrTips(summaryResult.hrTips);
            }
            if (summaryResult.hrInsight) {
              setHrInsight(summaryResult.hrInsight);
            }
            if (summaryResult.title) {
              setExperienceTitle(summaryResult.title);
            }
          }
        } catch (error) {
          console.error('AI 요약 생성 실패:', error);
        }
        
        const analysis = analyzeExperience(finalFormData);
        const experienceToSave = {
          ...finalFormData,
          keywords: analysis.keywords.map(k => k.label),
          mainCompetency: analysis.mainCompetency.label,
          insightText: analysis.insightText,
          mode: 'CHAT'
        };
        
        const result = await saveExperience(experienceToSave);
        if (result.success) {
          console.log('경험이 Firebase에 저장되었습니다:', result.id);
        } else {
          console.error('저장 실패:', result.error);
        }
        
        // formData 업데이트 (결과 화면에서 사용)
        setFormData(finalFormData);
        
        setTimeout(() => {
          setStep('RESULT');
        }, 2500);
      }, 1000);
    }
  };

  const resetAll = () => {
    setStep('LANDING');
    setMessages([]);
    setFormData({});
    setAiSummary('');
    setExtractedCompetencies([]);
    setConversationHistory([]);
    setExperienceTags([]);
    setRecommendedQuestions([]);
    setInvalidExperience({ reason: '', suggestion: '' });
    // 새로운 3-tier 역량 구조 초기화
    setCoreCompetencies([]);
    setSubSkills([]);
    setGrowthPoints([]);
    setHrTips(null);
    setHrInsight('');
    setExperienceTitle('');
  };

  return (
    <div className="min-h-screen bg-[#FDFDFD] text-[#111] font-sans selection:bg-[#00C781] selection:text-white flex flex-col">
      
      {/* Navigation Bar */}
      <nav className={`fixed w-full top-0 z-50 transition-all duration-300 ${step === 'LANDING' ? 'bg-[#FDFDFD]/80' : 'bg-white/90 border-b border-gray-100'} backdrop-blur-md h-20 flex items-center justify-between px-6 md:px-12`}>
        <div className="flex items-center gap-2 cursor-pointer group" onClick={() => setStep('LANDING')}>
          <div className="w-10 h-10 bg-[#111] flex items-center justify-center text-white font-black text-sm tracking-tighter hover:bg-[#00C781] transition-colors rounded-lg">
            취
          </div>
          <span className="text-xl font-bold tracking-tighter">취준<span className="text-[#00C781]">로그</span></span>
        </div>
        
        {/* Desktop Menu */}
        <div className="hidden md:flex items-center gap-8">
          {step !== 'LANDING' && (
             <div className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-widest">
                <span>Process</span>
                <span className="text-[#00C781] px-2">/</span>
                <span className={step === 'CHAT' || step === 'TEMPLATE' ? 'text-[#111]' : ''}>01. Write</span>
                <span className="text-gray-200 px-2">-</span>
                <span className={step === 'RESULT' ? 'text-[#111]' : ''}>02. Archive</span>
             </div>
          )}
          {step !== 'LANDING' && (
            <button 
              onClick={resetAll}
              className="px-6 py-2.5 bg-gray-100 text-[#111] text-xs font-bold uppercase tracking-wider hover:bg-gray-200 transition-colors rounded-full"
            >
              처음으로
            </button>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button className="md:hidden p-2" onClick={() => setIsMenuOpen(!isMenuOpen)}>
           {isMenuOpen ? <X/> : <Menu/>}
        </button>
      </nav>
      
      {/* Mobile Menu Overlay */}
      {isMenuOpen && (
        <div className="fixed inset-0 z-40 bg-white pt-24 px-6 md:hidden animate-fade-in">
           <div className="flex flex-col gap-6 text-2xl font-bold">
             <button onClick={() => { startChat(); setIsMenuOpen(false); }} className="text-left">상담봇 대화</button>
             <button onClick={() => { startTemplate(); setIsMenuOpen(false); }} className="text-left">STAR 템플릿</button>
             <button onClick={() => { resetAll(); setIsMenuOpen(false); }} className="text-left text-[#00C781]">홈으로</button>
           </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 w-full mx-auto flex flex-col pt-20">
        
        {/* VIEW: LANDING (Simple Start Screen) */}
        {step === 'LANDING' && (
          <StartScreen onSelectMode={(mode) => mode === 'CHAT' ? startChat() : startTemplate()} />
        )}

        {/* VIEW: TEMPLATE FORM */}
        {step === 'TEMPLATE' && (
          <TemplateForm onSubmit={handleTemplateSubmit} />
        )}

        {/* VIEW: CHAT INTERFACE */}
        {step === 'CHAT' && (
          <div className="flex-1 w-full max-w-3xl mx-auto pt-10 px-4 pb-12 flex flex-col h-[calc(100vh-80px)]">
            <div className="text-center mb-10 flex-shrink-0">
               <span className="text-[#00C781] text-[10px] font-bold uppercase tracking-[0.2em] mb-2 block animate-fade-in">Step {currentStarIndex + 1} of {STAR_STEPS.length}</span>
               <h2 className="text-2xl font-bold text-[#111] animate-slide-up">{STAR_STEPS[currentStarIndex].label}</h2>
            </div>

            {/* Chat Body */}
            <div className="flex-1 overflow-y-auto px-4 pb-4 scrollbar-hide">
              {messages.map((msg, idx) => (
                <ChatBubble key={idx} msg={msg} />
              ))}
              
              {isTyping && (
                <div className="flex w-full justify-start mb-8 animate-fade-in pl-14">
                  <div className="bg-gray-100 px-5 py-3 rounded-2xl rounded-tl-sm flex items-center gap-1">
                     <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0ms'}}></span>
                     <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '150ms'}}></span>
                     <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '300ms'}}></span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} className="h-4" />
            </div>

            {/* Input Area */}
            <div className="mt-4 relative flex-shrink-0">
               <form onSubmit={handleSendMessage} className="relative group">
                 <input 
                   type="text" 
                   value={inputValue}
                   onChange={(e) => setInputValue(e.target.value)}
                   placeholder="답변을 입력해주세요..."
                   className="w-full pl-6 pr-16 py-6 bg-white border border-gray-200 rounded-2xl md:rounded-full shadow-lg focus:border-[#111] outline-none transition-all font-medium text-lg placeholder-gray-300"
                   autoFocus
                 />
                 <button 
                   type="submit"
                   disabled={!inputValue.trim() || isTyping}
                   className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-[#111] text-white rounded-full hover:bg-[#00C781] disabled:bg-gray-100 disabled:cursor-not-allowed transition-all"
                 >
                   <ArrowRight className="w-5 h-5" />
                 </button>
               </form>
            </div>
          </div>
        )}

        {/* VIEW: ANALYZING */}
        {step === 'ANALYZING' && (
          <div className="flex-1 flex flex-col items-center justify-center animate-fade-in bg-white fixed inset-0 z-[60]">
             <div className="relative w-32 h-32 mb-8">
               <div className="absolute inset-0 border-t-2 border-[#111] rounded-full animate-spin"></div>
               <div className="absolute inset-4 border-t-2 border-[#00C781] rounded-full animate-spin" style={{animationDirection: 'reverse'}}></div>
             </div>
             <h2 className="text-3xl font-black text-[#111] mb-4 tracking-tighter">분석 중...</h2>
             <p className="text-gray-400 font-mono text-sm tracking-widest">경험에서 핵심 역량을 추출하고 있습니다.</p>
          </div>
        )}

        {/* VIEW: INVALID EXPERIENCE */}
        {step === 'INVALID' && (
          <div className="flex-1 flex flex-col items-center justify-center animate-fade-in bg-white fixed inset-0 z-[60] px-6">
            <div className="max-w-md text-center">
              <div className="w-24 h-24 mx-auto mb-8 bg-red-50 rounded-full flex items-center justify-center">
                <X className="w-12 h-12 text-red-500" />
              </div>
              
              <h2 className="text-2xl md:text-3xl font-bold text-[#111] mb-4">
                앗, 경험 분석이 어려워요 😅
              </h2>
              
              <div className="bg-gray-50 rounded-2xl p-6 mb-6">
                <p className="text-gray-600 font-medium mb-3">
                  {invalidExperience.reason}
                </p>
                <p className="text-sm text-gray-500">
                  💡 {invalidExperience.suggestion}
                </p>
              </div>

              <div className="bg-[#E8F5E9] rounded-2xl p-6 mb-8 text-left">
                <p className="text-[#2E7D32] font-bold mb-3 text-sm">이런 경험을 정리해보세요:</p>
                <ul className="text-sm text-[#2E7D32] space-y-2">
                  <li>📚 학교 프로젝트나 과제</li>
                  <li>👥 동아리, 학회 활동</li>
                  <li>💼 인턴십, 아르바이트</li>
                  <li>🏆 공모전, 대외활동</li>
                  <li>🤝 봉사활동, 팀 프로젝트</li>
                </ul>
              </div>

              <button 
                onClick={resetAll}
                className="px-10 py-4 bg-[#111] text-white font-bold rounded-full hover:bg-[#333] transition-all shadow-lg flex items-center gap-2 mx-auto"
              >
                <RotateCcw className="w-4 h-4" /> 다시 시작하기
              </button>
            </div>
          </div>
        )}

        {/* VIEW: RESULT */}
        {step === 'RESULT' && (
          <div className="pt-10 px-4 md:px-12 min-h-screen relative overflow-hidden" style={{
            background: 'linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 50%, #d1d5db 100%)'
          }}>
            {/* 배경 장식 요소들 */}
            <div className="absolute top-20 right-10 w-64 h-64 bg-gradient-to-br from-purple-400/20 to-pink-400/20 rounded-full blur-3xl"></div>
            <div className="absolute bottom-20 left-10 w-48 h-48 bg-gradient-to-br from-blue-400/20 to-cyan-400/20 rounded-full blur-3xl"></div>
            <div className="absolute top-1/2 right-1/4 w-4 h-4 bg-purple-500 rounded-full opacity-60"></div>
            <div className="absolute top-1/3 left-1/4 w-3 h-3 bg-blue-500 rounded-full opacity-60"></div>
            <div className="absolute bottom-1/3 right-1/3 w-2 h-2 bg-pink-500 rounded-full opacity-60"></div>
            
            {/* 삼각형 장식 */}
            <div className="absolute top-40 right-20 w-0 h-0 border-l-[20px] border-l-transparent border-r-[20px] border-r-transparent border-b-[35px] border-b-purple-400/30 transform rotate-12"></div>
            <div className="absolute bottom-40 left-20 w-0 h-0 border-l-[15px] border-l-transparent border-r-[15px] border-r-transparent border-b-[26px] border-b-blue-400/30 transform -rotate-12"></div>
            
            <ResultCard 
              data={formData} 
              onReset={resetAll} 
              aiSummary={aiSummary} 
              conversationHistory={conversationHistory}
              extractedCompetencies={extractedCompetencies}
              experienceTags={experienceTags}
              recommendedQuestions={recommendedQuestions}
              coreCompetencies={coreCompetencies}
              subSkills={subSkills}
              growthPoints={growthPoints}
              hrTips={hrTips}
              hrInsight={hrInsight}
              experienceTitle={experienceTitle}
            />
          </div>
        )}

      </main>
    </div>
  );
}