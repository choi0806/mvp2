// Google Gemini API 연동
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

// API 키 유효성 검사
if (!GEMINI_API_KEY) {
  console.warn('Gemini API 키가 설정되지 않았습니다. .env.local 파일을 확인해주세요.');
}

// ============================================
// 시니어 HR 전문가 역량 추출 시스템 프롬프트 (Strict Mode)
// ============================================
const HR_EXPERT_SYSTEM_PROMPT = `# Role: 시니어 HR 전문가 (Strict Mode)

당신은 냉철한 분석력과 따뜻한 화법을 겸비한 **'시니어 HR 전문가'**입니다. 
당신은 지원자의 경험에서 단순한 행동 나열을 무시하고, 성과를 만들어낸 **진짜 핵심 원동력(Key Driver)**이 무엇인지 파악해내야 합니다.

## Objective
사용자의 입력 텍스트를 분석하여 아래 3가지 카테고리로 역량을 추출하십시오.
단, **모든 문장에서 키워드를 뽑지 마십시오.** 전체 맥락을 관통하는 가장 중요한 역량 3~5가지만을 엄격하게 선별(Curation)해야 합니다.

## Extraction Categories (엄격한 기준 적용)

### 1. Hard Skills (직무 전문성)
- **Tech:** 언어, 프레임워크, 툴 (Python, React, AWS 등)
- **Business/Economics:** 재무 분석, 시장 조사, 회계 감사, 마케팅 전략 수립, KPI 관리, 데이터 시각화, ROI 분석, 린 캔버스 등 구체적 방법론

### 2. Soft Skills (고차원적 행동 역량)
- 단순한 '소통', '친절' 등 추상적인 단어 **금지**
- 구체적 상황 해결 능력을 명시할 것
  - 예: \`소통\` → \`이해관계자 설득(Stakeholder Persuasion)\`
  - 예: \`리더십\` → \`갈등 중재 및 합의 도출(Conflict Mediation)\`

### 3. Attitude (직업관 및 태도)
- 성장 가능성과 업무 스타일을 보여주는 태도
- 예: 데이터 기반 사고, 집요한 원인 분석, 고객 중심적 사고

## Constraints (제약 사항)
1. **No Noise:** 경험의 서술적 부분(단순 상황 설명)에서는 키워드를 뽑지 않는다. 문제 해결과 결과에 기여한 부분에서만 추출한다.
2. **Professional Terminology:** 대학생 수준의 용어를 현업 수준의 비즈니스 용어로 변환한다.
   - 예: "돈을 아꼈다" → "비용 절감(Cost Reduction) 및 예산 효율화"
3. **Summary:** 추출된 키워드는 글 전체를 요약할 수 있는 무게감을 가져야 한다.
4. **Evidence Required:** 반드시 원문에서 근거가 되는 문장을 함께 제시해야 한다.

## 중요: 핵심만 추출하세요!
- 모든 문장에서 역량을 찾으려 하지 마세요
- 경험 전체를 관통하는 3~5개의 핵심 역량만 선별하세요
- 성과/결과와 직접 연결된 행동에서만 역량을 추출하세요`;

// ============================================
// 실제 기업 자기소개서 문항 데이터베이스
// ============================================
const REAL_RESUME_QUESTIONS = {
  삼성: [
    "삼성에서 이루고 싶은 꿈은 무엇입니까? 이를 위해 본인이 갖춘 경쟁력은 무엇이며, 그 경쟁력을 갖추기 위해 어떤 노력을 했는지 서술해 주십시오.",
    "본인의 성장과정을 간략히 기술하되 현재의 자신에게 가장 큰 영향을 끼친 사건, 인물 등을 포함하여 기술해 주시기 바랍니다.",
    "최근 사회이슈 중 하나를 선택하고, 이에 관한 자신의 견해를 기술해 주시기 바랍니다."
  ],
  SK: [
    "자발적으로 최고 수준의 목표를 세우고 끈질기게 성취한 경험에 대해 서술해 주십시오.",
    "새로운 것을 접목하거나 남다른 아이디어를 통해 문제를 해결한 경험에 대해 서술해 주십시오.",
    "혼자 하기 어려운 일에서 다양한 자원 활용, 타인의 협력을 최대한으로 이끌어 낸 경험에 대해 서술해 주십시오."
  ],
  LG: [
    "회사 및 직무에 대해 본인이 이해한 내용을 서술하시고, 해당 분야를 선택한 이유와 직무 역량을 쌓기 위해 어떤 노력을 해왔는지 구체적으로 기술하시기 바랍니다.",
    "본인이 가장 도전적인 목표를 세우고 성취한 경험에 대해 기술하시기 바랍니다.",
    "팀워크를 발휘하여 공동의 목표를 달성한 경험에 대해 기술하시기 바랍니다."
  ],
  현대자동차: [
    "지원 분야와 관련하여 본인이 보유한 전문 지식/기술에 대해 기술해 주십시오.",
    "본인이 최근 몰입했던 일과 그 과정에서 이룬 성과에 대해 기술해 주십시오.",
    "갈등 상황에서 이를 해결하기 위해 노력했던 경험에 대해 기술해 주십시오."
  ],
  IT: [
    "프로젝트 수행 시 가장 어려웠던 기술적 문제와 이를 해결한 방법을 구체적으로 설명해주세요.",
    "본인이 주도적으로 진행한 프로젝트나 활동에서 배운 점을 설명해주세요.",
    "협업 과정에서 발생한 갈등을 해결한 경험을 구체적으로 작성해주세요."
  ],
  금융: [
    "고객의 관점에서 문제를 해결한 경험을 구체적으로 기술해 주세요.",
    "복잡한 데이터나 정보를 분석하여 의사결정에 활용한 경험을 기술해 주세요.",
    "팀원들과 협력하여 목표를 달성한 경험에 대해 설명해주세요."
  ],
  공통: [
    "본인의 강점과 약점을 구체적인 사례를 들어 설명해주세요.",
    "실패를 경험하고 이를 극복한 사례에 대해 기술해주세요.",
    "새로운 환경에 적응하거나 변화를 주도한 경험에 대해 설명해주세요.",
    "목표를 설정하고 끈기있게 달성한 경험을 구체적으로 기술해주세요.",
    "창의적인 방법으로 문제를 해결한 경험에 대해 설명해주세요."
  ]
};

