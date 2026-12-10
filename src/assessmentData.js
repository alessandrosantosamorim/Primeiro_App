import { addDoc, collection, getDocs, orderBy, query, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export async function addAssessment(uid, data) {
  return addDoc(collection(db, 'users', uid, 'avaliacoes'), {
    ...data,
    createdAt: serverTimestamp(),
  });
}

export async function readAssessments(uid) {
  const q = query(collection(db, 'users', uid, 'avaliacoes'), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map(item => ({ id: item.id, ...item.data() }));
}
