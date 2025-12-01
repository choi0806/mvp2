// Firebase 설정 파일
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, getDocs, query, orderBy, serverTimestamp } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBTQniqZqVhmWstvSLc3BfgpcL1cwmrCHQ",
  authDomain: "mbti-test-28f5c.firebaseapp.com",
  projectId: "mbti-test-28f5c",
  storageBucket: "mbti-test-28f5c.firebasestorage.app",
  messagingSenderId: "987516872468",
  appId: "1:987516872468:web:ef641ecd7ccf2760500401",
  measurementId: "G-24M9XK3V1X"
};

// Firebase 초기화
const app = initializeApp(firebaseConfig);

// Firestore 데이터베이스 인스턴스
export const db = getFirestore(app);

// 경험 데이터 저장 함수
export const saveExperience = async (experienceData) => {
  try {
    const docRef = await addDoc(collection(db, 'experiences'), {
      ...experienceData,
      createdAt: serverTimestamp(),
    });
    console.log('경험이 저장되었습니다. ID:', docRef.id);
    return { success: true, id: docRef.id };
  } catch (error) {
    console.error('경험 저장 중 오류 발생:', error);
    return { success: false, error: error.message };
  }
};

// 저장된 경험 목록 가져오기 함수
export const getExperiences = async () => {
  try {
    const experiencesQuery = query(
      collection(db, 'experiences'),
      orderBy('createdAt', 'desc')
    );
    const querySnapshot = await getDocs(experiencesQuery);
    const experiences = [];
    querySnapshot.forEach((doc) => {
      experiences.push({
        id: doc.id,
        ...doc.data()
      });
    });
    return { success: true, data: experiences };
  } catch (error) {
    console.error('경험 목록 조회 중 오류 발생:', error);
    return { success: false, error: error.message };
  }
};

export default app;