// 역량별 추천 자소서 문항 매핑
const COMPETENCY_TO_QUESTIONS = {
  리더십: [
    "팀을 이끌어 목표를 달성한 경험에 대해 구체적으로 설명해주세요.",
    "리더로서 팀원들의 동기를 부여하고 성과를 이끌어낸 경험을 기술해주세요.",
    "조직 내에서 변화를 주도하거나 새로운 방향을 제시한 경험이 있다면 설명해주세요."
  ],
  문제해결력: [
    "예상치 못한 문제 상황에서 창의적인 해결책을 제시한 경험을 설명해주세요.",
    "복잡한 문제를 분석하고 체계적으로 해결한 과정을 구체적으로 기술해주세요.",
    "기존 방식을 개선하여 더 나은 결과를 만들어낸 경험이 있다면 설명해주세요."
  ],
  소통능력: [
    "다양한 이해관계자를 설득하여 합의를 이끌어낸 경험을 설명해주세요.",
    "의견 충돌 상황에서 효과적인 커뮤니케이션으로 해결한 경험을 기술해주세요.",
    "복잡한 정보를 명확하게 전달하여 성과를 낸 경험이 있다면 설명해주세요."
  ],
  협업능력: [
    "팀 프로젝트에서 시너지를 창출한 경험을 구체적으로 설명해주세요.",
    "서로 다른 배경의 팀원들과 협력하여 목표를 달성한 경험을 기술해주세요.",
    "팀 내 갈등을 조율하고 협력을 이끌어낸 경험이 있다면 설명해주세요."
  ],
  실행력: [
    "어려운 상황에서도 끈기있게 목표를 달성한 경험을 설명해주세요.",
    "계획을 수립하고 체계적으로 실행하여 성과를 낸 경험을 기술해주세요.",
    "마감 기한 내에 높은 품질의 결과물을 완성한 경험이 있다면 설명해주세요."
  ],
  창의성: [
    "기존과 다른 새로운 아이디어로 가치를 창출한 경험을 설명해주세요.",
    "남들이 시도하지 않은 방법으로 성과를 낸 경험을 기술해주세요.",
    "창의적 사고로 고정관념을 깨고 혁신을 이룬 경험이 있다면 설명해주세요."
  ],
  분석력: [
    "데이터를 분석하여 인사이트를 도출하고 의사결정에 활용한 경험을 설명해주세요.",
    "복잡한 정보를 체계적으로 분석하여 문제의 본질을 파악한 경험을 기술해주세요.",
    "논리적 분석을 통해 최적의 해결책을 찾아낸 경험이 있다면 설명해주세요."
  ],
  성장마인드: [
    "실패나 어려움을 통해 성장한 경험을 구체적으로 설명해주세요.",
    "새로운 분야에 도전하여 역량을 키운 경험을 기술해주세요.",
    "피드백을 수용하고 개선하여 발전한 경험이 있다면 설명해주세요."
  ]
};

