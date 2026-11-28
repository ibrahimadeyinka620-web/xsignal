import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { StudentNotificationRecord } from '../../types/notification';
import { db } from './app';
import { handleFirestoreError, OperationType } from './firestore';
import { isValidFirestoreDocId } from './participationValidation';

function mapNotificationDoc(
  id: string,
  data: Record<string, unknown>
): StudentNotificationRecord {
  const createdAt =
    data.createdAt instanceof Timestamp ? data.createdAt : Timestamp.now();

  return {
    id,
    type: data.type as StudentNotificationRecord['type'],
    title: typeof data.title === 'string' ? data.title : 'Campus Signal Update',
    body: typeof data.body === 'string' ? data.body : '',
    read: Boolean(data.read),
    linkPath: typeof data.linkPath === 'string' ? data.linkPath : null,
    targetType:
      typeof data.targetType === 'string'
        ? (data.targetType as StudentNotificationRecord['targetType'])
        : null,
    targetId: typeof data.targetId === 'string' ? data.targetId : null,
    createdAt,
  };
}

export async function fetchStudentNotifications(
  uid: string,
  maxItems = 50
): Promise<StudentNotificationRecord[]> {
  if (!isValidFirestoreDocId(uid)) {
    throw new Error('Invalid user account identifier.');
  }

  const path = `users/${uid}/notifications`;
  try {
    const q = query(
      collection(db, 'users', uid, 'notifications'),
      orderBy('createdAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((item) =>
      mapNotificationDoc(item.id, item.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeToUnreadNotificationCount(
  uid: string,
  onCount: (count: number) => void,
  onError?: (error: unknown) => void
): () => void {
  if (!isValidFirestoreDocId(uid)) {
    onCount(0);
    return () => {};
  }

  const q = query(
    collection(db, 'users', uid, 'notifications'),
    where('read', '==', false),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      onCount(snapshot.size);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        console.warn('Unread notification listener warning:', error);
      }
    }
  );
}

export async function markNotificationAsRead(
  uid: string,
  notificationId: string
): Promise<void> {
  if (!isValidFirestoreDocId(uid) || !isValidFirestoreDocId(notificationId)) {
    throw new Error('Invalid notification identifier.');
  }

  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notificationId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsAsRead(
  uid: string,
  notificationIds: string[]
): Promise<void> {
  if (!isValidFirestoreDocId(uid)) {
    throw new Error('Invalid user account identifier.');
  }
  const validIds = notificationIds.filter((id) => isValidFirestoreDocId(id));
  if (validIds.length === 0) {
    return;
  }

  const path = `users/${uid}/notifications`;
  try {
    for (let i = 0; i < validIds.length; i += 400) {
      const batch = writeBatch(db);
      for (const id of validIds.slice(i, i + 400)) {
        batch.update(doc(db, 'users', uid, 'notifications', id), {
          read: true,
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function dismissNotification(
  uid: string,
  notificationId: string
): Promise<void> {
  if (!isValidFirestoreDocId(uid) || !isValidFirestoreDocId(notificationId)) {
    throw new Error('Invalid notification identifier.');
  }

  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