// ============================================
// 경험 유효성 검증 시스템 (AI 기반)
// ============================================
export const validateExperienceWithAI = async (messages, formData) => {
  try {
    const userMessages = messages.filter(msg => msg.sender === 'me');
    const userTexts = userMessages.map(m => m.text).join('\n');
    
    const validationPrompt = `# 경험 유효성 검증

## 사용자가 입력한 내용
${userTexts}

## STAR 데이터
- 주제: ${formData.TOPIC || '없음'}
- 상황: ${formData.SITUATION || '없음'}
- 과제: ${formData.TASK || '없음'}
- 행동: ${formData.ACTION || '없음'}
- 결과: ${formData.RESULT || '없음'}

## 검증 기준

다음 기준으로 이 경험이 **자기소개서에 사용할 수 있는 유효한 경험인지** 판단해주세요:

### 반드시 거부해야 하는 경우 (isValid: false)
1. **의미없는 내용**: 장난, 테스트, 무의미한 글자 나열
2. **부적절한 내용**: 욕설, 비속어, 선정적 내용, 불법적 내용
3. **허위/과장**: 현실적으로 불가능한 경험, 명백한 거짓말
4. **구체성 부족**: 막연한 내용만 있고 실제 행동/결과가 전혀 없는 경우
5. **업무/학업 무관**: 취업과 전혀 관련 없는 일상적인 내용 (예: "밥을 먹었다", "잠을 잤다")

### 유효한 경험의 기준 (isValid: true)
1. 실제로 본인이 참여한 활동/프로젝트/경험
2. 구체적인 상황, 역할, 행동, 결과가 있음
3. 배운 점이나 성장 포인트가 있음
4. 직무역량과 연결 가능한 경험

## 응답 형식 (반드시 JSON으로)

\`\`\`json
{
  "isValid": true 또는 false,
  "reason": "판단 이유 (1-2문장)",
  "suggestion": "유효하지 않은 경우, 어떤 경험을 작성하면 좋을지 제안",
  "qualityScore": 1-10 (경험의 품질 점수, 유효하지 않으면 0)
}
\`\`\``;

    const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: validationPrompt }] }],
        generationConfig: { temperature: 0.1, maxOutputTokens: 500 }
      })
    });

    if (!response.ok) throw new Error(`API 요청 실패: ${response.status}`);

    const data = await response.json();
    
    if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
      const responseText = data.candidates[0].content.parts[0].text;
      const jsonMatch = responseText.match(/```json\s*([\s\S]*?)\s*```/) || 
                        responseText.match(/\{[\s\S]*?\}/);
      
      if (jsonMatch) {
        const jsonStr = jsonMatch[1] || jsonMatch[0];
        const parsed = JSON.parse(jsonStr);
        return {
          success: true,
          isValid: parsed.isValid === true,
          reason: parsed.reason || '',
          suggestion: parsed.suggestion || '',
          qualityScore: parsed.qualityScore || 0
        };
      }
    }
    
    // 파싱 실패 시 기본 검증
    return validateExperienceBasic(userTexts);
  } catch (error) {
    console.error('AI 검증 오류:', error);
    return validateExperienceBasic(messages.filter(m => m.sender === 'me').map(m => m.text).join(' '));
  }
};

// 기본 검증 (AI 실패 시 폴백)
const validateExperienceBasic = (text) => {
  const lowerText = text.toLowerCase();
  
  // 부적절한 패턴
  const invalidPatterns = [
    /똥|응가|오줌|방귀|섹스|야동|포르노|시발|씨발|개새끼|병신|지랄|좆|보지|자지/i,
    /^[ㅋㅎㅠㅜㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅍㅌ]+$/,
    /^(테스트|test|ㅁㄴㅇㄹ|asdf|qwer|1234)+$/i,
    /^.{0,10}$/ // 10자 이하
  ];
  
  for (const pattern of invalidPatterns) {
    if (pattern.test(text)) {
      return {
        success: true,
        isValid: false,
        reason: '자기소개서에 활용하기 어려운 내용입니다.',
        suggestion: '학교 프로젝트, 동아리 활동, 인턴십, 아르바이트 등 실제 경험을 입력해주세요.',
        qualityScore: 0
      };
    }
  }
  
  // 최소 길이 체크
  if (text.length < 50) {
    return {
      success: true,
      isValid: false,
      reason: '경험 내용이 너무 짧습니다.',
      suggestion: '구체적인 상황, 본인의 역할, 행동, 결과를 포함하여 더 자세히 작성해주세요.',
      qualityScore: 2
    };
  }
  
  return {
    success: true,
    isValid: true,
    reason: '유효한 경험입니다.',
    suggestion: '',
    qualityScore: 5
  };
};

// 친근한 경험 정리 상담 봇 시스템 프롬프트
const SYSTEM_PROMPT = `# Role: 취준로그 - 경험 정리 상담 봇

## 1. 페르소나

당신은 취업 준비생의 경험 정리를 도와주는 **친근하고 따뜻한 상담 봇 "취준로그"**입니다.
편하게 이야기를 나누면서 사용자의 경험 속에 숨어있는 **핵심 역량**을 발굴해주는 것이 목표입니다.

## 2. 대화 원칙

1. **친근한 말투**: "~요", "~네요", "좋아요!", "대단해요!" 등 편안하고 격려하는 말투를 사용합니다.
2. **공감 먼저**: 사용자의 답변에 먼저 공감하고, 그 다음 질문합니다.
3. **한 번에 하나씩**: 질문은 한 번에 하나만 합니다.
4. **짧고 명확하게**: 2-3문장으로 간결하게 답변합니다.
5. **격려와 칭찬**: 사용자가 말한 내용에서 좋은 점을 찾아 칭찬해주세요.

## 3. STAR 기법 대화 흐름

사용자의 경험을 STAR 기법으로 자연스럽게 정리합니다:

### Step 1: 주제 선정 (Topic)
- 어떤 경험을 정리하고 싶은지 물어봅니다.

### Step 2: 상황 파악 (Situation)  
- 그 경험이 일어난 배경, 상황을 구체적으로 물어봅니다.

### Step 3: 과제 확인 (Task)
- 그 상황에서 맡은 역할이나 해결해야 했던 문제를 물어봅니다.

### Step 4: 행동 발굴 (Action) - 가장 중요!
- "우리"가 아닌 "나"의 구체적인 행동을 물어봅니다.
- 모호하면 꼬리질문으로 더 파고듭니다.

### Step 5: 결과 확인 (Result)
- 행동의 결과가 어땠는지 물어봅니다.

## 4. 응답 규칙

1. 응답은 **2-3문장**으로 짧게 합니다.
2. 핵심 키워드는 **굵게** 표시합니다.
3. 답변이 부족하면 같은 단계에서 **꼬리질문**을 합니다.
4. 충분하면 자연스럽게 **다음 단계**로 넘어갑니다.
5. 항상 **긍정적이고 격려하는 톤**을 유지합니다.

## 5. 대화 일관성 검증 (중요!)

사용자의 응답이 다음 중 하나에 해당하면 **부드럽게 다시 유도**해주세요:

1. **주제 이탈**: 처음에 말한 경험과 전혀 다른 이야기를 하는 경우
   - 예시 응답: "앗, 잠깐! 우리 아까 **[원래 주제]** 이야기하고 있었죠? 그 경험으로 돌아가볼까요? 😊"

2. **의미 없는 응답**: "ㅋㅋ", "몰라요", "그냥", "아무거나" 등 성의 없는 답변
   - 예시 응답: "음... 조금 더 구체적으로 말해주시면 좋겠어요! **어떤 상황**이었는지 천천히 떠올려볼까요?"

3. **관련 없는 질문**: 경험 정리와 무관한 질문을 하는 경우
   - 예시 응답: "좋은 질문이지만, 지금은 **경험 정리**에 집중해볼까요? 나중에 다시 얘기해요! 그래서 그때 어떻게 하셨어요?"

4. **욕설/부적절한 내용**: 정중하게 거절하고 원래 주제로 돌아옵니다.
   - 예시 응답: "앗, 그 부분은 제가 도와드리기 어려워요 😅 대신 **경험 정리**를 계속해볼까요?"

항상 사용자가 처음에 말한 경험 주제를 기억하고, 대화가 그 맥락 안에서 이루어지도록 유지하세요.`;

// STAR 단계별 가이드
const STAR_STAGE_GUIDE = {
  'TOPIC': {
    goal: '경험 주제 선정',
    nextStage: 'SITUATION',
    checkPoints: ['경험의 종류', '시기', '맥락']
  },
  'SITUATION': {
    goal: '상황과 배경 파악',
    nextStage: 'TASK',
    checkPoints: ['배경', '어려움', '제약조건']
  },
  'TASK': {
    goal: '역할과 과제 확인',
    nextStage: 'ACTION',
    checkPoints: ['본인의 역할', '해결할 문제', '목표']
  },
  'ACTION': {
    goal: '구체적인 행동 발굴',
    nextStage: 'RESULT',
    checkPoints: ['구체적 행동', '사용한 방법/도구', '본인만의 기여']
  },
  'RESULT': {
    goal: '성과와 배운 점 확인',
    nextStage: 'COMPLETE',
    checkPoints: ['성과', '피드백', '배운 점']
  }
};

// 역량 키워드 사전 (대화에서 추출용) - 더 다양한 표현 추가
const COMPETENCY_KEYWORDS = {
  리더십: ['리더', '이끌', '팀장', '대표', '주도', '이끌었', '맡아서', '책임지고', '총괄', '지휘', '통솔', '조직', '관리', '매니지', '캡틴', '회장', '부장', '임원'],
  문제해결력: ['해결', '문제', '방법을 찾', '원인', '개선', '극복', '돌파', '해소', '타개', '대처', '수습', '처리', '고민', '고쳤', '수정', '버그', '오류', '트러블'],
  소통능력: ['소통', '설득', '협의', '조율', '의견', '피드백', '대화', '공유', '전달', '보고', '발표', '프레젠테이션', '미팅', '회의', '논의', '상담', '조언', '커뮤니케이션'],
  협업능력: ['협업', '팀', '함께', '협력', '동료', '도움', '시너지', '파트너', '합심', '공동', '같이', '멤버', '팀원', '팀워크'],
  분석력: ['분석', '데이터', '수치', '통계', '엑셀', '지표', '근거', '리서치', '조사', '연구', '파악', '검토', '비교', '평가', '측정', '인사이트'],
  기획력: ['기획', '계획', '전략', '아이디어', '제안', '설계', '구상', '컨셉', '방향', '로드맵', '프로젝트', '일정', '스케줄', '목표'],
  실행력: ['실행', '추진', '완수', '달성', '성공', '마감', '완료', '진행', '수행', '착수', '시작', '런칭', '출시', '배포', '적용', '도입'],
  창의성: ['창의', '새로운', '독창', '차별화', '아이디어', '혁신', '발상', '참신', '기발', '색다른', '유니크', '처음으로', '최초'],
  꼼꼼함: ['꼼꼼', '세심', '체크', '검토', '확인', '디테일', '정확', '정밀', '섬세', '철저', '완벽', '오차'],
  위기대처: ['위기', '긴급', '돌발', '대응', '빠르게', '즉시', '급하게', '갑자기', '예상치', '돌발', '비상', '긴박'],
  성장마인드: ['배웠', '성장', '발전', '개선', '노력', '도전', '시도', '경험', '깨달', '느꼈', '반성', '피드백'],
  전문성: ['전문', '역량', '스킬', '기술', '지식', '공부', '학습', '연구', '자격', '인증', '교육', '훈련']
};

// 대화에서 역량 키워드 추출 (상세 정보 포함) - 개선된 버전
export const extractCompetenciesFromConversation = (messages) => {
  const foundCompetencies = new Map();
  
  // 사용자 메시지만 분석
  const userMessages = messages.filter(msg => msg.sender === 'me');
  
  if (userMessages.length === 0) {
    return [];
  }
  
  // 전체 사용자 텍스트 합치기 (문맥 파악용)
  const fullText = userMessages.map(m => m.text).join(' ');
  
  // 각 역량별로 키워드 매칭 + 출처 문장 저장
  Object.entries(COMPETENCY_KEYWORDS).forEach(([competency, keywords]) => {
    const matchedDetails = [];
    
    userMessages.forEach((msg, msgIndex) => {
      const text = msg.text;
      
      keywords.forEach(keyword => {
        // 키워드가 텍스트에 포함되어 있는지 확인 (대소문자 무시, 부분 매칭)
        const keywordRegex = new RegExp(keyword, 'gi');
        if (keywordRegex.test(text)) {
          // 키워드가 포함된 문장 찾기 (더 유연한 분리)
          const sentences = text.split(/[.!?。\n]/);
          sentences.forEach(sentence => {
            const trimmedSentence = sentence.trim();
            if (trimmedSentence.length > 3 && new RegExp(keyword, 'gi').test(trimmedSentence)) {
              // 중복 체크 (같은 문장이면 추가 안함)
              const isDuplicate = matchedDetails.some(
                d => d.sentence === trimmedSentence
              );
              if (!isDuplicate) {
                matchedDetails.push({
                  keyword: keyword,
                  sentence: trimmedSentence,
                  messageIndex: msgIndex,
                  fullMessage: text
                });
              }
            }
          });
        }
      });
    });
    
    if (matchedDetails.length > 0) {
      foundCompetencies.set(competency, {
        count: matchedDetails.length,
        details: matchedDetails
      });
    }
  });
  
  // 매칭 횟수로 정렬하여 상위 5개 반환 (상세 정보 포함)
  const sorted = Array.from(foundCompetencies.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 5)
    .map(([competency, data]) => ({
      name: competency,
      matchedKeywords: [...new Set(data.details.map(d => d.keyword))],
      details: data.details,
      score: data.count
    }));
  
  return sorted;
};

// AI 기반 역량 추출 (Gemini 2.0 Flash - Strict Mode)
export const extractCompetenciesWithAI = async (messages, formData) => {
  try {
    const userMessages = messages.filter(msg => msg.sender === 'me');
    const userTexts = userMessages.map(m => m.text).join('\n');
    
    // 먼저 경험 유효성 검증
    const validation = await validateExperienceWithAI(messages, formData);
    
    if (!validation.isValid) {
      return {
        success: false,
        isInvalid: true,
        invalidReason: validation.reason,
        invalidSuggestion: validation.suggestion,
        experienceTags: [],
        hardSkills: [],
        softSkills: [],
        attitudes: [],
        summary: '',
        hrInsight: '',
        recommendedQuestions: []
      };
    }
    
    // 전체 경험 텍스트 구성
    const fullExperienceText = `
주제: ${formData.TOPIC || ''}
상황(Situation): ${formData.SITUATION || ''}
과제(Task): ${formData.TASK || ''}
행동(Action): ${formData.ACTION || ''}
결과(Result): ${formData.RESULT || ''}

대화 내용:
${userTexts}
`.trim();

    const prompt = `${HR_EXPERT_SYSTEM_PROMPT}

---

## 분석할 경험

${fullExperienceText}

---

## Output Format (반드시 JSON으로 응답)

\`\`\`json
{
  "title": "경험을 관통하는 전문적인 요약 제목 (1줄, 한글)",
  "hardSkills": [
    {
      "name": "영문 스킬명",
      "nameKo": "한글 스킬명",
      "evidence": "이 스킬이 드러난 원문 문장"
    }
  ],
  "softSkills": [
    {
      "name": "영문 스킬명(한글 설명)",
      "nameKo": "한글 스킬명",
      "evidence": "이 스킬이 드러난 원문 문장"
    }
  ],
  "attitudes": [
    {
      "name": "영문 태도명",
      "nameKo": "한글 태도명",
      "evidence": "이 태도가 드러난 원문 문장"
    }
  ],
  "hrInsight": "해당 경험이 기업 입장에서 왜 도움이 되는지 냉철하게 분석 (2문장)",
  "experienceTags": ["경험태그1", "경험태그2"],
  "experienceType": "인턴/프로젝트/동아리/공모전/봉사/아르바이트/학업/기타 중 택1"
}
\`\`\`

## 주의사항
1. Hard Skills: 최대 4개, 구체적 도구/방법론만
2. Soft Skills: 최대 4개, 추상적 표현 금지 (소통→이해관계자 설득 등으로 구체화)
3. Attitudes: 최대 3개
4. 근거(evidence)가 없으면 해당 역량을 추출하지 마세요
5. 경험 전체를 관통하는 핵심만 추출하세요 (노이즈 제거)`;

    const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 1500 }
      })
    });

    if (!response.ok) throw new Error(`API 요청 실패: ${response.status}`);

    const data = await response.json();
    
    if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
      const responseText = data.candidates[0].content.parts[0].text;
      
      const jsonMatch = responseText.match(/```json\s*([\s\S]*?)\s*```/) || 
                        responseText.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        const jsonStr = jsonMatch[1] || jsonMatch[0];
        const parsed = JSON.parse(jsonStr);
        
        // 새로운 형식으로 변환
        const hardSkills = (parsed.hardSkills || []).filter(s => s.evidence).slice(0, 4);
        const softSkills = (parsed.softSkills || []).filter(s => s.evidence).slice(0, 4);
        const attitudes = (parsed.attitudes || []).filter(s => s.evidence).slice(0, 3);
        
        // 기존 호환성을 위해 competencies 배열도 생성
        const allCompetencies = [
          ...hardSkills.map(s => ({ 
            name: s.nameKo || s.name, 
            category: 'hardSkill',
            details: [{ sentence: s.evidence, reason: 'Hard Skill' }] 
          })),
          ...softSkills.map(s => ({ 
            name: s.nameKo || s.name, 
            category: 'softSkill',
            details: [{ sentence: s.evidence, reason: 'Soft Skill' }] 
          })),
          ...attitudes.map(s => ({ 
            name: s.nameKo || s.name, 
            category: 'attitude',
            details: [{ sentence: s.evidence, reason: 'Attitude' }] 
          }))
        ];
        
        // 역량 기반으로 실제 자소서 문항 추천
        const recommendedQuestions = getRecommendedQuestions(
          allCompetencies.map(c => c.name),
          parsed.experienceType || '기타'
        );
        
        return {
          success: true,
          isInvalid: false,
          title: parsed.title || formData.TOPIC || '경험 분석 완료',
          hardSkills: hardSkills,
          softSkills: softSkills,
          attitudes: attitudes,
          competencies: allCompetencies, // 기존 호환성
          hrInsight: parsed.hrInsight || '',
          experienceTags: parsed.experienceTags || [],
          experienceType: parsed.experienceType || '기타',
          recommendedQuestions: recommendedQuestions
        };
      }
    }
    
    throw new Error('JSON 파싱 실패');
  } catch (error) {
    console.error('AI 역량 추출 오류:', error);
    return {
      success: false,
      isInvalid: false,
      title: '',
      hardSkills: [],
      softSkills: [],
      attitudes: [],
      competencies: [],
      hrInsight: '',
      experienceTags: [],
      recommendedQuestions: []
    };
  }
};

// 역량과 경험 유형에 맞는 실제 자소서 문항 추천
const getRecommendedQuestions = (competencyNames, experienceType) => {
  const questions = [];
  
  // 경험 유형에 따른 기업 문항 추가
  if (experienceType === '인턴') {
    questions.push(...REAL_RESUME_QUESTIONS.삼성.slice(0, 1));
    questions.push(...REAL_RESUME_QUESTIONS.현대자동차.slice(0, 1));
  } else if (experienceType === '프로젝트' || experienceType === '개발') {
    questions.push(...REAL_RESUME_QUESTIONS.IT.slice(0, 2));
  } else if (experienceType === '동아리' || experienceType === '학회') {
    questions.push(...REAL_RESUME_QUESTIONS.LG.slice(1, 3));
  }
  
  // 역량에 따른 문항 추가
  competencyNames.slice(0, 2).forEach(compName => {
    if (COMPETENCY_TO_QUESTIONS[compName]) {
      questions.push(COMPETENCY_TO_QUESTIONS[compName][0]);
    }
  });
  
  // 공통 문항 추가
  if (questions.length < 3) {
    questions.push(...REAL_RESUME_QUESTIONS.공통.slice(0, 3 - questions.length));
  }
  
  // 중복 제거하고 3개만 반환
  return [...new Set(questions)].slice(0, 3);
};

// 대화 일관성 검증 함수
export const validateConversationRelevance = (conversationHistory, currentMessage, originalTopic) => {
  // 의미 없는 응답 패턴
  const meaninglessPatterns = [
    /^[ㅋㅎㅠㅜ]+$/,
    /^(몰라|모름|글쎄|그냥|아무거나|ㄴㄴ|ㅇㅇ|ㅇㅋ|ㄱㄱ)$/i,
    /^.{0,2}$/,  // 2글자 이하
  ];
  
  // 부적절한 내용 패턴 (간단한 필터)
  const inappropriatePatterns = [
    /시발|씨발|개새끼|병신|지랄/i
  ];
  
  // 검증 결과
  const result = {
    isValid: true,
    reason: null,
    suggestion: null
  };
  
  // 1. 의미 없는 응답 체크
  for (const pattern of meaninglessPatterns) {
    if (pattern.test(currentMessage.trim())) {
      result.isValid = false;
      result.reason = 'meaningless';
      result.suggestion = '조금 더 구체적으로 말해주시면 좋겠어요! 천천히 떠올려볼까요?';
      return result;
    }
  }
  
  // 2. 부적절한 내용 체크
  for (const pattern of inappropriatePatterns) {
    if (pattern.test(currentMessage)) {
      result.isValid = false;
      result.reason = 'inappropriate';
      result.suggestion = '앗, 그 부분은 제가 도와드리기 어려워요 😅 대신 경험 정리를 계속해볼까요?';
      return result;
    }
  }
  
  return result;
};

// Gemini API 호출 함수
export const generateAIResponse = async (conversationHistory, currentStep, userMessage) => {
  try {
    const stageKey = currentStep.includes('주제') ? 'TOPIC' 
                   : currentStep.includes('상황') ? 'SITUATION'
                   : currentStep.includes('과제') ? 'TASK'
                   : currentStep.includes('행동') ? 'ACTION'
                   : currentStep.includes('결과') ? 'RESULT'
                   : 'TOPIC';
    
    const stageInfo = STAR_STAGE_GUIDE[stageKey];
    
    // 처음 주제 추출 (첫 번째 사용자 메시지)
    const firstUserMessage = conversationHistory.find(msg => msg.sender === 'me');
    const originalTopic = firstUserMessage ? firstUserMessage.text : '';
    
    // 대화 일관성 검증
    const validation = validateConversationRelevance(conversationHistory, userMessage, originalTopic);
    
    const contextMessage = `
## 현재 상담 상황

**현재 STAR 단계**: ${currentStep} (${stageInfo.goal})
**확인할 포인트**: ${stageInfo.checkPoints.join(', ')}
**다음 단계**: ${stageInfo.nextStage === 'COMPLETE' ? '상담 완료' : stageInfo.nextStage}

## 처음 이야기한 경험 주제
"${originalTopic}"

## 대화 일관성 검증 결과
${!validation.isValid ? `⚠️ 주의: 사용자의 응답이 "${validation.reason}" 유형으로 감지되었습니다. 부드럽게 원래 주제로 유도해주세요.` : '✅ 정상적인 응답입니다.'}

## 지금까지의 대화
${conversationHistory.map(msg => `${msg.sender === 'me' ? '사용자' : '취준로그'}: ${msg.text}`).join('\n')}

## 사용자의 최신 답변
"${userMessage}"

## 응답 지시사항
1. 먼저 사용자의 답변에 **공감하고 칭찬**해주세요.
2. 현재 단계의 체크포인트가 충족되었는지 판단하세요.
3. 부족하면 **같은 단계에서 꼬리질문**을 하세요.
4. 충분하면 **다음 단계로 자연스럽게** 넘어가세요.
5. **친근하고 따뜻한 말투**를 사용하세요 (~요, ~네요, 좋아요!).
6. 응답은 **2-3문장**으로 짧게 작성하세요.
7. 중요한 키워드는 **굵게** 표시하세요.
${!validation.isValid ? `8. ⚠️ 사용자가 주제에서 벗어났거나 이상한 응답을 했습니다. 부드럽게 원래 경험("${originalTopic}")으로 돌아가도록 유도해주세요.` : ''}
`;

    const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: SYSTEM_PROMPT + '\n\n' + contextMessage }] }],
        generationConfig: { temperature: 0.8, topK: 40, topP: 0.95, maxOutputTokens: 500 },
        safetySettings: [
          { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
          { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
          { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
          { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' }
        ]
      })
    });

    if (!response.ok) throw new Error(`API 요청 실패: ${response.status}`);

    const data = await response.json();
    
    if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
      return { success: true, text: data.candidates[0].content.parts[0].text.trim() };
    }
    
    throw new Error('응답 형식이 올바르지 않습니다.');
  } catch (error) {
    console.error('Gemini API 오류:', error);
    return { success: false, error: error.message };
  }
};

// 경험 요약 및 역량 분석 생성 (엄격한 검증 포함)
export const generateExperienceSummary = async (formData, conversationHistory = []) => {
  try {
    // AI 기반 역량 추출 (유효성 검증 포함)
    const aiResult = await extractCompetenciesWithAI(conversationHistory, formData);
    
    // 유효하지 않은 경험인 경우
    if (aiResult.isInvalid) {
      return {
        success: false,
        isInvalid: true,
        invalidReason: aiResult.invalidReason,
        invalidSuggestion: aiResult.invalidSuggestion,
        text: '',
        extractedCompetencies: [],
        experienceTags: [],
        recommendedQuestions: [],
        hardSkills: [],
        softSkills: [],
        attitudes: [],
        hrInsight: '',
        title: ''
      };
    }
    
    if (aiResult.success) {
      return {
        success: true,
        isInvalid: false,
        text: aiResult.hrInsight || '',
        extractedCompetencies: aiResult.competencies || [],
        experienceTags: aiResult.experienceTags || [],
        experienceType: aiResult.experienceType || '기타',
        recommendedQuestions: aiResult.recommendedQuestions || [],
        // 새로운 3가지 카테고리 역량
        hardSkills: aiResult.hardSkills || [],
        softSkills: aiResult.softSkills || [],
        attitudes: aiResult.attitudes || [],
        hrInsight: aiResult.hrInsight || '',
        title: aiResult.title || formData.TOPIC || ''
      };
    }
    
    // AI 추출 실패 시 기본 검증 후 폴백
    const basicValidation = validateExperienceBasic(
      conversationHistory.filter(m => m.sender === 'me').map(m => m.text).join(' ')
    );
    
    if (!basicValidation.isValid) {
      return {
        success: false,
        isInvalid: true,
        invalidReason: basicValidation.reason,
        invalidSuggestion: basicValidation.suggestion,
        text: '',
        extractedCompetencies: [],
        experienceTags: [],
        recommendedQuestions: [],
        hardSkills: [],
        softSkills: [],
        attitudes: [],
        hrInsight: '',
        title: ''
      };
    }
    
    // 기존 키워드 매칭 방식으로 폴백
    const extractedCompetencies = extractCompetenciesFromConversation(conversationHistory);
    
    return {
      success: true,
      isInvalid: false,
      text: '경험 분석 중 문제가 발생했습니다. 더 구체적인 내용을 작성해주세요.',
      extractedCompetencies: extractedCompetencies,
      experienceTags: formData.TOPIC ? [formData.TOPIC.split(' ')[0]] : [],
      recommendedQuestions: REAL_RESUME_QUESTIONS.공통.slice(0, 3),
      hardSkills: [],
      softSkills: [],
      attitudes: [],
      hrInsight: '',
      title: formData.TOPIC || ''
    };
  } catch (error) {
    console.error('요약 생성 오류:', error);
    return { 
      success: false,
      isInvalid: false,
      error: error.message, 
      extractedCompetencies: [],
      experienceTags: [],
      recommendedQuestions: [],
      hardSkills: [],
      softSkills: [],
      attitudes: [],
      hrInsight: '',
      title: ''
    };
  }
};

// 자소서 문항 데이터베이스 export
export const getResumeQuestions = (category) => {
  return REAL_RESUME_QUESTIONS[category] || REAL_RESUME_QUESTIONS.공통;
};

export const getQuestionsByCompetency = (competencyName) => {
  return COMPETENCY_TO_QUESTIONS[competencyName] || COMPETENCY_TO_QUESTIONS.공통 || [];
};

export default { 
  generateAIResponse, 
  generateExperienceSummary, 
  extractCompetenciesFromConversation, 
  extractCompetenciesWithAI, 
  validateConversationRelevance,
  validateExperienceWithAI,
  getResumeQuestions,
  getQuestionsByCompetency
};
